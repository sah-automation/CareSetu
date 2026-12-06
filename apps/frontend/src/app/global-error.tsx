"use client";

import { ErrorFallback } from "@/components/observability/ErrorFallback";

// Catches errors thrown in the root layout, where error.tsx cannot apply
// (issue #1008). It must render its own html/body.
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body>
        <ErrorFallback error={error} reset={reset} />
      </body>
    </html>
  );
}
