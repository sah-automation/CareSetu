import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  buildSentryOptions,
  captureFrontendException,
  captureFrontendFeedback,
  captureRouterTransition,
  captureServerRequestError,
  initSentry,
  isSentryActive,
  isSentryFeedbackEnabled,
  readSentryConfig,
  readTraceIdFromResponse,
  redactValue,
  REDACTED_VALUE,
  resolveCurrentRoute,
  resolveSentryIngestOrigin,
  resolveTracePropagationTargets,
  resetSentryInitForTests,
  sanitizeFeedback,
  scrubEvent,
  scrubTransaction,
  tagSentryTraceId,
  type SentryConfig,
  type SentrySdkLike,
} from "./sentry";

const DSN = "https://public@o0.ingest.sentry.io/123";
const PHONE = "+919876543210";
const OTP = "123456";
const TOKEN = "super-secret-token";
const PATIENT_NAME = "Asha Devi";

function activeConfig(overrides: Partial<SentryConfig> = {}): SentryConfig {
  return {
    dsn: DSN,
    enabled: true,
    feedbackEnabled: false,
    environment: "test",
    release: "abc1234",
    tracesSampleRate: 0.1,
    replaySessionSampleRate: 0,
    replayErrorSampleRate: 0.1,
    ...overrides,
  };
}

function fakeSdk(): SentrySdkLike & {
  init: ReturnType<typeof vi.fn>;
  browserTracingIntegration: ReturnType<typeof vi.fn>;
  replayIntegration: ReturnType<typeof vi.fn>;
  captureException: ReturnType<typeof vi.fn>;
  captureFeedback: ReturnType<typeof vi.fn>;
  captureRouterTransitionStart: ReturnType<typeof vi.fn>;
  captureRequestError: ReturnType<typeof vi.fn>;
} {
  return {
    init: vi.fn(),
    browserTracingIntegration: vi.fn(() => ({ name: "BrowserTracing" })),
    replayIntegration: vi.fn((options?: Record<string, unknown>) => ({
      name: "Replay",
      options,
    })),
    captureException: vi.fn(),
    captureFeedback: vi.fn(),
    captureRouterTransitionStart: vi.fn(),
    captureRequestError: vi.fn(),
  };
}

interface ScrubbedEvent {
  extra: Record<string, unknown>;
  contexts: {
    auth: Record<string, unknown>;
    runtime: Record<string, unknown>;
  };
  breadcrumbs: { values: Array<{ data: Record<string, unknown> }> };
  request: {
    url?: string;
    data?: unknown;
    query_string?: unknown;
    headers: Record<string, unknown>;
  };
  tags: Record<string, unknown>;
}

function sampleEvent(): Record<string, unknown> {
  return {
    event_id: "abc",
    level: "error",
    request: {
      url: `https://app.example/patient?phone=${encodeURIComponent(PHONE)}`,
      data: JSON.stringify({ phone: PHONE }),
      query_string: `phone=${PHONE}`,
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        Referer: `https://app.example/patient?phone=${encodeURIComponent(
          PHONE,
        )}`,
      },
    },
    extra: {
      phone: PHONE,
      otp_code: OTP,
      patient_name: PATIENT_NAME,
      actor_id: 7,
    },
    contexts: {
      auth: { token: TOKEN, scope: "patient" },
      runtime: { name: "node" },
    },
    breadcrumbs: {
      values: [
        {
          data: {
            phone: PHONE,
            note: "free text",
            url: "https://app.example/patient?phone=%2B919876543210",
            from: "/patient?phone=%2B919876543210",
            to: "/patient/record?phone=%2B919876543210",
          },
        },
      ],
    },
    tags: { route: "/patient" },
  };
}

