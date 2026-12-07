// Frontend Sentry RUM seam (issue #1008).
//
// The one boundary that decides whether browser monitoring is on, how much it
// samples, how session replay is masked, and how an event is scrubbed before it
// leaves the browser. Mirrors the backend's empty-DSN-is-off discipline
// (observability/sentry.py): with no DSN, or with the enable flag off, the SDK
// is never imported or initialised, so local dev, tests and CI are unchanged.
//
// Every event and transaction is walked with the shared PHI/secret denylist and
// has its raw request body/query string replaced before export (NFR-SEC-006,
// error-handling-observability). The scrubber never throws.

import { resolveApiBaseUrl } from "../api-origin";
import { parseBoolean } from "./env";

export const REDACTED_VALUE = "[redacted]";

// Case-insensitive substring denylist. Over-broad on purpose: losing a benign
// key like status_code is cheap, exporting a phone, OTP or clinical free text is
// not. Extends the backend's documented fragments with frontend RUM fields.
export const REDACTION_KEY_FRAGMENTS: readonly string[] = [
  // identity
  "phone",
  "msisdn",
  "mobile",
  "contact",
  "email",
  "name",
  "address",
  "dob",
  "date_of_birth",
  "mrn",
  // clinical free text
  "prescription",
  "diagnosis",
  "note",
  "transcript",
  "free_text",
  "freetext",
  "freeform",
  "free_form",
  // credentials and secrets
  "otp",
  "code",
  "pin",
  "token",
  "secret",
  "password",
  "passwd",
  "credential",
  "api_key",
  "apikey",
  "authorization",
  "cookie",
  "session",
  "referer",
  "referrer",
  // raw request payloads
  "raw",
  "payload",
  "body",
];

// Request fields that are not keyed by a denied word but carry free text that
// can include PHI; the whole value is replaced.
const REQUEST_FREE_TEXT_KEYS = ["data", "query_string"] as const;

// URL-bearing keys whose query string is stripped even when the key itself is
// not denied (breadcrumb from/to, span url, navigation href).
const URL_LIKE_KEYS = new Set(["url", "href", "to", "from", "location"]);

export type SentryRuntime = "client" | "server" | "edge";

export interface SentryConfig {
  dsn: string;
  enabled: boolean;
  feedbackEnabled: boolean;
  environment: string;
  release: string;
  tracesSampleRate: number;
  replaySessionSampleRate: number;
  replayErrorSampleRate: number;
}

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null;
}

export function isDeniedKey(key: string): boolean {
  const lowered = key.toLowerCase();
  return REDACTION_KEY_FRAGMENTS.some((fragment) => lowered.includes(fragment));
}

function stripQuery(url: string): string {
  const index = url.indexOf("?");
  return index === -1 ? url : url.slice(0, index);
}

function redact(value: unknown, seen: WeakSet<object>): unknown {
  if (Array.isArray(value)) {
    if (seen.has(value)) return REDACTED_VALUE;
    seen.add(value);
    const items = value.map((item) => redact(item, seen));
    seen.delete(value);
    return items;
  }
  if (isRecord(value)) {
    if (seen.has(value)) return REDACTED_VALUE;
    seen.add(value);
    const out: JsonRecord = {};
    for (const [key, item] of Object.entries(value)) {
      if (isDeniedKey(key)) {
        out[key] = REDACTED_VALUE;
      } else if (
        URL_LIKE_KEYS.has(key.toLowerCase()) &&
        typeof item === "string"
      ) {
        out[key] = stripQuery(item);
      } else {
        out[key] = redact(item, seen);
      }
    }
    seen.delete(value);
    return out;
  }
  return value;
}

export function redactValue(value: unknown): unknown {
  // The WeakSet tracks the current ancestor path, so a shared (but acyclic)
  // reference is redacted normally while a true cycle collapses to the marker
  // instead of overflowing the stack and losing the whole event.
  return redact(value, new WeakSet<object>());
}

function scrubRequestFreeText(event: JsonRecord): void {
  const request = event.request;
  if (!isRecord(request)) return;
  for (const key of REQUEST_FREE_TEXT_KEYS) {
    if (key in request) request[key] = REDACTED_VALUE;
  }
  if (typeof request.url === "string") {
    request.url = stripQuery(request.url);
  }
}

