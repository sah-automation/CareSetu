// Single source for the CareSetu API origin (coding-standards section 9.2): every
// frontend HTTP client resolves the base URL through this module instead of
// re-deriving it per file.
import {
  readTraceIdFromResponse,
  tagSentryTraceId,
} from "@/lib/observability/sentry";

import { API_BASE_URL } from "@/lib/api-origin";

export { API_BASE_URL };

const JWT_KEY = "caresetu.access_jwt";

/** Read the access JWT from localStorage. Returns null when absent. */
export function getAccessToken(): string | null {
  return localStorage.getItem(JWT_KEY);
}

export async function tagTraceIdFromResponse(
  response: Response,
): Promise<void> {
  try {
    await tagSentryTraceId(readTraceIdFromResponse(response));
  } catch {
    // Observability never breaks the app.
  }
}

/**
 * Fetch wrapper that injects `Authorization: Bearer <jwt>` and sends
 * credentials for cookie transport on split-origin deploys (ADR-0005).
 * It also tags Sentry with the backend trace id when present so frontend
 * errors can be correlated to backend traces/logs (PHASE-14A #1009).
 */
export async function authedFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const jwt = getAccessToken();
  const headers = new Headers(init?.headers);
  if (jwt) {
    headers.set("Authorization", `Bearer ${jwt}`);
  }
  const response = await fetch(input, {
    ...init,
    headers,
    credentials: "include",
  });
  await tagTraceIdFromResponse(response);
  return response;
}
