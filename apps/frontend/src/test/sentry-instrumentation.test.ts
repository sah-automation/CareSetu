import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  vi.doUnmock("@sentry/nextjs");
});

describe("Sentry instrumentation smoke", () => {
  it("boots with no DSN without loading or initializing the SDK", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", undefined);
    const sdkInit = vi.fn();
    vi.doMock("@sentry/nextjs", () => ({ init: sdkInit }));

    const instrumentation = await import("../instrumentation");

    await expect(instrumentation.register()).resolves.toBeUndefined();
    expect(typeof instrumentation.onRequestError).toBe("function");
    expect(sdkInit).not.toHaveBeenCalled();

    await expect(
      instrumentation.onRequestError(new Error("boom"), {}, {}),
    ).resolves.toBeUndefined();
    expect(sdkInit).not.toHaveBeenCalled();
  });

  it("initializes the SDK through the seam when a DSN is configured", async () => {
    vi.stubEnv(
      "NEXT_PUBLIC_SENTRY_DSN",
      "https://public@o0.ingest.sentry.io/1",
    );
    const sdkInit = vi.fn();
    vi.doMock("@sentry/nextjs", () => ({ init: sdkInit }));

    const { initSentry, resetSentryInitForTests } = await import(
      "../lib/observability/sentry"
    );
    resetSentryInitForTests();

    await expect(initSentry()).resolves.toBe(true);
    expect(sdkInit).toHaveBeenCalledTimes(1);

    await expect(initSentry()).resolves.toBe(true);
    expect(sdkInit).toHaveBeenCalledTimes(1);
  });
});
