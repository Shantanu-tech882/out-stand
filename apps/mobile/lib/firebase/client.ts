/**
 * apps/mobile/lib/firebase/client.ts
 *
 * Mobile Firebase Client Foundation for SmartStudy AI (React Native / Expo).
 * Provides client-side Firebase Authentication configured with hardware-backed
 * SecureStore persistence.
 *
 * NOTE FOR PHASE 1:
 * This module establishes the mobile Firebase foundation only.
 * Existing Supabase mobile authentication (apps/mobile/lib/supabase/client.ts and
 * apps/mobile/hooks/useAuth.tsx) remains active and unmodified during Phase 1.
 */

import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import * as FirebaseAuth from "firebase/auth";
import type { Auth, Persistence } from "firebase/auth";
import { SecureStorageAdapter } from "../storage/secure-storage";

// The Firebase JS SDK exports getReactNativePersistence in its React Native entry point ('react-native' package.json field)
// but the root TypeScript declarations default to the web build.
let getReactNativePersistence = (FirebaseAuth as unknown as {
  getReactNativePersistence?: (storage: typeof SecureStorageAdapter) => Persistence;
}).getReactNativePersistence;

if (!getReactNativePersistence) {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const rnAuth = require("@firebase/auth/dist/rn/index.js");
    if (typeof rnAuth.getReactNativePersistence === "function") {
      getReactNativePersistence = rnAuth.getReactNativePersistence;
    }
  } catch {
    // Fallback if not available in current environment
  }
}

export interface FirebaseMobileConfig {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
}

/**
 * Mobile client configuration sourced from EXPO_PUBLIC_ (or NEXT_PUBLIC_ fallback) variables.
 * Safe for inclusion in the mobile client bundle.
 */
export const firebaseMobileConfig: FirebaseMobileConfig = {
  get apiKey() {
    return process.env.EXPO_PUBLIC_FIREBASE_API_KEY || process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  },
  get authDomain() {
    return process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN;
  },
  get projectId() {
    return process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  },
  get storageBucket() {
    return process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;
  },
  get messagingSenderId() {
    return process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID;
  },
  get appId() {
    return process.env.EXPO_PUBLIC_FIREBASE_APP_ID || process.env.NEXT_PUBLIC_FIREBASE_APP_ID;
  },
};

/**
 * Checks whether mobile Firebase configuration is present.
 */
export function isFirebaseMobileConfigured(): boolean {
  return Boolean(
    firebaseMobileConfig.apiKey &&
    firebaseMobileConfig.authDomain &&
    firebaseMobileConfig.projectId &&
    firebaseMobileConfig.appId
  );
}

const MOBILE_APP_NAME = "[DEFAULT]";

/**
 * Returns the existing FirebaseApp or initializes a new one.
 */
export function getFirebaseMobileApp(): FirebaseApp {
  const existingApps = getApps();
  const existingApp = existingApps.find((a) => a.name === MOBILE_APP_NAME) || existingApps[0];
  if (existingApp) {
    return existingApp;
  }

  if (!isFirebaseMobileConfigured()) {
    throw new Error(
      "[Firebase Mobile] Missing required environment variables. Ensure EXPO_PUBLIC_FIREBASE_API_KEY, " +
      "EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN, EXPO_PUBLIC_FIREBASE_PROJECT_ID, and EXPO_PUBLIC_FIREBASE_APP_ID are set in apps/mobile/.env."
    );
  }

  return initializeApp({
    apiKey: firebaseMobileConfig.apiKey,
    authDomain: firebaseMobileConfig.authDomain,
    projectId: firebaseMobileConfig.projectId,
    storageBucket: firebaseMobileConfig.storageBucket,
    messagingSenderId: firebaseMobileConfig.messagingSenderId,
    appId: firebaseMobileConfig.appId,
  });
}

let mobileAuthInstance: Auth | null = null;

/**
 * Resets cached auth instance (strictly for testing).
 */
export function _resetMobileAuthForTesting(): void {
  mobileAuthInstance = null;
}

/**
 * Returns the mobile Firebase Auth instance configured with SecureStore persistence.
 */
export function getFirebaseMobileAuth(): Auth {
  if (mobileAuthInstance) {
    return mobileAuthInstance;
  }

  const app = getFirebaseMobileApp();

  try {
    // Attempt initialization with hardware-backed SecureStorageAdapter persistence
    const persistence = getReactNativePersistence
      ? getReactNativePersistence(SecureStorageAdapter)
      : undefined;

    mobileAuthInstance = FirebaseAuth.initializeAuth(app, {
      persistence,
    });
  } catch {
    // If initializeAuth fails (e.g. already initialized for this app), retrieve existing instance
    mobileAuthInstance = FirebaseAuth.getAuth(app);
  }

  return mobileAuthInstance;
}

/**
 * Retrieves the current Firebase ID token for Authorization: Bearer <token> headers.
 * Mirrored from the getAccessToken() pattern in mobile Supabase client.
 *
 * @param forceRefresh - Force token refresh if expired or near expiration
 */
export async function getFirebaseIdToken(forceRefresh = false): Promise<string | null> {
  try {
    if (!isFirebaseMobileConfigured()) {
      return null;
    }
    const auth = getFirebaseMobileAuth();

    // If currentUser is not yet populated, await authStateReady() with 3s timeout
    if (!auth.currentUser && typeof auth.authStateReady === "function") {
      await Promise.race([
        auth.authStateReady(),
        new Promise((resolve) => setTimeout(resolve, 3000)),
      ]);
    }

    const currentUser = auth.currentUser;
    if (!currentUser) {
      return null;
    }

    // Retrieve ID token with a 5s safety timeout
    const token = await Promise.race([
      currentUser.getIdToken(forceRefresh),
      new Promise<null>((_, reject) =>
        setTimeout(() => reject(new Error("ID token retrieval timed out")), 5000)
      ),
    ]);

    return token;
  } catch (error) {
    console.warn("[Firebase Mobile] Failed to retrieve ID token:", error);
    return null;
  }
}
