// Sentry build-time seam (issue #1010).
//
// Decides whether the Next.js build uploads source maps and tags the release,
// based only on the CI/Vercel secrets SENTRY_AUTH_TOKEN + SENTRY_ORG +
// SENTRY_PROJECT. With any of them missing, next.config skips the Sentry
// wrapper entirely, so local builds, forks and tests are unchanged and never
// attempt an upload. The release name mirrors the runtime `resolveRelease`
// (commit SHA) so frontend events and uploaded source maps agree.
import type { withSentryConfig } from "@sentry/nextjs/config";

import { parseBoolean } from "./env";

type SentryBuildOptions = NonNullable<Parameters<typeof withSentryConfig>[1]>;

export interface SentryBuildConfig {
  authToken: string;
  org: string;
  project: string;
  release: string;
  uploadEnabled: boolean;
}

function readEnv(name: string): string {
  return (process.env[name] ?? "").trim();
}

// CI SHA precedence. The public keys match the runtime resolveRelease (RUM
// foundation); SENTRY_RELEASE / VERCEL_GIT_COMMIT_SHA / GITHUB_SHA only tag the
// uploaded maps, so non-Vercel CI must also set NEXT_PUBLIC_SENTRY_RELEASE (or
// NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA) for runtime events to share the tag.
function resolveBuildRelease(): string {
  return (
    readEnv("SENTRY_RELEASE") ||
    readEnv("NEXT_PUBLIC_SENTRY_RELEASE") ||
    readEnv("NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA") ||
    readEnv("VERCEL_GIT_COMMIT_SHA") ||
    readEnv("GITHUB_SHA")
  );
}

export function readSentryBuildConfig(): SentryBuildConfig {
  const authToken = readEnv("SENTRY_AUTH_TOKEN");
  const org = readEnv("SENTRY_ORG");
  const project = readEnv("SENTRY_PROJECT");
  const uploadFlag = parseBoolean(process.env.SENTRY_SOURCEMAPS_UPLOAD, true);
  return {
    authToken,
    org,
    project,
    release: resolveBuildRelease(),
    uploadEnabled:
      uploadFlag &&
      authToken.length > 0 &&
      org.length > 0 &&
      project.length > 0,
  };
}

export function buildSentryWrapperOptions(
  config: SentryBuildConfig = readSentryBuildConfig(),
): SentryBuildOptions {
  const options: SentryBuildOptions = {
    org: config.org || undefined,
    project: config.project || undefined,
    authToken: config.authToken || undefined,
    silent: true,
    // The uploader must never phone home on our behalf.
    telemetry: false,
    widenClientFileUpload: true,
    sourcemaps: {
      // When secrets are missing the wrapper is not applied at all; this value
      // keeps a manual/partial call from attempting an upload too.
      disable: !config.uploadEnabled,
    },
    // A Sentry outage or a bad token must never fail a deploy: log and move on.
    errorHandler: (error: Error) => {
      console.warn(
        `[sentry] source map upload failed; continuing build: ${error.message}`,
      );
    },
  };
  if (config.release) {
    options.release = {
      name: config.release,
      create: true,
      finalize: true,
      inject: true,
    };
  }
  return options;
}