function safeScrub(event: unknown): JsonRecord | null {
  if (!isRecord(event)) return null;
  try {
    const scrubbed = redactValue(event);
    if (!isRecord(scrubbed)) return null;
    scrubRequestFreeText(scrubbed);
    return scrubbed;
  } catch {
    // Drop the event rather than leak it or throw into the SDK.
    return null;
  }
}

export function scrubEvent(event: JsonRecord | null): JsonRecord | null {
  return safeScrub(event);
}

export function scrubTransaction(event: JsonRecord | null): JsonRecord | null {
  return safeScrub(event);
}

// User feedback is free text, so the key denylist alone cannot protect it.
// Feedback gets the same keyed scrub plus pattern-based removal of emails,
// phone/OTP-like digit runs and raw URL query strings before it can leave the
// browser. Only a scrubbed message and the (query-free) route are forwarded.
//
// Residual risk: free text cannot be reliably stripped of names or clinical
// prose, so the UI prompts users not to include them and feedback is opt-in.
export interface FrontendFeedback {
  message: string;
  route?: string;
}

const FEEDBACK_MAX_LENGTH = 1000;

function scrubFeedbackText(text: string): string {
  return text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, REDACTED_VALUE)
    .replace(/\+?\d[\d\s().-]{7,}\d/g, REDACTED_VALUE)
    .replace(/\d{6,}/g, REDACTED_VALUE);
}

export function sanitizeFeedback(feedback: FrontendFeedback): JsonRecord {
  const message = scrubFeedbackText(String(feedback.message ?? ""))
    .slice(0, FEEDBACK_MAX_LENGTH)
    .trim();
  const payload: JsonRecord = { message };
  const route = (feedback.route ?? "").trim();
  if (route) payload.tags = { route: stripQuery(route) };
  const scrubbed = redactValue(payload);
  return isRecord(scrubbed) ? scrubbed : { message: REDACTED_VALUE };
}

function parseRate(raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw.trim() === "") return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(1, Math.max(0, value));
}

function resolveEnvironment(): string {
  const explicit = (process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT ?? "").trim();
  if (explicit) return explicit;
  const vercel = (process.env.NEXT_PUBLIC_VERCEL_ENV ?? "").trim();
  if (vercel) return vercel;
  const nodeEnv = (process.env.NODE_ENV ?? "").trim();
  return nodeEnv || "development";
}

function resolveRelease(): string {
  const explicit = (process.env.NEXT_PUBLIC_SENTRY_RELEASE ?? "").trim();
  if (explicit) return explicit;
  const commit = (process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA ?? "").trim();
  return commit || "unknown";
}