beforeEach(() => {
  resetSentryInitForTests();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("readSentryConfig", () => {
  it("is inert when the DSN is missing", () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", undefined);

    const config = readSentryConfig();

    expect(config.dsn).toBe("");
    expect(config.enabled).toBe(false);
    expect(isSentryActive(config)).toBe(false);
  });

  it("treats a whitespace DSN as missing", () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "   ");

    expect(isSentryActive(readSentryConfig())).toBe(false);
  });

  it("enables reporting when a DSN is configured", () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", DSN);

    const config = readSentryConfig();

    expect(config.dsn).toBe(DSN);
    expect(isSentryActive(config)).toBe(true);
  });

  it("stays inert when explicitly disabled even with a DSN", () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", DSN);
    vi.stubEnv("NEXT_PUBLIC_SENTRY_ENABLED", "false");

    expect(isSentryActive(readSentryConfig())).toBe(false);
  });

  it("keeps user feedback off unless explicitly enabled with a DSN", () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", DSN);
    vi.stubEnv("NEXT_PUBLIC_SENTRY_FEEDBACK_ENABLED", undefined);

    expect(readSentryConfig().feedbackEnabled).toBe(false);
    expect(isSentryFeedbackEnabled(readSentryConfig())).toBe(false);

    vi.stubEnv("NEXT_PUBLIC_SENTRY_FEEDBACK_ENABLED", "true");
    const enabled = readSentryConfig();
    expect(enabled.feedbackEnabled).toBe(true);
    expect(isSentryFeedbackEnabled(enabled)).toBe(true);

    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "");
    expect(isSentryFeedbackEnabled(readSentryConfig())).toBe(false);
  });

  it("uses conservative sampling defaults", () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", DSN);
    vi.stubEnv("NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE", undefined);
    vi.stubEnv("NEXT_PUBLIC_SENTRY_REPLAY_SESSION_SAMPLE_RATE", undefined);
    vi.stubEnv("NEXT_PUBLIC_SENTRY_REPLAY_ERROR_SAMPLE_RATE", undefined);

    const config = readSentryConfig();

    expect(config.tracesSampleRate).toBe(0.1);
    expect(config.replaySessionSampleRate).toBe(0);
    expect(config.replayErrorSampleRate).toBe(0.1);
  });

  it("reads and clamps configured sample rates to 0..1", () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE", "2");
    vi.stubEnv("NEXT_PUBLIC_SENTRY_REPLAY_SESSION_SAMPLE_RATE", "-1");
    vi.stubEnv("NEXT_PUBLIC_SENTRY_REPLAY_ERROR_SAMPLE_RATE", "0.5");

    const config = readSentryConfig();

    expect(config.tracesSampleRate).toBe(1);
    expect(config.replaySessionSampleRate).toBe(0);
    expect(config.replayErrorSampleRate).toBe(0.5);
  });

  it("resolves environment and release from explicit then deployment env", () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_ENVIRONMENT", "staging");
    vi.stubEnv("NEXT_PUBLIC_SENTRY_RELEASE", "deadbee");

    let config = readSentryConfig();
    expect(config.environment).toBe("staging");
    expect(config.release).toBe("deadbee");

    vi.stubEnv("NEXT_PUBLIC_SENTRY_ENVIRONMENT", "");
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "preview");
    vi.stubEnv("NEXT_PUBLIC_SENTRY_RELEASE", "");
    vi.stubEnv("NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA", "cafebabe");

    config = readSentryConfig();
    expect(config.environment).toBe("preview");
    expect(config.release).toBe("cafebabe");
  });

  it("falls back to a safe release when no SHA is available", () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_RELEASE", "");
    vi.stubEnv("NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA", "");

    expect(readSentryConfig().release).toBe("unknown");
  });
});

describe("resolveSentryIngestOrigin", () => {
  it("returns the ingest origin only, dropping key and project path", () => {
    expect(resolveSentryIngestOrigin(DSN)).toBe("https://o0.ingest.sentry.io");
  });

  it("returns null for an empty or malformed DSN", () => {
    expect(resolveSentryIngestOrigin("")).toBeNull();
    expect(resolveSentryIngestOrigin("not-a-url")).toBeNull();
  });
});

