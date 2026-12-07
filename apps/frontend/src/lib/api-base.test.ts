import { afterEach, describe, expect, it, vi } from "vitest";

const sentry = {
  readTraceIdFromResponse: vi.fn(),
  tagSentryTraceId: vi.fn(),
};

vi.mock("@/lib/observability/sentry", () => sentry);

describe("authedFetch trace correlation", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
    vi.clearAllMocks();
  });

  it("tags Sentry scope when backend returns x-trace-id", async () => {
    const response = new Response(null, {
      headers: { "x-trace-id": "trace-123" },
    });
    const fetchMock = vi.fn().mockResolvedValue(response);
    vi.stubGlobal("fetch", fetchMock);
    sentry.readTraceIdFromResponse.mockReturnValue("trace-123");
    sentry.tagSentryTraceId.mockResolvedValue(undefined);

    const { authedFetch } = await import("./api-base");
    const out = await authedFetch("https://api.example.test/v1/me");

    expect(out).toBe(response);
    expect(sentry.tagSentryTraceId).toHaveBeenCalledWith("trace-123");
  });

  it("still returns response when no trace id is present", async () => {
    const response = new Response(null);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
    sentry.readTraceIdFromResponse.mockReturnValue(null);
    sentry.tagSentryTraceId.mockResolvedValue(undefined);

    const { authedFetch } = await import("./api-base");
    await authedFetch("https://api.example.test/v1/me");

    expect(sentry.tagSentryTraceId).toHaveBeenCalledWith(null);
  });

  it("still returns the response when the trace id read throws", async () => {
    const response = new Response(null);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
    sentry.readTraceIdFromResponse.mockImplementation(() => {
      throw new TypeError("no headers on the response");
    });

    const { authedFetch } = await import("./api-base");

    await expect(authedFetch("https://api.example.test/v1/me")).resolves.toBe(
      response,
    );
  });
});