export const TRACE_ID_HEADER = "x-trace-id";

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// First-party only: propagate trace headers to same-origin calls and the
// configured CareSetu API origin. Third-party endpoints never receive them. The
// default reads the shared API origin at call time (api-origin.ts is the single
// source of truth) so tests and late env changes both see the current value.
export function resolveTracePropagationTargets(
  apiBaseUrl: string = resolveApiBaseUrl(),
): Array<string | RegExp> {
  const targets: Array<string | RegExp> = [/^\//];
  const trimmed = apiBaseUrl.trim();
  if (!trimmed) return targets;
  try {
    targets.push(new RegExp(`^${escapeRegExp(new URL(trimmed).origin)}`));
  } catch {
    return targets;
  }
  return targets;
}

// Conservative free-tier defaults: sample a fraction of traces/errors, keep
// full-session replay off, and capture replay only around errors.
export function readSentryConfig(): SentryConfig {
  const dsn = (process.env.NEXT_PUBLIC_SENTRY_DSN ?? "").trim();
  const enabledFlag = parseBoolean(
    process.env.NEXT_PUBLIC_SENTRY_ENABLED,
    true,
  );
  const active = enabledFlag && dsn.length > 0;
  return {
    dsn,
    enabled: active,
    feedbackEnabled:
      active &&
      parseBoolean(process.env.NEXT_PUBLIC_SENTRY_FEEDBACK_ENABLED, false),
    environment: resolveEnvironment(),
    release: resolveRelease(),
    tracesSampleRate: parseRate(
      process.env.NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE,
      0.1,
    ),
    replaySessionSampleRate: parseRate(
      process.env.NEXT_PUBLIC_SENTRY_REPLAY_SESSION_SAMPLE_RATE,
      0,
    ),
    replayErrorSampleRate: parseRate(
      process.env.NEXT_PUBLIC_SENTRY_REPLAY_ERROR_SAMPLE_RATE,
      0.1,
    ),
  };
}

export function isSentryActive(config: SentryConfig): boolean {
  return config.enabled && config.dsn.trim().length > 0;
}

// User feedback is opt-in: it needs active reporting AND the explicit feedback
// flag, so a deployment can capture errors without ever asking for free text.
export function isSentryFeedbackEnabled(
  config: SentryConfig = readSentryConfig(),
): boolean {
  return isSentryActive(config) && config.feedbackEnabled;
}

// Current pathname without query/hash, safe to attach to errors and feedback.
export function resolveCurrentRoute(): string | undefined {
  if (typeof window === "undefined") return undefined;
  const path = window.location?.pathname;
  return path ? stripQuery(path) : undefined;
}

// The narrow CSP origin for a DSN: the ingest host, without the public key or
// project path. Null when the DSN is absent or unparseable, so next.config can
// add it to connect-src only when reporting is actually on.
export function resolveSentryIngestOrigin(dsn: string): string | null {
  const trimmed = dsn.trim();
  if (!trimmed) return null;
  try {
    return new URL(trimmed).origin;
  } catch {
    return null;
  }
}

export interface SentrySdkLike {
  init: (options: SentryInitOptions) => unknown;
  browserTracingIntegration?: (options?: JsonRecord) => unknown;
  replayIntegration?: (options?: JsonRecord) => unknown;
  captureException?: (...args: unknown[]) => unknown;
  captureFeedback?: (feedback: JsonRecord) => unknown;
  captureRouterTransitionStart?: (href: string, navigationType: string) => void;
  captureRequestError?: (
    error: unknown,
    request: unknown,
    errorContext: unknown,
  ) => void;
}

export interface SentryInitOptions {
  dsn: string;
  enabled: boolean;
  environment: string;
  release: string;
  tracesSampleRate: number;
  tracePropagationTargets?: Array<string | RegExp>;
  replaysSessionSampleRate: number;
  replaysOnErrorSampleRate: number;
  sendDefaultPii: boolean;
  beforeSend: typeof scrubEvent;
  beforeSendTransaction: typeof scrubTransaction;
  integrations: (defaults: unknown[]) => unknown[];
}

// Browser tracing captures pageload/navigation transactions and the Core Web
// Vitals (LCP, CLS, TTFB and INP). FID is deliberately not named: INP is the
// current interaction-responsiveness metric.
export function buildSentryOptions(
  config: SentryConfig,
  runtime: SentryRuntime,
  sdk: SentrySdkLike,
): SentryInitOptions {
  return {
    dsn: config.dsn,
    enabled: isSentryActive(config),
    environment: config.environment,
    release: config.release,
    tracesSampleRate: config.tracesSampleRate,
    tracePropagationTargets: resolveTracePropagationTargets(),
    replaysSessionSampleRate: config.replaySessionSampleRate,
    replaysOnErrorSampleRate: config.replayErrorSampleRate,
    // Never let the SDK attach IPs, cookies or request bodies itself.
    sendDefaultPii: false,
    beforeSend: scrubEvent,
    beforeSendTransaction: scrubTransaction,
    integrations: (defaults) => {
      const integrations = [...defaults];
      if (runtime !== "client") return integrations;
      if (sdk.browserTracingIntegration) {
        integrations.push(sdk.browserTracingIntegration());
      }
      if (sdk.replayIntegration) {
        integrations.push(
          sdk.replayIntegration({
            maskAllText: true,
            maskAllInputs: true,
            blockAllMedia: true,
          }),
        );
      }
      return integrations;
    },
  };
}

let initialized = false;
let initPromise: Promise<boolean> | null = null;
let sentrySdk: SentrySdkLike | null = null;

export function resetSentryInitForTests(): void {
  initialized = false;
  initPromise = null;
  sentrySdk = null;
}

type SentryLoader = () => Promise<SentrySdkLike>;

async function loadDefaultSdk(): Promise<SentrySdkLike> {
  return (await import("@sentry/nextjs")) as unknown as SentrySdkLike;
}

export async function initSentry(
  config: SentryConfig = readSentryConfig(),
  runtime: SentryRuntime = "client",
  loadSdk: SentryLoader = loadDefaultSdk,
): Promise<boolean> {
  if (!isSentryActive(config)) return false;
  if (initialized) return true;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      const sdk = await loadSdk();
      sdk.init(buildSentryOptions(config, runtime, sdk));
      sentrySdk = sdk;
      initialized = true;
      return true;
    } catch {
      // A vendor/transport problem must never break the app.
      return false;
    } finally {
      initPromise = null;
    }
  })();

  return initPromise;
}