describe("trace propagation targets", () => {
  it("limits propagation to same-origin and configured API origin", () => {
    const targets = resolveTracePropagationTargets(
      "https://api.caresetu.test/v1",
    );

    expect(targets[0]).toEqual(/^\//);
    expect(
      (targets[1] as RegExp).test("https://api.caresetu.test/v1/auth/login"),
    ).toBe(true);
    expect(
      (targets[1] as RegExp).test(
        "https://evil.example/https://api.caresetu.test",
      ),
    ).toBe(false);
    expect((targets[1] as RegExp).test("https://other.example/v1")).toBe(false);
  });

  it("keeps same-origin target when API base URL is invalid", () => {
    expect(resolveTracePropagationTargets("not-a-url")).toEqual([/^\//]);
  });
});

describe("trace id tagging", () => {
  it("reads x-trace-id response header", () => {
    const response = new Response(null, {
      headers: { "x-trace-id": "trace-123" },
    });
    expect(readTraceIdFromResponse(response)).toBe("trace-123");
  });

  it("reads no trace id from a response that carries no headers", () => {
    const response = { ok: true } as unknown as Response;
    expect(readTraceIdFromResponse(response)).toBeNull();
  });

  it("tags the active Sentry scope when a trace id exists", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", DSN);
    const scope = { setTag: vi.fn() };
    const sdk = { ...fakeSdk(), getCurrentScope: () => scope };

    await initSentry(activeConfig(), "client", async () => sdk);
    await tagSentryTraceId("trace-123");

    expect(scope.setTag).toHaveBeenCalledWith("trace_id", "trace-123");
  });

  it("does nothing when trace id is missing or Sentry is inactive", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "");
    const sdk = { ...fakeSdk(), getCurrentScope: () => ({ setTag: vi.fn() }) };

    await tagSentryTraceId(null);
    await tagSentryTraceId("trace-123");

    expect(sdk.getCurrentScope().setTag).not.toHaveBeenCalled();
  });
});

describe("PHI scrubber", () => {
  it("redacts denylisted keys at any nesting depth", () => {
    const redacted = redactValue(sampleEvent()) as unknown as ScrubbedEvent;

    expect(redacted.extra.phone).toBe(REDACTED_VALUE);
    expect(redacted.extra.otp_code).toBe(REDACTED_VALUE);
    expect(redacted.extra.patient_name).toBe(REDACTED_VALUE);
    expect(redacted.contexts.auth.token).toBe(REDACTED_VALUE);
    expect(redacted.contexts.runtime.name).toBe(REDACTED_VALUE);
    expect(redacted.breadcrumbs.values[0].data.note).toBe(REDACTED_VALUE);
    expect(redacted.request.headers.Authorization).toBe(REDACTED_VALUE);
    expect(redacted.request.headers.Referer).toBe(REDACTED_VALUE);
  });

  it("strips query strings from URL-bearing breadcrumb fields", () => {
    const redacted = redactValue(sampleEvent()) as unknown as ScrubbedEvent;
    const data = redacted.breadcrumbs.values[0].data;

    expect(data.url).toBe("https://app.example/patient");
    expect(data.from).toBe("/patient");
    expect(data.to).toBe("/patient/record");
  });

  it("keeps pseudonymous technical context", () => {
    const redacted = redactValue(sampleEvent()) as unknown as ScrubbedEvent;

    expect(redacted.extra.actor_id).toBe(7);
    expect(redacted.contexts.auth.scope).toBe("patient");
    expect(redacted.tags.route).toBe("/patient");
  });

  it("scrubs PHI, request body, query string and URL query", () => {
    const scrubbed = scrubEvent(sampleEvent());

    expect(scrubbed).not.toBeNull();
    const out = JSON.stringify(scrubbed);
    expect(out).not.toContain(PHONE);
    expect(out).not.toContain(OTP);
    expect(out).not.toContain(TOKEN);
    expect(out).not.toContain(PATIENT_NAME);
    expect(out).toContain(REDACTED_VALUE);

    const request = (scrubbed as unknown as ScrubbedEvent).request;
    expect(request.data).toBe(REDACTED_VALUE);
    expect(request.query_string).toBe(REDACTED_VALUE);
    expect(request.url).toBe("https://app.example/patient");
  });

  it("scrubs transactions with the same rule", () => {
    const transaction = {
      type: "transaction",
      transaction: "/patient",
      extra: { phone: PHONE },
      request: { data: JSON.stringify({ phone: PHONE }) },
    };

    const scrubbed = scrubTransaction(transaction);

    expect(scrubbed).not.toBeNull();
    expect(JSON.stringify(scrubbed)).not.toContain(PHONE);
  });

  it("never throws and sanitises cyclic payloads instead of dropping them", () => {
    const circular: Record<string, unknown> = { event_id: "x" };
    circular.self = circular;

    const scrubbed = scrubEvent(circular);

    expect(scrubbed).not.toBeNull();
    expect(scrubbed?.event_id).toBe("x");
    expect(scrubbed?.self).toBe(REDACTED_VALUE);
    expect(scrubEvent(null)).toBeNull();
    expect(
      scrubEvent("not-an-event" as unknown as Record<string, unknown>),
    ).toBeNull();
  });
});

