const ENV_API_URL = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/+$/, "") || "";

export const API_BASE_URL = ENV_API_URL || "http://localhost:5000";

const DEFAULT_TIMEOUT_MS = 45_000;
const RETRYABLE_CSRF_CODES = new Set([
  "CSRF_TOKEN_MISSING",
  "CSRF_TOKEN_INVALID",
  "CSRF_TOKEN_MISMATCH",
]);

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

function assertValidApiBaseUrl(): void {
  if (typeof window === "undefined") return;
  const host = window.location.hostname;
  const isLocalHost = host === "localhost" || host === "127.0.0.1";
  if (!ENV_API_URL && !isLocalHost) {
    throw new ApiError(
      "API URL is not configured for production (missing NEXT_PUBLIC_API_URL).",
      0,
      "API_URL_NOT_CONFIGURED"
    );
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

function syncCsrfFromResponse(response: Response): void {
  const headerToken = response.headers.get("X-CSRF-Token");
  if (headerToken) {
    cachedCsrfToken = headerToken;
    return;
  }
  const cookieToken = readCookie("nexus_csrf");
  if (cookieToken) {
    cachedCsrfToken = cookieToken;
  }
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const externalSignal = init.signal;

  if (externalSignal?.aborted) {
    controller.abort(externalSignal.reason);
  } else if (externalSignal) {
    externalSignal.addEventListener("abort", () => controller.abort(externalSignal.reason), {
      once: true,
    });
  }

  const timeoutId = globalThis.setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiError(
        "Request timed out while communicating with the NEXUS server.",
        408,
        "REQUEST_TIMEOUT"
      );
    }
    throw new ApiError(
      "Unable to reach the NEXUS API server. Check your connection or backend availability.",
      0,
      "NETWORK_ERROR"
    );
  } finally {
    globalThis.clearTimeout(timeoutId);
  }
}

async function ensureCsrfToken(forceRefresh = false): Promise<string> {
  assertValidApiBaseUrl();

  if (!forceRefresh) {
    const cookieToken = readCookie("nexus_csrf");
    if (cookieToken) {
      cachedCsrfToken = cookieToken;
      return cookieToken;
    }
    if (cachedCsrfToken) {
      return cachedCsrfToken;
    }
  } else {
    cachedCsrfToken = null;
  }

  const res = await fetchWithTimeout(`${API_BASE_URL}/api/auth/csrf`, {
    method: "GET",
    credentials: "include",
  });
  syncCsrfFromResponse(res);

  const payload = (await res.json().catch(() => null)) as {
    success?: boolean;
    data?: { csrfToken?: string };
    error?: { message?: string; code?: string; details?: unknown };
  } | null;

  if (!res.ok || !payload?.success) {
    throw new ApiError(
      payload?.error?.message || `Failed to initialize security token (${res.status}).`,
      res.status,
      payload?.error?.code || "CSRF_INIT_FAILED",
      payload?.error?.details
    );
  }

  const token =
    payload.data?.csrfToken ||
    res.headers.get("X-CSRF-Token") ||
    readCookie("nexus_csrf") ||
    "";
  cachedCsrfToken = token || null;
  return token;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  hasRetriedCsrf = false
): Promise<T> {
  assertValidApiBaseUrl();

  const method = (options.method || "GET").toUpperCase();
  const isMutation = !["GET", "HEAD", "OPTIONS"].includes(method);
  const headers = new Headers(options.headers);
  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;

  if (options.body && !isFormData && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (isMutation) {
    const csrf = await ensureCsrfToken(hasRetriedCsrf);
    if (csrf) {
      headers.set("X-CSRF-Token", csrf);
    }
  }

  const response = await fetchWithTimeout(`${API_BASE_URL}${path}`, {
    ...options,
    method,
    headers,
    credentials: "include",
  });

  syncCsrfFromResponse(response);

  const payload = (await response.json().catch(() => null)) as {
    success?: boolean;
    data?: T;
    error?: { message?: string; code?: string; details?: unknown };
  } | null;

  if (!response.ok || !payload?.success) {
    const errorObj = payload?.error;
    if (
      isMutation &&
      !hasRetriedCsrf &&
      response.status === 403 &&
      errorObj?.code &&
      RETRYABLE_CSRF_CODES.has(errorObj.code)
    ) {
      return apiRequest<T>(path, options, true);
    }

    throw new ApiError(
      errorObj?.message || `Request failed with status ${response.status}`,
      response.status,
      errorObj?.code || "REQUEST_FAILED",
      errorObj?.details
    );
  }

  return payload.data as T;
}

export function getGoogleOAuthUrl(returnTo?: string): string {
  assertValidApiBaseUrl();

  const url = new URL(`${API_BASE_URL}/api/auth/google`);

  if (returnTo) {
    url.searchParams.set("returnTo", returnTo);
  }

  return url.toString();
}
