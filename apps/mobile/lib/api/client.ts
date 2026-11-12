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

import Constants from "expo-constants";
import { Platform } from "react-native";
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
  timeoutMs?: number;
  _isRetry?: boolean;
}

/**
 * Safely extracts the Metro server host IP from Expo Constants.
 * In development, Constants.expoConfig?.hostUri is set to e.g. "192.168.x.x:8081".
 */
export function getMetroHost(): string | null {
  try {
    const hostUri =
      Constants.expoConfig?.hostUri ||
      (Constants as unknown as { manifest2?: { extra?: { expoGo?: { debuggerHost?: string } } } })
        ?.manifest2?.extra?.expoGo?.debuggerHost ||
      (Constants as unknown as { manifest?: { debuggerHost?: string } })?.manifest?.debuggerHost;

    if (hostUri && typeof hostUri === "string") {
      const host = hostUri.split(":")[0];
      if (host && host !== "localhost" && host !== "127.0.0.1") {
        return host;
      }
    }
  } catch {
    // Non-fatal fallback for non-Expo/test environments
  }
  return null;
}

/**
 * Resolves the backend API base URL from EXPO_PUBLIC_API_URL or dynamic Metro host.
 *
 * Priority:
 * 1. EXPO_PUBLIC_API_URL (if set and valid; on physical Android, 'localhost' is rewritten to Metro host)
 * 2. Metro host IP on LAN (e.g. http://192.168.29.217:3000) for real Android devices
 * 3. 10.0.2.2:3000 for Android emulator
 * 4. http://localhost:3000 fallback for web/iOS simulator
 */
export function getApiBaseUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL;
  const metroHost = getMetroHost();

  if (envUrl) {
    const trimmed = envUrl.replace(/\/+$/, "");
    // On physical Android devices, 'localhost' or '127.0.0.1' points to the phone itself.
    // Automatically rewrite to the active Metro host IP if available.
    if (Platform.OS === "android" && (trimmed.includes("localhost") || trimmed.includes("127.0.0.1"))) {
      if (metroHost) {
        return trimmed.replace(/localhost|127\.0\.0\.1/, metroHost);
      }
      return trimmed.replace(/localhost|127\.0\.0\.1/, "10.0.2.2");
    }
    return trimmed;
  }

  // Fallback for development if EXPO_PUBLIC_API_URL is omitted:
  // 1. Dynamic Metro host IP
  if (metroHost) {
    return `http://${metroHost}:3000`;
  }

  // 2. Android emulator loopback alias
  if (Platform.OS === "android") {
    return "http://10.0.2.2:3000";
  }

  // 3. Web or iOS simulator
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

    // Setup timeout controller (default 10s)
    const timeoutMs = options.timeoutMs ?? 10000;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    let response: Response;
    try {
      response = await fetch(url, {
        ...fetchOptions,
        signal: controller.signal,
        headers,
        body: serializedBody,
      });
    } catch (err: unknown) {
      if (controller.signal.aborted) {
        throw new NetworkError(
          `Request timed out after ${timeoutMs / 1000}s. Could not reach server at ${this.baseUrl}. Ensure Next.js is running ('npm run dev') on the same Wi-Fi network.`
        );
      }
      throw new NetworkError(
        err instanceof Error ? err.message : "Network request failed"
      );
    } finally {
      clearTimeout(timeoutId);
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
