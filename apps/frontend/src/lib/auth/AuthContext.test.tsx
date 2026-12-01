import { act, render, screen, waitFor, cleanup } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";

import { AuthProvider, useAuth, type AuthContextValue } from "./AuthContext";
import { HINT_COOKIE, type StoredSession } from "./session";
import {
  ACCESS_TOKEN_TTL_SECONDS,
  PROACTIVE_REFRESH_RATIO,
} from "@/lib/config";

const PROACTIVE_REFRESH_MS =
  ACCESS_TOKEN_TTL_SECONDS * 1000 * PROACTIVE_REFRESH_RATIO;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const VALID_SESSION: StoredSession = {
  jwt: "test-jwt-token",
  refresh_token: "test-refresh-token",
  jti: "jti-1",
  scope: "patient",
  identity_id: 42,
  phone: "+911234567890",
};

const ME_RESPONSE = {
  // /v1/me models the principal as a numeric-string subject_id (#196).
  subject_id: "42",
  phone: "+911234567890",
  roles: ["patient", "partner"],
};

const REFRESH_RESPONSE = {
  jwt: "refreshed-jwt",
  refresh_token: "refreshed-refresh",
};

function setStoredSession(session: StoredSession) {
  localStorage.setItem("caresetu.session", JSON.stringify(session));
  localStorage.setItem("caresetu.access_jwt", session.jwt);
  localStorage.setItem("caresetu.refresh_token", session.refresh_token);
}

function TestConsumer() {
  const auth = useAuth();
  return (
    <div>
      <span data-testid="is-loading">{String(auth.isLoading)}</span>
      <span data-testid="is-authenticated">{String(auth.isAuthenticated)}</span>
      <span data-testid="user-id">{auth.user?.id ?? "null"}</span>
      <span data-testid="user-phone">{auth.user?.phone ?? "null"}</span>
      <span data-testid="roles">{auth.user?.roles?.join(",") ?? "none"}</span>
      <span data-testid="selected-role">{auth.selectedRole ?? "none"}</span>
      <button onClick={() => auth.switchRole("partner")}>switch</button>
      <button onClick={auth.logout}>logout</button>
      <button data-testid="resume" onClick={() => void auth.resumeSession()}>
        resume
      </button>
    </div>
  );
}

function renderWithAuth(ui?: ReactNode) {
  return render(<AuthProvider>{ui ?? <TestConsumer />}</AuthProvider>);
}

async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

const mockReplace = vi.fn();
const stableRouter = { replace: mockReplace };

let mockPathname = "/";
const pathnameListeners = new Set<() => void>();

function subscribePathname(listener: () => void): () => void {
  pathnameListeners.add(listener);
  return () => {
    pathnameListeners.delete(listener);
  };
}

function getPathnameSnapshot(): string {
  return mockPathname;
}

function useMockPathname(): string {
  return useSyncExternalStore(
    subscribePathname,
    getPathnameSnapshot,
    getPathnameSnapshot,
  );
}

function setMockPathname(next: string): void {
  mockPathname = next;
  for (const listener of pathnameListeners) listener();
}

function holdNavigation(): () => void {
  let release!: () => void;
  mockReplace.mockImplementation(
    () =>
      new Promise<void>((resolve) => {
        release = resolve;
      }),
  );
  return () => release();
}

vi.mock("next/navigation", () => ({
  useRouter: () => stableRouter,
  usePathname: () => useMockPathname(),
}));

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

beforeEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  mockReplace.mockReset();
  setMockPathname("/");
  document.cookie =
    "caresetu_authed=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
});

afterEach(() => {
  cleanup();
});

