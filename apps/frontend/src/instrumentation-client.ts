// Next.js App Router browser instrumentation (issue #1008).
// The seam no-ops (and never imports the SDK) when no DSN is configured.
import {
  captureRouterTransition,
  initSentry,
} from "./lib/observability/sentry";

void initSentry();

export async function onRouterTransitionStart(
  href: string,
  navigationType: string,
): Promise<void> {
  await captureRouterTransition(href, navigationType);
}
