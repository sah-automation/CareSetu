import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const REPORT_URI = "https://reports.example/csp";
const DSN = "https://public@o0.ingest.sentry.io/123";

async function cspHeaderValue(): Promise<string | undefined> {
  vi.resetModules();
  const { default: nextConfig } = await import("../../next.config");
  const rules = await nextConfig.headers();
  const global = rules.find((rule) => rule.source === "/(.*)");
  return global?.headers.find(
    (header) => header.key === "Content-Security-Policy-Report-Only",
  )?.value;
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_CSP_REPORT_URI", REPORT_URI);
  vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "https://api.example");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("next config Sentry CSP", () => {
  it("keeps the API origin in connect-src without a Sentry DSN", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", undefined);

    const csp = await cspHeaderValue();

    expect(csp).toContain("connect-src 'self' https://api.example");
    expect(csp).not.toContain("sentry.io");
  }, 15000);

  it("adds the narrow Sentry ingest origin to connect-src when configured", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", DSN);

    const csp = await cspHeaderValue();

    expect(csp).toContain(
      "connect-src 'self' https://api.example https://o0.ingest.sentry.io",
    );
    expect(csp).not.toContain(DSN);
  }, 15000);

  it("does not allow Sentry when reporting is explicitly disabled", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", DSN);
    vi.stubEnv("NEXT_PUBLIC_SENTRY_ENABLED", "false");

    const csp = await cspHeaderValue();

    expect(csp).not.toContain("sentry.io");
  }, 15000);
});
