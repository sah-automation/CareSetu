"use client";

// AuthContext - session validation, role management, and logout for the
// whole app. Mounted once at the root layout so public and dashboard
// surfaces share one session source: reads the stored session on mount,
// validates against GET /v1/me, auto-refreshes expired JWTs, and redirects
// to /login when the session is invalid. (PHASE-2.5 T3 #151; hoisted to
// root in PHASE-2.6 T01, #192)
//
// #496: mount-only validation left a fresh OTP login with no identity until a
// reload. The resumeSession seam below re-resolves the stored session's
// identity in-flow right after the OTP wizard persists it, so the post-login
// patient surface hydrates without a reload.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { QueryClientContext, type QueryClient } from "@tanstack/react-query";
import { makeQueryClient } from "@/lib/queryClient";
import {
  readSession,
  clearSession,
  readSelectedRole,
  saveSelectedRole,
  clearSelectedRole,
  type StoredSession,
} from "./session";
import {
  fetchSessionMe,
  clearCachedSessionMe,
  type MeResponse,
} from "./sessionQuery";

import {
  ACCESS_TOKEN_TTL_SECONDS,
  PROACTIVE_REFRESH_RATIO,
} from "@/lib/config";
import { resolveRole, type Role } from "@/components/dashboard/types";

const API_BASE_URL: string =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

export interface User {
  id: number;
  phone: string;
  roles: string[];
  tier: string | null;
}

export interface AuthContextValue {
  user: User | null;
  selectedRole: string | null;
  switchRole: (role: string) => void;
  logout: () => void;
  isAuthenticated: boolean;
  isLoading: boolean;
  /**
   * Session-resume seam (#496): re-run /v1/me with the stored session and
   * apply the resolved identity/roles to state in-flow. The patient OTP
   * wizard calls this immediately after persisting a freshly-minted session
   * so the post-login surface hydrates without the reload the mount-only
   * validate() used to require.
   */
  resumeSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}

interface RefreshResponse {
  jwt: string;
  refresh_token: string;
}

function clearCookie(name: string): void {
  document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
}

/**
 * MOD-001 / FEAT-001 / #988: a one-way gate held from the moment sign-out
 * starts until the login route commits. The route arrives asynchronously from
 * router.replace, so the gate is released by usePathname rather than by the
 * navigation call itself. An external store keeps the release out of an
 * effect's setState path while still re-rendering the provider on the route
 * change. Client-only: no cookie, CORS, proxy or server invalidation changes
 * (ADR-0007).
 */
interface SignOutGateStore {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => boolean;
  getServerSnapshot: () => boolean;
  begin: (targetPath: string) => void;
  setPathname: (pathname: string) => void;
}

function pathnameOf(route: string): string {
  // Operator login carries a role query; usePathname reports the path only.
  const queryIndex = route.indexOf("?");
  return queryIndex === -1 ? route : route.slice(0, queryIndex);
}

function createSignOutGateStore(): SignOutGateStore {
  let targetPath: string | null = null;
  let currentPathname = "/";
  let active = false;
  const listeners = new Set<() => void>();

  function notify(): void {
    for (const listener of listeners) listener();
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => active,
    getServerSnapshot: () => false,
    begin(nextTargetPath) {
      if (active) return;
      // Already on the login target means no protected subtree is mounted;
      // gating there would leave the login page blank with no route change.
      targetPath = currentPathname === nextTargetPath ? null : nextTargetPath;
      active = targetPath !== null;
      if (active) notify();
    },
    setPathname(nextPathname) {
      currentPathname = nextPathname;
      if (targetPath !== null && currentPathname === targetPath) {
        targetPath = null;
        active = false;
        notify();
      }
    },
  };
}

function applyMe(
  me: MeResponse,
  setUser: (u: User) => void,
  setSelectedRole: (r: string) => void,
) {
  setUser({
    id: Number(me.subject_id),
    phone: me.phone,
    roles: me.roles,
    tier: me.tier ?? null,
  });
  if (me.roles.length > 0) {
    const saved = readSelectedRole();
    const role = saved && me.roles.includes(saved) ? saved : me.roles[0];
    setSelectedRole(role);
  }
}

class RefreshError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`POST /v1/auth/refresh returned ${status}`);
    this.name = "RefreshError";
    this.status = status;
  }
}

