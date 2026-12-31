import type { Result } from "./core/results";

// set VITE_API_URL when building for a real server, without it the live site just has no accounts
const API_URL: string = (import.meta.env.VITE_API_URL as string | undefined) ?? (import.meta.env.DEV ? "http://localhost:8080" : "");
export const accountsEnabled = API_URL !== "";

export interface Login {
  token: string;
  account: { username: string; createdAt: string };
}

export class ApiError extends Error {
  constructor(
    readonly status: number, // 0 when the server couldnt be reached at all
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(method: string, path: string, token: string | null, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  let res: Response;
  try {
    res = await fetch(API_URL + path, { method, headers, body: body === undefined ? null : JSON.stringify(body) });
  } catch {
    throw new ApiError(0, "cant reach the server, your tests are still saved in this browser");
  }
  // some answers have no body, like deleting an account
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const detail = (data as { detail?: unknown } | null)?.detail;
    throw new ApiError(res.status, typeof detail === "string" ? detail : `the server had a problem (${res.status})`);
  }
  return data as T;
}

export const register = (username: string, password: string): Promise<Login> => request("POST", "/api/auth/register", null, { username, password });
export const login = (username: string, password: string): Promise<Login> => request("POST", "/api/auth/login", null, { username, password });
export const deleteAccount = (token: string): Promise<null> => request("DELETE", "/api/me", token);
export const fetchResults = (token: string): Promise<Result[]> => request("GET", "/api/me/results", token);
export const uploadResults = (token: string, rows: readonly Result[]): Promise<{ added: number }> => request("POST", "/api/me/results", token, rows);