describe("buildSentryOptions", () => {
  it("wires release, environment and sampling, with PII disabled and both send hooks", () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "https://api.caresetu.test");
    const sdk = fakeSdk();

    const options = buildSentryOptions(activeConfig(), "client", sdk);

    expect(options.dsn).toBe(DSN);
    expect(options.enabled).toBe(true);
    expect(options.environment).toBe("test");
    expect(options.release).toBe("abc1234");
    expect(options.tracesSampleRate).toBe(0.1);
    expect(options.replaysSessionSampleRate).toBe(0);
    expect(options.replaysOnErrorSampleRate).toBe(0.1);
    expect(options.sendDefaultPii).toBe(false);
    expect(options.beforeSend).toBe(scrubEvent);
    expect(options.beforeSendTransaction).toBe(scrubTransaction);
    const targets = options.tracePropagationTargets ?? [];
    expect((targets[0] as RegExp).test("/v1/me")).toBe(true);
    expect((targets[1] as RegExp).test("https://api.caresetu.test/v1/me")).toBe(
      true,
    );
    expect((targets[1] as RegExp).test("https://evil.example")).toBe(false);
  });

  it("adds browser tracing (web vitals/INP) and masked replay on the client", () => {
    const sdk = fakeSdk();

    const options = buildSentryOptions(activeConfig(), "client", sdk);
    const integrations = options.integrations([]);

    expect(sdk.browserTracingIntegration).toHaveBeenCalledTimes(1);
    expect(sdk.replayIntegration).toHaveBeenCalledWith({
      maskAllText: true,
      maskAllInputs: true,
      blockAllMedia: true,
    });
    expect(integrations).toHaveLength(2);
    expect(JSON.stringify(options).toLowerCase()).not.toContain("fid");
  });

  it("does not add browser integrations on server and edge runtimes", () => {
    const serverSdk = fakeSdk();
    const serverOptions = buildSentryOptions(
      activeConfig(),
      "server",
      serverSdk,
    );

    expect(serverOptions.integrations([])).toEqual([]);
    expect(serverSdk.browserTracingIntegration).not.toHaveBeenCalled();
    expect(serverSdk.replayIntegration).not.toHaveBeenCalled();

    const edgeSdk = fakeSdk();
    expect(
      buildSentryOptions(activeConfig(), "edge", edgeSdk).integrations([]),
    ).toEqual([]);
  });
});

describe("initSentry", () => {
  it("does not load or initialize the SDK when unconfigured", async () => {
    const loadSdk = vi.fn();

    const enabled = await initSentry(
      activeConfig({ dsn: "", enabled: false }),
      "client",
      loadSdk,
    );

    expect(enabled).toBe(false);
    expect(loadSdk).not.toHaveBeenCalled();
  });

  it("initializes once with the built options when configured", async () => {
    const sdk = fakeSdk();
    const loadSdk = vi.fn(async () => sdk);

    expect(await initSentry(activeConfig(), "client", loadSdk)).toBe(true);
    expect(await initSentry(activeConfig(), "client", loadSdk)).toBe(true);

    expect(loadSdk).toHaveBeenCalledTimes(1);
    expect(sdk.init).toHaveBeenCalledTimes(1);
    expect(sdk.init.mock.calls[0][0]).toMatchObject({
      dsn: DSN,
      sendDefaultPii: false,
    });
  });

  it("swallows initialisation failures and stays off", async () => {
    const loadSdk = vi.fn(async () => {
      throw new Error("vendor transport exploded");
    });

    expect(await initSentry(activeConfig(), "client", loadSdk)).toBe(false);

    const sdk = fakeSdk();
    expect(await initSentry(activeConfig(), "client", async () => sdk)).toBe(
      true,
    );
  });
});

