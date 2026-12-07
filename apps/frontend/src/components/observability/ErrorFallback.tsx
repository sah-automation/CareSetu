"use client";

import { useEffect, useState } from "react";

import {
  captureFrontendException,
  captureFrontendFeedback,
  isSentryFeedbackEnabled,
  resolveCurrentRoute,
} from "@/lib/observability/sentry";

// Shared fallback for the App Router error boundaries (`error.tsx` and
// `global-error.tsx`). It reports the render error through the Sentry seam,
// which no-ops when monitoring is unconfigured (issue #1008). The fallback is
// deliberately generic: it never renders the raw error message, stack or any
// captured data, so a crash cannot expose internal detail or PHI.
//
// User feedback (issue #1010) is optional: the report affordance only appears
// when Sentry reporting AND the explicit feedback flag are both on, and the
// submitted message is scrubbed by the seam before it is sent.
export function ErrorFallback({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const feedbackEnabled = isSentryFeedbackEnabled();

  useEffect(() => {
    // Read the route inside the effect so SSR (window absent) cannot cause a
    // second capture once the browser hydrates.
    const route = resolveCurrentRoute();
    void captureFrontendException(error, route ? { route } : undefined);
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
      <p style={{ maxWidth: "28rem" }}>
        We hit a problem loading this page. You can try again, and if it keeps
        happening please let us know.
      </p>
      <button type="button" onClick={() => reset()}>
        Try again
      </button>
      {feedbackEnabled ? <FeedbackPrompt /> : null}
    </div>
  );
}

// Optional, privacy-safe error feedback: collapsed behind a button, disabled
// until the user writes something, and it never forwards a name or email.
function FeedbackPrompt() {
  const [reporting, setReporting] = useState(false);
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);

  async function submitFeedback() {
    const saved = await captureFrontendFeedback({
      message,
      route: resolveCurrentRoute(),
    });
    if (saved) setSubmitted(true);
  }

  if (submitted) {
    return <p role="status">Thanks, your report was sent.</p>;
  }

  if (!reporting) {
    return (
      <button type="button" onClick={() => setReporting(true)}>
        Report this problem
      </button>
    );
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void submitFeedback();
      }}
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "0.5rem",
        maxWidth: "28rem",
        width: "100%",
      }}
    >
      <label htmlFor="error-feedback">What were you doing?</label>
      <textarea
        id="error-feedback"
        value={message}
        onChange={(event) => setMessage(event.target.value)}
        rows={4}
        maxLength={1000}
        placeholder="Briefly describe what happened. Do not include medical or personal details."
      />
      <div
        style={{
          display: "flex",
          gap: "0.5rem",
          justifyContent: "center",
        }}
      >
        <button type="submit" disabled={message.trim().length === 0}>
          Send report
        </button>
        <button type="button" onClick={() => setReporting(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}