async function withActiveSdk(
  action: (sdk: SentrySdkLike) => void,
  loadSdk: SentryLoader,
): Promise<void> {
  if (!isSentryActive(readSentryConfig())) return;
  try {
    action(await loadSdk());
  } catch {
    // Observability never breaks the app.
  }
}

export interface FrontendErrorContext {
  // Query-free route, exported as a Sentry tag so events group by route.
  route?: string;
  extra?: Record<string, unknown>;
}

export async function captureFrontendException(
  error: unknown,
  context?: FrontendErrorContext,
  loadSdk: SentryLoader = loadDefaultSdk,
): Promise<void> {
  await withActiveSdk((sdk) => {
    const captureContext: JsonRecord = {};
    const route = (context?.route ?? "").trim();
    if (route) captureContext.tags = { route: stripQuery(route) };
    if (context?.extra) captureContext.extra = context.extra;
    const hasContext = Object.keys(captureContext).length > 0;
    sdk.captureException?.(error, hasContext ? captureContext : undefined);
  }, loadSdk);
}

// Sends user feedback through the same seam: no-op unless feedback is enabled,
// and the payload is scrubbed before the SDK sees it. Returns whether the
// feedback was handed to the SDK so the UI can show a confirmation.
export async function captureFrontendFeedback(
  feedback: FrontendFeedback,
  loadSdk: SentryLoader = loadDefaultSdk,
): Promise<boolean> {
  if (!isSentryFeedbackEnabled()) return false;
  try {
    const sdk = await loadSdk();
    if (typeof sdk.captureFeedback !== "function") return false;
    sdk.captureFeedback(sanitizeFeedback(feedback));
    return true;
  } catch {
    // Observability never breaks the app.
    return false;
  }
}

export async function captureRouterTransition(
  href: string,
  navigationType: string,
  loadSdk: SentryLoader = loadDefaultSdk,
): Promise<void> {
  await withActiveSdk(
    (sdk) => sdk.captureRouterTransitionStart?.(href, navigationType),
    loadSdk,
  );
}

export async function captureServerRequestError(
  error: unknown,
  request: unknown,
  errorContext: unknown,
  loadSdk: SentryLoader = loadDefaultSdk,
): Promise<void> {
  await withActiveSdk(
    (sdk) => sdk.captureRequestError?.(error, request, errorContext),
    loadSdk,
  );
}

export async function tagSentryTraceId(traceId: string | null): Promise<void> {
  const normalized = traceId?.trim();
  if (!normalized) return;
  const sdk = sentrySdk;
  if (!sdk || !isSentryActive(readSentryConfig())) return;
  try {
    const scoped = sdk as SentrySdkLike & {
      getCurrentScope?: () => {
        setTag?: (key: string, value: string) => unknown;
      };
      setTag?: (key: string, value: string) => unknown;
    };
    if (typeof scoped.getCurrentScope === "function") {
      scoped.getCurrentScope()?.setTag?.("trace_id", normalized);
      return;
    }
    scoped.setTag?.("trace_id", normalized);
  } catch {
    // Observability never breaks the app.
  }
}

export function readTraceIdFromResponse(response: Response): string | null {
  const headers = response.headers as Headers | undefined;
  const value = headers?.get(TRACE_ID_HEADER)?.trim();
  return value ? value : null;
}
