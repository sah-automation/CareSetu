"use client";

import { useEffect } from "react";

import { captureFrontendException } from "@/lib/observability/sentry";

// Shared fallback for the App Router error boundaries (`error.tsx` and
// `global-error.tsx`). It reports the render error through the Sentry seam,
// which no-ops when monitoring is unconfigured (issue #1008).
export function ErrorFallback({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    void captureFrontendException(error);
  }, [error]);

  return (
    <div
      role="alert"
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "0.75rem",
        padding: "3rem 1.5rem",
        textAlign: "center",
      }}
    >
      <h1 style={{ fontSize: "1.25rem", fontWeight: 600 }}>
        Something went wrong
      </h1>
      <button type="button" onClick={() => reset()}>
        Try again
      </button>
    </div>
  );
}
