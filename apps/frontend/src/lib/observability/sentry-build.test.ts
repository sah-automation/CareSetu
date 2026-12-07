import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  buildSentryWrapperOptions,
  readSentryBuildConfig,
  type SentryBuildConfig,
} from "./sentry-build";

const ENV_KEYS = [
  "SENTRY_AUTH_TOKEN",
  "SENTRY_ORG",
  "SENTRY_PROJECT",
  "SENTRY_SOURCEMAPS_UPLOAD",
  "SENTRY_RELEASE",
  "NEXT_PUBLIC_SENTRY_RELEASE",
  "NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA",
  "VERCEL_GIT_COMMIT_SHA",
  "GITHUB_SHA",
] as const;

function clearEnv(): void {
  for (const key of ENV_KEYS) vi.stubEnv(key, undefined);
}

function enableAll(): void {
  vi.stubEnv("SENTRY_AUTH_TOKEN", "test-auth-token");
  vi.stubEnv("SENTRY_ORG", "caresetu");
  vi.stubEnv("SENTRY_PROJECT", "frontend");
}

beforeEach(() => {
  clearEnv();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("readSentryBuildConfig", () => {
  it("disables upload when no secrets are configured", () => {
    const config = readSentryBuildConfig();

    expect(config.uploadEnabled).toBe(false);
    expect(config.authToken).toBe("");
    expect(config.org).toBe("");
    expect(config.project).toBe("");
  });

  it("requires the auth token, org and project together", () => {
    enableAll();
    expect(readSentryBuildConfig().uploadEnabled).toBe(true);

    for (const missing of [
      "SENTRY_AUTH_TOKEN",
      "SENTRY_ORG",
      "SENTRY_PROJECT",
    ]) {
      clearEnv();
      enableAll();
      vi.stubEnv(missing, undefined);
      expect(readSentryBuildConfig().uploadEnabled).toBe(false);
    }
  });

  it("honours the explicit upload kill switch", () => {
    enableAll();
    vi.stubEnv("SENTRY_SOURCEMAPS_UPLOAD", "false");

    expect(readSentryBuildConfig().uploadEnabled).toBe(false);
  });

  it("resolves the release from the CI/Vercel commit SHA", () => {
    vi.stubEnv("VERCEL_GIT_COMMIT_SHA", "vercel-sha");
    expect(readSentryBuildConfig().release).toBe("vercel-sha");

    vi.stubEnv("NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA", "public-vercel-sha");
    expect(readSentryBuildConfig().release).toBe("public-vercel-sha");

    vi.stubEnv("NEXT_PUBLIC_SENTRY_RELEASE", "explicit-release");
    expect(readSentryBuildConfig().release).toBe("explicit-release");

    vi.stubEnv("SENTRY_RELEASE", "server-release");
    expect(readSentryBuildConfig().release).toBe("server-release");
  });
});

describe("buildSentryWrapperOptions", () => {
  function configured(): SentryBuildConfig {
    return {
      authToken: "test-auth-token",
      org: "caresetu",
      project: "frontend",
      release: "abc1234",
      uploadEnabled: true,
    };
  }

  it("wires auth, release and sourcemap upload when fully configured", () => {
    const options = buildSentryWrapperOptions(configured());

    expect(options.org).toBe("caresetu");
    expect(options.project).toBe("frontend");
    expect(options.authToken).toBe("test-auth-token");
    expect(options.silent).toBe(true);
    expect(options.telemetry).toBe(false);
    expect(options.widenClientFileUpload).toBe(true);
    expect(options.sourcemaps?.disable).toBe(false);
    expect(options.release).toMatchObject({
      name: "abc1234",
      create: true,
      finalize: true,
      inject: true,
    });
  });

  it("disables sourcemaps and omits the release when secrets are missing", () => {
    const options = buildSentryWrapperOptions({
      authToken: "",
      org: "",
      project: "",
      release: "",
      uploadEnabled: false,
    });

    expect(options.sourcemaps?.disable).toBe(true);
    expect(options.release).toBeUndefined();
    expect(options.org).toBeUndefined();
    expect(options.project).toBeUndefined();
    expect(options.authToken).toBeUndefined();
  });

  it("never fails the build when an upload errors", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const options = buildSentryWrapperOptions(configured());

    expect(
      () => options.errorHandler?.(new Error("upload exploded")),
    ).not.toThrow();
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("source map upload failed"),
    );
    warn.mockRestore();
  });
});