async function fetchRefresh(refreshToken: string): Promise<RefreshResponse> {
  const res = await fetch(`${API_BASE_URL}/v1/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: refreshToken }),
    credentials: "include",
  });
  if (!res.ok) {
    throw new RefreshError(res.status);
  }
  return (await res.json()) as RefreshResponse;
}

const REFRESH_DELAYS_MS = [1000, 2000];

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableRefreshError(err: unknown): boolean {
  return !(err instanceof RefreshError && err.status < 500);
}

/**
 * Attempt a token refresh with bounded retries. The refresh token is rotated on
 * success and returned to the caller for persistence; on exhaustion the last
 * error is rethrown so callers can decide how to handle the failed session.
 *
 * api-standards §5: retry only on network failures and 5xx, never on 4xx.
 */
export async function attemptRefresh(
  refreshToken: string,
): Promise<RefreshResponse> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      return await fetchRefresh(refreshToken);
    } catch (err) {
      lastError = err;
      if (!isRetryableRefreshError(err) || attempt === 3) {
        break;
      }
      await delay(REFRESH_DELAYS_MS[attempt - 1]);
    }
  }
  if (lastError instanceof Error) {
    throw lastError;
  }
  throw new Error("token refresh exhausted");
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [signOutGate] = useState(createSignOutGateStore);
  const isSigningOut = useSyncExternalStore(
    signOutGate.subscribe,
    signOutGate.getSnapshot,
    signOutGate.getServerSnapshot,
  );

  useEffect(() => {
    signOutGate.setPathname(pathname);
  }, [pathname, signOutGate]);
  // #904: the validate/resume/refresh flows are mount-time, not render-time.
  // The router object is not a stable identity on every surface that mounts
  // AuthProvider (tests hand it a fresh object per render), so the flows read
  // it through a ref instead of an effect dependency: listing it directly
  // re-ran mount validation on every render, and once /v1/me is answered from
  // the session-query cache that loop never terminates.
  const routerRef = useRef(router);
  useEffect(() => {
    routerRef.current = router;
  });
  // #904: /v1/me runs through the shared query client (the root QueryProvider
  // supplies it; a bare mount, as in tests, falls back to a private client).
  const outerClient = useContext(QueryClientContext);
  const [fallbackClient] = useState(() => makeQueryClient());
  const queryClient: QueryClient = outerClient ?? fallbackClient;
  const [user, setUser] = useState<User | null>(null);
  const [selectedRole, setSelectedRole] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function validate() {
      const session: StoredSession | null = readSession();

      if (!session) {
        if (!cancelled) {
          setIsLoading(false);
        }
        return;
      }

      try {
        const me = await fetchSessionMe(queryClient, session.jwt);
        if (cancelled) return;

        applyMe(me, setUser, setSelectedRole);
      } catch (err) {
        if (cancelled) return;

        try {
          const refreshed = await attemptRefresh(session.refresh_token);
          if (cancelled) return;

          const updated: StoredSession = {
            ...session,
            jwt: refreshed.jwt,
            refresh_token: refreshed.refresh_token,
          };
          localStorage.setItem("caresetu.session", JSON.stringify(updated));
          localStorage.setItem("caresetu.access_jwt", refreshed.jwt);
          localStorage.setItem(
            "caresetu.refresh_token",
            refreshed.refresh_token,
          );

          const me = await fetchSessionMe(queryClient, refreshed.jwt);
          if (cancelled) return;

          applyMe(me, setUser, setSelectedRole);
        } catch (refreshErr) {
          if (cancelled) return;

          console.warn("[auth] session validation refresh failed", refreshErr);
          clearSession();
          clearCachedSessionMe(queryClient);
          clearCookie("caresetu.access_jwt");
          routerRef.current.replace("/login");
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    validate();

    return () => {
      cancelled = true;
    };
  }, [queryClient]);

  useEffect(() => {
    if (!user) {
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current);
        refreshTimerRef.current = null;
      }
      return;
    }

    let cancelled = false;

    const clearTimer = (): void => {
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current);
        refreshTimerRef.current = null;
      }
    };

    const schedule = (): void => {
      clearTimer();
      const delayMs = ACCESS_TOKEN_TTL_SECONDS * 1000 * PROACTIVE_REFRESH_RATIO;
      refreshTimerRef.current = setTimeout(() => {
        void tick();
      }, delayMs);
    };

    const tick = async (): Promise<void> => {
      if (cancelled) return;
      const session = readSession();
      if (!session) {
        clearTimer();
        return;
      }
      try {
        const refreshed = await attemptRefresh(session.refresh_token);
        if (cancelled) return;
        const updated: StoredSession = {
          ...session,
          jwt: refreshed.jwt,
          refresh_token: refreshed.refresh_token,
        };
        localStorage.setItem("caresetu.session", JSON.stringify(updated));
        localStorage.setItem("caresetu.access_jwt", refreshed.jwt);
        localStorage.setItem("caresetu.refresh_token", refreshed.refresh_token);
        if (cancelled) return;
        schedule();
      } catch (err) {
        if (cancelled) return;

        console.warn("[auth] proactive refresh failed, scheduling retry", err);
        // Retry once with backoff before force logout
        clearTimer();
        refreshTimerRef.current = setTimeout(() => {
          void tickRetry();
        }, 5_000);
      }
    };

    const tickRetry = async (): Promise<void> => {
      if (cancelled) return;
      const session = readSession();
      if (!session) {
        clearTimer();
        return;
      }
      try {
        const refreshed = await attemptRefresh(session.refresh_token);
        if (cancelled) return;
        const updated: StoredSession = {
          ...session,
          jwt: refreshed.jwt,
          refresh_token: refreshed.refresh_token,
        };
        localStorage.setItem("caresetu.session", JSON.stringify(updated));
        localStorage.setItem("caresetu.access_jwt", refreshed.jwt);
        localStorage.setItem("caresetu.refresh_token", refreshed.refresh_token);
        if (cancelled) return;
        schedule();
      } catch (err) {
        if (cancelled) return;

        console.warn(
          "[auth] proactive refresh retry failed, forcing logout",
          err,
        );
        clearTimer();
        clearSession();
        clearCookie("caresetu.access_jwt");
        setUser(null);
        setSelectedRole(null);
        routerRef.current.replace("/login");
      }
    };

    schedule();

    return () => {
      cancelled = true;
      clearTimer();
    };
  }, [user]);

  function switchRole(role: string) {
    setSelectedRole(role);
    saveSelectedRole(role);
  }

  // Session-resume seam (#496): resolves identity in-flow after the OTP flow
  // persists a fresh login session. Deliberately reuses the same /v1/me (+
  // refresh retry) resolution path as mount validation instead of decoding the
  // stored JWT client-side, so identity and roles are sourced the same way
  // across reloads and fresh logins. On refresh exhaustion the session is
  // cleared and the user is sent to /login (#837): a token that cannot be
  // refreshed must not leave the app half-authenticated.
  const resumeSession = useCallback(async (): Promise<void> => {
    const session: StoredSession | null = readSession();
    if (!session) return;

    try {
      const me = await fetchSessionMe(queryClient, session.jwt);
      applyMe(me, setUser, setSelectedRole);
    } catch (err) {
      try {
        const refreshed = await attemptRefresh(session.refresh_token);

        const updated: StoredSession = {
          ...session,
          jwt: refreshed.jwt,
          refresh_token: refreshed.refresh_token,
        };
        localStorage.setItem("caresetu.session", JSON.stringify(updated));
        localStorage.setItem("caresetu.access_jwt", refreshed.jwt);
        localStorage.setItem("caresetu.refresh_token", refreshed.refresh_token);

        const me = await fetchSessionMe(queryClient, refreshed.jwt);
        applyMe(me, setUser, setSelectedRole);
      } catch (refreshErr) {
        console.warn("[auth] session resume refresh failed", refreshErr);
        clearSession();
        clearCachedSessionMe(queryClient);
        clearCookie("caresetu.access_jwt");
        setUser(null);
        setSelectedRole(null);
        routerRef.current.replace("/login");
      }
    }
  }, [queryClient]);

  function logout() {
    if (signOutGate.getSnapshot()) return;

    // Determine the redirect target from the user's current role BEFORE
    // clearing the session, so we know which login surface to land on.
    // Prefer an explicit staff role carried by the session over the selected
    // shell, so a staff account logs back in to the staff surface even when
    // its last active shell was the patient one (spec #956).
    const roles = user?.roles ?? [];
    const roleFromSession = roles.includes("operator")
      ? "operator"
      : roles.includes("partner")
        ? "partner"
        : roles.includes("doctor")
          ? "doctor"
          : roles.includes("patient")
            ? "patient"
            : null;
    const currentRole: Role = resolveRole(roleFromSession ?? selectedRole);

    let target = "/login";
    if (currentRole === "operator") {
      target = "/staff/login?role=operator";
    } else if (currentRole === "partner" || currentRole === "doctor") {
      target = "/staff/login";
    }

    // #988: hide the protected subtree before any session state is cleared,
    // so identity-keyed providers, pollers and record queries unmount while
    // they still have their authorized context instead of remounting with no
    // JWT during the soft navigation.
    signOutGate.begin(pathnameOf(target));

    clearSession();
    clearSelectedRole();
    clearCachedSessionMe(queryClient);
    clearCookie("caresetu.access_jwt");
    if (refreshTimerRef.current) {
      clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = null;
    }
    setUser(null);
    setSelectedRole(null);

    router.replace(target);
  }

  return (
    <QueryClientContext.Provider value={queryClient}>
      <AuthContext.Provider
        value={{
          user,
          selectedRole,
          switchRole,
          logout,
          isAuthenticated: user !== null,
          isLoading,
          resumeSession,
        }}
      >
        {/* #988: a visually empty sign-out state, held until the login
              route commits. No protected page is mounted in the gap. */}
        {isSigningOut ? null : children}
      </AuthContext.Provider>
    </QueryClientContext.Provider>
  );
}
