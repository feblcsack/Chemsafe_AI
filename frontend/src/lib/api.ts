import { createClient } from "@/lib/supabase/client";

/**
 * Client for the FastAPI backend.
 *
 * Every protected backend route verifies the caller's Supabase access token,
 * so `apiFetch` attaches it automatically. Contexts that cannot send headers
 * (an <img> MJPEG stream, a WebSocket) use `withToken()` to pass it as a
 * query parameter instead.
 */
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = "ApiError";
  }
}

export async function getAccessToken(): Promise<string | null> {
  const { data } = await createClient().auth.getSession();
  return data.session?.access_token ?? null;
}

type ApiInit = RequestInit & { auth?: boolean };

export async function apiFetch(path: string, init: ApiInit = {}): Promise<Response> {
  if (!API_URL) throw new ApiError(0, "The safety service is not configured.");

  const { auth = true, headers, ...rest } = init;
  const h = new Headers(headers);
  if (auth) {
    const token = await getAccessToken();
    if (token) h.set("Authorization", `Bearer ${token}`);
  }
  if (rest.body && typeof rest.body === "string" && !h.has("Content-Type")) {
    h.set("Content-Type", "application/json");
  }
  return fetch(`${API_URL}${path}`, { ...rest, headers: h });
}

/** Human-readable message for a failed response. Never exposes stack traces. */
export async function errorMessage(res: Response, fallback: string): Promise<string> {
  if (res.status === 401) return "Your session has expired. Sign in again.";
  if (res.status === 403) return "You don't have access to this.";
  if (res.status >= 500) return fallback;
  try {
    const body = await res.json();
    if (typeof body?.detail === "string") return body.detail;
  } catch {
    /* not JSON */
  }
  return fallback;
}

/** apiFetch + JSON parse; throws ApiError with a safe message on failure. */
export async function apiJson<T>(path: string, init: ApiInit = {}, fallback = "Request failed"): Promise<T> {
  let res: Response;
  try {
    res = await apiFetch(path, init);
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(0, "Can't reach the safety service. Check your connection.");
  }
  if (!res.ok) throw new ApiError(res.status, await errorMessage(res, fallback));
  return res.json() as Promise<T>;
}

export function withToken(url: string, token: string | null): string {
  if (!token) return url;
  return `${url}${url.includes("?") ? "&" : "?"}token=${encodeURIComponent(token)}`;
}
