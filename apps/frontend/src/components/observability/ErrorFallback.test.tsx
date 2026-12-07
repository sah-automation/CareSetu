import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactElement } from "react";

import GlobalError from "@/app/global-error";
import RouteError from "@/app/error";

const mocks = vi.hoisted(() => ({
  captureFrontendException: vi.fn(),
  captureFrontendFeedback: vi.fn(async () => true),
  isSentryFeedbackEnabled: vi.fn(() => false),
  resolveCurrentRoute: vi.fn(() => "/patient"),
}));

vi.mock("@/lib/observability/sentry", () => mocks);

import { ErrorFallback } from "./ErrorFallback";

const error = new Error("internal stack with patient Asha Devi +919876543210");

function renderFallback(reset = vi.fn()) {
  render(<ErrorFallback error={error} reset={reset} />);
  return reset;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.captureFrontendFeedback.mockResolvedValue(true);
  mocks.isSentryFeedbackEnabled.mockReturnValue(false);
  mocks.resolveCurrentRoute.mockReturnValue("/patient");
});

afterEach(() => {
  cleanup();
});

describe("ErrorFallback", () => {
  it("renders a generic, safe fallback without leaking the error", () => {
    renderFallback();

    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.getByText("Something went wrong")).toBeInTheDocument();
    expect(screen.queryByText(/Asha Devi/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/9876543210/)).not.toBeInTheDocument();
  });

  it("reports the render error with the current route", () => {
    renderFallback();

    expect(mocks.captureFrontendException).toHaveBeenCalledWith(error, {
      route: "/patient",
    });
  });

  it("calls reset when the user tries again", () => {
    const reset = renderFallback();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(reset).toHaveBeenCalledTimes(1);
  });

  it("hides the feedback affordance unless feedback is enabled", () => {
    renderFallback();

    expect(
      screen.queryByRole("button", { name: "Report this problem" }),
    ).not.toBeInTheDocument();
  });

  it("submits scrubbed feedback when enabled", async () => {
    mocks.isSentryFeedbackEnabled.mockReturnValue(true);
    renderFallback();

    fireEvent.click(
      screen.getByRole("button", { name: "Report this problem" }),
    );

    const submit = screen.getByRole("button", { name: "Send report" });
    expect(submit).toBeDisabled();

    fireEvent.change(screen.getByLabelText("What were you doing?"), {
      target: { value: "The page crashed" },
    });
    fireEvent.click(submit);

    await waitFor(() =>
      expect(mocks.captureFrontendFeedback).toHaveBeenCalledWith({
        message: "The page crashed",
        route: "/patient",
      }),
    );
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Thanks, your report was sent.",
    );
  });
});

describe("App Router error boundaries", () => {
  it("route error boundary renders the shared fallback", () => {
    render(<RouteError error={error} reset={vi.fn()} />);

    expect(screen.getByRole("alert")).toBeInTheDocument();
  });

  it("global error boundary renders its own html/body around the fallback", () => {
    // Call the component directly so the test is not affected by React DOM
    // refusing to nest <html> inside the testing container.
    const tree = GlobalError({ error, reset: vi.fn() }) as ReactElement<{
      children: ReactElement<{ children: ReactElement }>;
    }>;

    expect(tree.type).toBe("html");
    const body = tree.props.children;
    expect(body.type).toBe("body");
    expect(body.props.children.type).toBe(ErrorFallback);
  });
});
