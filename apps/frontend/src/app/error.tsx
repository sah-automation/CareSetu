"use client";

import { ErrorFallback } from "@/components/observability/ErrorFallback";

// Catches render errors in route segments below the root layout. Root-layout
// errors are caught by global-error.tsx (issue #1008).
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ErrorFallback error={error} reset={reset} />;
}