describe("AuthProvider", () => {
  it("shows loading then unauthenticated when no session is stored", async () => {
    renderWithAuth();

    await waitFor(() => {
      expect(screen.getByTestId("is-loading").textContent).toBe("false");
    });

    expect(screen.getByTestId("is-authenticated").textContent).toBe("false");
    expect(screen.getByTestId("user-id").textContent).toBe("null");
  });

  it("validates session via GET /v1/me and populates user", async () => {
    setStoredSession(VALID_SESSION);

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify(ME_RESPONSE), { status: 200 }),
    );

    renderWithAuth();

    await waitFor(() => {
      expect(screen.getByTestId("is-loading").textContent).toBe("false");
    });

    expect(screen.getByTestId("is-authenticated").textContent).toBe("true");
    expect(screen.getByTestId("user-id").textContent).toBe("42");
    expect(screen.getByTestId("user-phone").textContent).toBe("+911234567890");
    expect(screen.getByTestId("roles").textContent).toBe("patient,partner");
    expect(screen.getByTestId("selected-role").textContent).toBe("patient");

    expect(globalThis.fetch).toHaveBeenCalledWith(
      "http://localhost:8000/v1/me",
      {
        headers: { Authorization: "Bearer test-jwt-token" },
        credentials: "include",
      },
    );
  });

  it("refreshes JWT when /v1/me returns 401 then retries", async () => {
    setStoredSession(VALID_SESSION);

    const fetchSpy = vi.spyOn(globalThis, "fetch");

    // First call: /v1/me returns 401
    fetchSpy.mockResolvedValueOnce(new Response("", { status: 401 }));
    // Second call: /v1/auth/refresh succeeds
    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify(REFRESH_RESPONSE), { status: 200 }),
    );
    // Third call: /v1/me with new JWT succeeds
    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify(ME_RESPONSE), { status: 200 }),
    );

    renderWithAuth();

    await waitFor(() => {
      expect(screen.getByTestId("is-authenticated").textContent).toBe("true");
    });

    expect(fetchSpy).toHaveBeenCalledTimes(3);
    expect(fetchSpy.mock.calls[1][0]).toBe(
      "http://localhost:8000/v1/auth/refresh",
    );

    // New tokens should be in localStorage
    expect(localStorage.getItem("caresetu.access_jwt")).toBe("refreshed-jwt");
    expect(localStorage.getItem("caresetu.refresh_token")).toBe(
      "refreshed-refresh",
    );
  });

  it("redirects to /login when refresh also fails", async () => {
    setStoredSession(VALID_SESSION);

    vi.useFakeTimers();
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    // /v1/me fails
    fetchSpy.mockResolvedValueOnce(new Response("", { status: 401 }));
    // refresh also fails all three attempts
    fetchSpy.mockResolvedValueOnce(new Response("", { status: 401 }));
    fetchSpy.mockResolvedValueOnce(new Response("", { status: 401 }));
    fetchSpy.mockResolvedValueOnce(new Response("", { status: 401 }));

    renderWithAuth();
    await vi.runAllTimersAsync();
    vi.useRealTimers();

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/login");
    });

    // Session should be cleared
    expect(localStorage.getItem("caresetu.session")).toBeNull();
  });

  it("redirects to /login when GET /v1/me returns 500 and refresh fails", async () => {
    setStoredSession(VALID_SESSION);

    vi.useFakeTimers();
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    fetchSpy.mockResolvedValueOnce(new Response("", { status: 500 }));
    fetchSpy.mockResolvedValueOnce(new Response("", { status: 500 }));
    fetchSpy.mockResolvedValueOnce(new Response("", { status: 500 }));
    fetchSpy.mockResolvedValueOnce(new Response("", { status: 500 }));

    renderWithAuth();
    await vi.runAllTimersAsync();
    vi.useRealTimers();

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/login");
    });
  });

  it("switchRole updates the selected role", async () => {
    setStoredSession(VALID_SESSION);

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify(ME_RESPONSE), { status: 200 }),
    );

    renderWithAuth();

    await waitFor(() => {
      expect(screen.getByTestId("selected-role").textContent).toBe("patient");
    });

    await waitFor(() => {
      screen.getByText("switch").click();
    });

    await waitFor(() => {
      expect(screen.getByTestId("selected-role").textContent).toBe("partner");
    });
  });

  it("logout clears session, cookie, and redirects to /", async () => {
    setStoredSession(VALID_SESSION);

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify(ME_RESPONSE), { status: 200 }),
    );

    renderWithAuth();

    await waitFor(() => {
      expect(screen.getByTestId("is-authenticated").textContent).toBe("true");
    });

    await waitFor(() => {
      screen.getByText("logout").click();
    });

    await waitFor(() => {
      expect(localStorage.getItem("caresetu.session")).toBeNull();
      expect(localStorage.getItem("caresetu.access_jwt")).toBeNull();
      expect(mockReplace).toHaveBeenCalledWith("/staff/login");
    });

    await act(async () => {
      setMockPathname("/staff/login");
    });

    await waitFor(() => {
      expect(screen.getByTestId("is-authenticated").textContent).toBe("false");
    });
  });

  it("handles network errors on /v1/me gracefully by trying refresh", async () => {
    setStoredSession(VALID_SESSION);

    vi.useFakeTimers();
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    fetchSpy.mockRejectedValue(new TypeError("Failed to fetch"));

    renderWithAuth();
    await vi.runAllTimersAsync();
    vi.useRealTimers();

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/login");
    });
  });

  it("defaults roles to first role when user has roles", async () => {
    setStoredSession(VALID_SESSION);

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ ...ME_RESPONSE, roles: ["partner"] }), {
        status: 200,
      }),
    );

    renderWithAuth();

    await waitFor(() => {
      expect(screen.getByTestId("selected-role").textContent).toBe("partner");
    });
  });
});