describe("user feedback", () => {
  it("scrubs free-text PHI patterns and forwards only a safe payload", () => {
    // Extra fields a caller might pass (name/email) are structurally ignored.
    const feedback = {
      message:
        "Called +91 98765 43210 or 9876543210, email asha@example.com about 123456",
      route: "/patient?phone=9876543210",
      name: PATIENT_NAME,
      email: "asha@example.com",
    };
    const sanitized = sanitizeFeedback(feedback);

    const serialized = JSON.stringify(sanitized);
    expect(serialized).not.toContain("98765");
    expect(serialized).not.toContain("9876543210");
    expect(serialized).not.toContain("asha@example.com");
    expect(serialized).not.toContain("123456");
    expect(serialized).not.toContain(PATIENT_NAME);
    expect(sanitized.message).toContain(REDACTED_VALUE);
    expect(sanitized.tags).toEqual({ route: "/patient" });
  });

  it("no-ops when feedback is disabled and never loads the SDK", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", DSN);
    vi.stubEnv("NEXT_PUBLIC_SENTRY_FEEDBACK_ENABLED", "false");
    const loadSdk = vi.fn();

    await expect(
      captureFrontendFeedback({ message: "help" }, loadSdk),
    ).resolves.toBe(false);
    expect(loadSdk).not.toHaveBeenCalled();
  });

  it("forwards scrubbed feedback to the SDK when enabled", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", DSN);
    vi.stubEnv("NEXT_PUBLIC_SENTRY_FEEDBACK_ENABLED", "true");
    const sdk = fakeSdk();
    const loadSdk = vi.fn(async () => sdk);

    const saved = await captureFrontendFeedback(
      { message: "phone 9876543210", route: "/patient?phone=9876543210" },
      loadSdk,
    );

    expect(saved).toBe(true);
    expect(sdk.captureFeedback).toHaveBeenCalledTimes(1);
    const payload = sdk.captureFeedback.mock.calls[0][0];
    expect(JSON.stringify(payload)).not.toContain("9876543210");
    expect(payload.tags).toEqual({ route: "/patient" });
  });

  it("returns false when the SDK lacks feedback support or throws", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", DSN);
    vi.stubEnv("NEXT_PUBLIC_SENTRY_FEEDBACK_ENABLED", "true");

    await expect(
      captureFrontendFeedback({ message: "help" }, async () => ({
        init: vi.fn(),
      })),
    ).resolves.toBe(false);

    await expect(
      captureFrontendFeedback({ message: "help" }, async () => {
        throw new Error("vendor down");
      }),
    ).resolves.toBe(false);
  });
});

describe("resolveCurrentRoute", () => {
  it("returns the pathname without query or hash", () => {
    expect(resolveCurrentRoute()).toBe("/");
  });
});

describe("capture helpers", () => {
  it("no-op when Sentry is unconfigured", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", undefined);
    const loadSdk = vi.fn();

    await captureFrontendException(new Error("boom"), undefined, loadSdk);
    await captureRouterTransition("/patient", "push", loadSdk);
    await captureServerRequestError(new Error("boom"), {}, {}, loadSdk);

    expect(loadSdk).not.toHaveBeenCalled();
  });

  it("forward errors and navigation to the configured SDK", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", DSN);
    const sdk = fakeSdk();
    const loadSdk = vi.fn(async () => sdk);

    const error = new Error("boom");
    await captureFrontendException(error, { route: "/patient" }, loadSdk);
    await captureRouterTransition("/patient", "push", loadSdk);
    await captureServerRequestError(
      error,
      { path: "/x" },
      { routeType: "render" },
      loadSdk,
    );

    expect(sdk.captureException).toHaveBeenCalledWith(error, {
      tags: { route: "/patient" },
    });
    expect(sdk.captureRouterTransitionStart).toHaveBeenCalledWith(
      "/patient",
      "push",
    );
    expect(sdk.captureRequestError).toHaveBeenCalledWith(
      error,
      { path: "/x" },
      { routeType: "render" },
    );
  });

  it("never throws when the SDK loader fails", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", DSN);
    const loadSdk = vi.fn(async () => {
      throw new Error("vendor down");
    });

    await expect(
      captureFrontendException(new Error("boom"), undefined, loadSdk),
    ).resolves.toBeUndefined();
  });
});
