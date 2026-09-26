/**
 * lib/api/client.ts
 *
 * Centralized, lightweight HTTP client for the SmartStudy Mobile App.
 *
 * Features:
 * - Automatically injects Supabase Bearer JWT via Authorization header
 * - Configurable base URL via EXPO_PUBLIC_API_URL
 * - Handles JSON serialization/deserialization
 * - Maps HTTP status codes to typed errors (UnauthorizedError, etc.)
 * - Zero logging of sensitive authentication tokens
 */

import { getFirebaseIdToken } from "../firebase/client";
import { getAccessToken as getSupabaseAccessToken } from "../supabase/client";
import {
  ApiError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ServerError,
  NetworkError,
} from "./errors";

export interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  params?: Record<string, string | number | boolean | undefined>;
  requiresAuth?: boolean;
  _isRetry?: boolean;
}

/**
 * Resolves the backend API base URL from EXPO_PUBLIC_API_URL.
 */
export function getApiBaseUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL;
  if (envUrl) {
    return envUrl.replace(/\/+$/, "");
  }

  // Fallback for development if not explicitly configured
  // Note: On physical Android devices, "localhost" refers to the phone itself.
  // Developers must configure EXPO_PUBLIC_API_URL to their host LAN IP (e.g. http://192.168.x.x:3000)
  return "http://localhost:3000";
}

class ApiClient {
  private get baseUrl(): string {
    return getApiBaseUrl();
  }

  /**
   * Core request dispatcher.
   */
  async request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
    const {
      body,
      params,
      requiresAuth = true,
      headers: customHeaders,
      ...fetchOptions
    } = options;

    // Construct URL with query parameters
    let url = `${this.baseUrl}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`;
    if (params) {
      const searchParams = new URLSearchParams();
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined) {
          searchParams.append(key, String(value));
        }
      });
      const queryString = searchParams.toString();
      if (queryString) {
        url += (url.includes("?") ? "&" : "?") + queryString;
      }
    }

    // Build headers
    const headers: Record<string, string> = {
      Accept: "application/json",
      ...(customHeaders as Record<string, string>),
    };

    if (body !== undefined && !(body instanceof FormData)) {
      headers["Content-Type"] = "application/json";
    }

    // Attach Bearer JWT if required
    if (requiresAuth) {
      // 1. Prioritize Firebase ID token (Phase 4 Mobile Auth)
      let token = await getFirebaseIdToken();

      // 2. Fall back to Supabase access token for backward compatibility
      if (!token) {
        token = await getSupabaseAccessToken();
      }

      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }
    }

    // Serialize body
    let serializedBody: BodyInit | undefined;
    if (body !== undefined) {
      serializedBody =
        typeof body === "string" || body instanceof FormData
          ? (body as BodyInit)
          : JSON.stringify(body);
    }

    let response: Response;
    try {
      response = await fetch(url, {
        ...fetchOptions,
        headers,
        body: serializedBody,
      });
    } catch (err: unknown) {
      throw new NetworkError(
        err instanceof Error ? err.message : "Network request failed"
      );
    }

    // Parse JSON or text
    let responseData: unknown = null;
    const contentType = response.headers.get("content-type");
    if (contentType && contentType.includes("application/json")) {
      try {
        responseData = await response.json();
      } catch {
        responseData = null;
      }
    } else {
      try {
        responseData = await response.text();
      } catch {
        responseData = null;
      }
    }

    // Handle HTTP status errors
    if (!response.ok) {
      // If unauthorized and requiresAuth, attempt one token refresh and retry
      if (response.status === 401 && requiresAuth && !options._isRetry) {
        const refreshedToken = await getFirebaseIdToken(true);
        if (refreshedToken) {
          return this.request<T>(endpoint, {
            ...options,
            _isRetry: true,
          });
        }
      }

      const errorMessage =
        responseData && typeof responseData === "object" && "error" in responseData
          ? String((responseData as { error: unknown }).error)
          : `HTTP error ${response.status}: ${response.statusText}`;

      switch (response.status) {
        case 401:
          throw new UnauthorizedError(errorMessage, responseData);
        case 403:
          throw new ForbiddenError(errorMessage, responseData);
        case 404:
          throw new NotFoundError(errorMessage, responseData);
        case 500:
        case 502:
        case 503:
          throw new ServerError(errorMessage, responseData);
        default:
          throw new ApiError(errorMessage, response.status, responseData);
      }
    }

    return responseData as T;
  }

  get<T>(endpoint: string, options?: Omit<RequestOptions, "body" | "method">): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: "GET" });
  }

  post<T>(endpoint: string, body?: unknown, options?: Omit<RequestOptions, "body" | "method">): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: "POST", body });
  }

  patch<T>(endpoint: string, body?: unknown, options?: Omit<RequestOptions, "body" | "method">): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: "PATCH", body });
  }

  delete<T>(endpoint: string, options?: Omit<RequestOptions, "body" | "method">): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: "DELETE" });
  }
}

export const apiClient = new ApiClient();
