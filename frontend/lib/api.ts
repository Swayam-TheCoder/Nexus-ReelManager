export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:5000";

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(message: string, status: number, code: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const prefix = `${name}=`;
  const parts = document.cookie.split(";");
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length));
    }
  }
  return null;
}

let cachedCsrfToken: string | null = null;

async function ensureCsrfToken(): Promise<string> {
  const cookieToken = readCookie("nexus_csrf");
  if (cookieToken) {
    cachedCsrfToken = cookieToken;
    return cookieToken;
  }
  if (cachedCsrfToken) {
    return cachedCsrfToken;
  }

  const res = await fetch(`${API_BASE_URL}/api/auth/csrf`, {
    method: "GET",
    credentials: "include",
  });
  const payload = (await res.json()) as { data?: { csrfToken?: string } };
  const token = payload.data?.csrfToken || readCookie("nexus_csrf") || "";
  cachedCsrfToken = token;
  return token;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const method = (options.method || "GET").toUpperCase();
  const headers = new Headers(options.headers);

  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    const csrf = await ensureCsrfToken();
    if (csrf) {
      headers.set("X-CSRF-Token", csrf);
    }
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    method,
    headers,
    credentials: "include",
  });

  // Update cached CSRF token if backend rotated it in response cookie
  const refreshedCookie = readCookie("nexus_csrf");
  if (refreshedCookie) {
    cachedCsrfToken = refreshedCookie;
  }

  const payload = await response.json().catch(() => null);

  if (!response.ok || !payload?.success) {
    const errorObj = payload?.error;
    throw new ApiError(
      errorObj?.message || `Request failed with status ${response.status}`,
      response.status,
      errorObj?.code || "REQUEST_FAILED",
      errorObj?.details
    );
  }

  return payload.data as T;
}

export function getGoogleOAuthUrl(): string {
  return `${API_BASE_URL}/api/auth/google`;
}