// ---------------------------------------------------------------------------
// #496 session-resume seam
//
// The seam resolves a session persisted AFTER the provider mounted - exactly
// the OTP-login shape where the mount-only validate() saw no session. It reuses
// the /v1/me (+ refresh retry) resolution path and applies identity/roles
// in-flow. On refresh exhaustion the session is cleared and the user is sent to
// /login (#837), so a dead token never leaves the app half-authenticated.
// ---------------------------------------------------------------------------

describe("AuthProvider resumeSession seam (#496)", () => {
  it("resolves a session persisted after mount and applies identity/roles", async () => {
    renderWithAuth();
    await waitFor(() => {
      expect(screen.getByTestId("is-loading").textContent).toBe("false");
    });

    // The OTP flow saves the session into the already-mounted provider.
    setStoredSession(VALID_SESSION);

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify(ME_RESPONSE), { status: 200 }),
    );

    await waitFor(() => {
      screen.getByTestId("resume").click();
    });

    await waitFor(() => {
      expect(screen.getByTestId("is-authenticated").textContent).toBe("true");
    });
    expect(screen.getByTestId("user-id").textContent).toBe("42");
    expect(screen.getByTestId("user-phone").textContent).toBe("+911234567890");
    expect(screen.getByTestId("roles").textContent).toBe("patient,partner");

    expect(globalThis.fetch).toHaveBeenCalledWith(
      "http://localhost:8000/v1/me",
      {
        headers: { Authorization: "Bearer test-jwt-token" },
        credentials: "include",
      },
    );
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("is a no-op when no session is stored (never fetches)", async () => {
    renderWithAuth();
    await waitFor(() => {
      expect(screen.getByTestId("is-loading").textContent).toBe("false");
    });

    const fetchSpy = vi.spyOn(globalThis, "fetch");

    await waitFor(() => {
      screen.getByTestId("resume").click();
    });

    await waitFor(() => {
      expect(fetchSpy).not.toHaveBeenCalled();
    });
    expect(screen.getByTestId("is-authenticated").textContent).toBe("false");
  });

  it("retries through refresh when the initial /v1/me fails", async () => {
    renderWithAuth();
    await waitFor(() => {
      expect(screen.getByTestId("is-loading").textContent).toBe("false");
    });

    setStoredSession(VALID_SESSION);

    const fetchSpy = vi.spyOn(globalThis, "fetch");
    fetchSpy.mockResolvedValueOnce(new Response("", { status: 401 }));
    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify(REFRESH_RESPONSE), { status: 200 }),
    );
    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify(ME_RESPONSE), { status: 200 }),
    );

    await waitFor(() => {
      screen.getByTestId("resume").click();
    });

    await waitFor(() => {
      expect(screen.getByTestId("is-authenticated").textContent).toBe("true");
    });
    expect(fetchSpy.mock.calls[1][0]).toBe(
      "http://localhost:8000/v1/auth/refresh",
    );
    expect(localStorage.getItem("caresetu.access_jwt")).toBe("refreshed-jwt");
  });

  it("clears the session and redirects to /login when refresh is exhausted", async () => {
    renderWithAuth();
    await waitFor(() => {
      expect(screen.getByTestId("is-loading").textContent).toBe("false");
    });

    setStoredSession(VALID_SESSION);

    const fetchSpy = vi.spyOn(globalThis, "fetch");
    fetchSpy.mockResolvedValueOnce(new Response("", { status: 401 }));
    fetchSpy.mockResolvedValueOnce(new Response("", { status: 401 }));

    await waitFor(() => {
      screen.getByTestId("resume").click();
    });

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/login");
    });

    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId("is-authenticated").textContent).toBe("false");
    expect(screen.getByTestId("user-id").textContent).toBe("null");
    expect(localStorage.getItem("caresetu.session")).toBeNull();
    expect(localStorage.getItem("caresetu.access_jwt")).toBeNull();
    expect(localStorage.getItem("caresetu.refresh_token")).toBeNull();
  });

  it("does not retry a 4xx refresh rejection", async () => {
    renderWithAuth();
    await waitFor(() => {
      expect(screen.getByTestId("is-loading").textContent).toBe("false");
    });

    setStoredSession(VALID_SESSION);

    const fetchSpy = vi.spyOn(globalThis, "fetch");
    fetchSpy.mockResolvedValueOnce(new Response("", { status: 401 }));
    fetchSpy.mockResolvedValueOnce(new Response("", { status: 401 }));

    await waitFor(() => {
      screen.getByTestId("resume").click();
    });

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/login");
    });

    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });
});

