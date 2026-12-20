/**
 * Shared client-side logout workflow (AUTH-01).
 * Ensures the server-side __session cookie is cleared before signing out locally.
 */
export interface PerformClientLogoutOptions {
  fetchImpl?: typeof fetch;
  clearCaches?: () => void;
  signOutFirebase?: () => Promise<void>;
}

export type PerformClientLogoutResult =
  | { ok: true }
  | { ok: false; error: string };

const LOGOUT_FAILURE_MESSAGE =
  "Unable to securely sign out right now because the server session could not be cleared. Please check your connection and try again.";

export async function performClientLogout(
  options: PerformClientLogoutOptions = {}
): Promise<PerformClientLogoutResult> {
  const fetchFn = options.fetchImpl ?? fetch;

  let res: Response;
  try {
    res = await fetchFn("/api/auth/session", { method: "DELETE" });
  } catch {
    return {
      ok: false,
      error: LOGOUT_FAILURE_MESSAGE,
    };
  }

  // Treat 2xx and 401 (session already expired/absent) as server-cleared.
  if (!res.ok && res.status !== 401) {
    return {
      ok: false,
      error: LOGOUT_FAILURE_MESSAGE,
    };
  }

  options.clearCaches?.();

  if (options.signOutFirebase) {
    try {
      await options.signOutFirebase();
    } catch {
      // Server cookie is already cleared; proceed to /login cleanly.
    }
  }

  return { ok: true };
}
