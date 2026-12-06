// Next.js App Router server/edge instrumentation (issue #1008).
// Next calls register() once per runtime; the seam no-ops without a DSN.
import {
  captureServerRequestError,
  initSentry,
} from "./lib/observability/sentry";

export async function register(): Promise<void> {
  const runtime = process.env.NEXT_RUNTIME === "edge" ? "edge" : "server";
  await initSentry(undefined, runtime);
}

export async function onRequestError(
  error: unknown,
  request: unknown,
  errorContext: unknown,
): Promise<void> {
  await captureServerRequestError(error, request, errorContext);
}