// ---------------------------------------------------------------------------
// #844 proactive refresh
//
// The provider refreshes at 80% of ACCESS_TOKEN_TTL_SECONDS, persists the
// rotated pair, keeps the non-httpOnly hint cookie, reschedules from the new
// token, and tears the timer down on logout. A rejected refresh clears the
// session and redirects to /login rather than leaving a half-auth shell.
// ---------------------------------------------------------------------------

describe("AuthProvider proactive refresh (#844)", () => {
  it("refreshes at 80% of the token lifetime and persists rotated tokens", async () => {
    setStoredSession(VALID_SESSION);
    document.cookie = "caresetu_authed=1; path=/";

    vi.useFakeTimers();
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify(ME_RESPONSE), { status: 200 }),
    );

    renderWithAuth();
    await advance(0);
    expect(screen.getByTestId("is-authenticated").textContent).toBe("true");

    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify(REFRESH_RESPONSE), { status: 200 }),
    );

    await advance(PROACTIVE_REFRESH_MS - 1);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    await advance(1);
    vi.useRealTimers();

    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(fetchSpy.mock.calls[1][0]).toBe(
      "http://localhost:8000/v1/auth/refresh",
    );
    expect(localStorage.getItem("caresetu.access_jwt")).toBe("refreshed-jwt");
    expect(localStorage.getItem("caresetu.refresh_token")).toBe(
      "refreshed-refresh",
    );
    expect(document.cookie).toContain("caresetu_authed=1");
  });

  it("schedules the next refresh from the rotated token", async () => {
    setStoredSession(VALID_SESSION);

    vi.useFakeTimers();
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify(ME_RESPONSE), { status: 200 }),
    );

    renderWithAuth();
    await advance(0);

    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify(REFRESH_RESPONSE), { status: 200 }),
    );
    await advance(PROACTIVE_REFRESH_MS);
    expect(fetchSpy).toHaveBeenCalledTimes(2);

    fetchSpy.mockResolvedValueOnce(
      new Response(
        JSON.stringify({ jwt: "second-jwt", refresh_token: "second-refresh" }),
        { status: 200 },
      ),
    );
    await advance(PROACTIVE_REFRESH_MS);
    vi.useRealTimers();

    expect(fetchSpy).toHaveBeenCalledTimes(3);
    expect(localStorage.getItem("caresetu.access_jwt")).toBe("second-jwt");
  });

  it("stops refreshing after logout", async () => {
    setStoredSession(VALID_SESSION);

    vi.useFakeTimers();
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify(ME_RESPONSE), { status: 200 }),
    );

    renderWithAuth();
    await advance(0);

    act(() => {
      screen.getByText("logout").click();
    });
    await advance(PROACTIVE_REFRESH_MS);
    vi.useRealTimers();

    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("clears the session and redirects when proactive refresh is rejected", async () => {
    setStoredSession(VALID_SESSION);

    vi.useFakeTimers();
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify(ME_RESPONSE), { status: 200 }),
    );

    renderWithAuth();
    await advance(0);

    fetchSpy.mockResolvedValueOnce(new Response("", { status: 401 }));
    await advance(PROACTIVE_REFRESH_MS);

    // Retry after 5 seconds
    fetchSpy.mockResolvedValueOnce(new Response("", { status: 401 }));
    await advance(5_000);
    vi.useRealTimers();

    expect(fetchSpy).toHaveBeenCalledTimes(3);
    expect(mockReplace).toHaveBeenCalledWith("/login");
    expect(localStorage.getItem("caresetu.session")).toBeNull();
    expect(screen.getByTestId("is-authenticated").textContent).toBe("false");
  });
});

// ---------------------------------------------------------------------------
// Root-layout shared context (PHASE-2.6 T01, #192)
//
// The provider mounts once at the root layout, so sibling consumers - e.g. a
// public page header and the dashboard shell - must share one session source
// with a single /v1/me validation.
// ---------------------------------------------------------------------------

function SessionProbe({ id }: { id: string }) {
  const auth = useAuth();
  return (
    <div>
      <span data-testid={`${id}-loading`}>{String(auth.isLoading)}</span>
      <span data-testid={`${id}-authenticated`}>
        {String(auth.isAuthenticated)}
      </span>
      <span data-testid={`${id}-roles`}>
        {auth.user?.roles?.join(",") ?? "none"}
      </span>
    </div>
  );
}

describe("AuthProvider as app-wide root context", () => {
  it("serves multiple consumers from one /v1/me validation", async () => {
    setStoredSession(VALID_SESSION);
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify(ME_RESPONSE), { status: 200 }),
      );

    renderWithAuth(
      <>
        <SessionProbe id="public" />
        <SessionProbe id="dashboard" />
      </>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("public-authenticated").textContent).toBe(
        "true",
      );
    });

    expect(screen.getByTestId("dashboard-authenticated").textContent).toBe(
      "true",
    );
    expect(screen.getByTestId("public-roles").textContent).toBe(
      "patient,partner",
    );
    expect(screen.getByTestId("dashboard-roles").textContent).toBe(
      "patient,partner",
    );
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("resolves signed-out state for public consumers without any fetch", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    renderWithAuth(<SessionProbe id="public" />);

    await waitFor(() => {
      expect(screen.getByTestId("public-loading").textContent).toBe("false");
    });

    expect(screen.getByTestId("public-authenticated").textContent).toBe(
      "false",
    );
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// MOD-001 / FEAT-001 / #988 sign-out gate
//
// The regression is a transient frame: clearing the identity before soft
// navigation remounts identity-keyed protected subtrees with no JWT, so they
// issue unauthenticated reads and paint a backend-data error. The held
// navigation below makes that frame stable enough to assert.
// ---------------------------------------------------------------------------

function IdentityScopedRead() {
  const auth = useAuth();
  const identityId = auth.user?.id ?? "anon";

  useEffect(() => {
    if (identityId !== "anon") return;
    void fetch("http://localhost:8000/v1/patient/records");
  }, [identityId]);

  if (identityId === "anon") {
    return <div role="alert">Failed to load backend data</div>;
  }
  return (
    <div data-testid="protected-child">Dashboard for identity {identityId}</div>
  );
}

function IdentityScopedSubtree() {
  const auth = useAuth();
  return (
    <>
      <IdentityScopedRead key={auth.user?.id ?? "anon"} />
      <button onClick={auth.logout}>logout</button>
    </>
  );
}

describe("AuthProvider sign-out gate (#988)", () => {
  it("hides the protected subtree through held navigation until the login route commits", async () => {
    setStoredSession(VALID_SESSION);
    document.cookie = `${HINT_COOKIE}=1; path=/`;

    const fetchSpy = vi.spyOn(globalThis, "fetch");
    fetchSpy.mockImplementation((input) =>
      Promise.resolve(
        new Response(
          JSON.stringify(String(input).endsWith("/v1/me") ? ME_RESPONSE : {}),
          { status: 200 },
        ),
      ),
    );
    const releaseNavigation = holdNavigation();

    const view = renderWithAuth(<IdentityScopedSubtree />);

    await waitFor(() => {
      expect(screen.getByTestId("protected-child")).toBeInTheDocument();
    });
    fetchSpy.mockClear();

    act(() => {
      screen.getByText("logout").click();
    });

    expect(screen.queryByTestId("protected-child")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith("/staff/login");
    expect(localStorage.getItem("caresetu.session")).toBeNull();
    expect(localStorage.getItem("caresetu.access_jwt")).toBeNull();
    expect(localStorage.getItem("caresetu.refresh_token")).toBeNull();
    expect(localStorage.getItem("caresetu.selected_role")).toBeNull();
    expect(document.cookie).not.toContain(`${HINT_COOKIE}=1`);

    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.queryByTestId("protected-child")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();

    await act(async () => {
      setMockPathname("/staff/login");
      releaseNavigation();
      view.rerender(
        <AuthProvider>
          <div data-testid="login-surface" />
        </AuthProvider>,
      );
    });

    expect(screen.getByTestId("login-surface")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("ignores repeated logout clicks while the gate is held open", async () => {
    setStoredSession(VALID_SESSION);

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify(ME_RESPONSE), { status: 200 }),
    );
    holdNavigation();

    renderWithAuth();

    await waitFor(() => {
      expect(screen.getByTestId("is-authenticated").textContent).toBe("true");
    });

    const logoutButton = screen.getByText("logout");
    act(() => {
      logoutButton.click();
      logoutButton.click();
    });

    expect(mockReplace).toHaveBeenCalledTimes(1);
  });
});
