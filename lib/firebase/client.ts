/**
 * lib/firebase/client.ts
 *
 * Firebase Web Client SDK initialization for SmartStudy AI.
 * Exposes client-side Firebase Authentication instance.
 *
 * SECURITY:
 * Only public client configuration keys (NEXT_PUBLIC_FIREBASE_*) are referenced here.
 * Never import or reference server credentials (service account, private key) in this module.
 */

import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";

export interface FirebaseClientConfig {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
}

/**
 * Public client configuration sourced strictly from safe NEXT_PUBLIC_ variables.
 */
export const firebaseClientConfig: FirebaseClientConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

/**
 * Checks whether client Firebase configuration environment variables are present.
 */
export function isFirebaseClientConfigured(): boolean {
  return Boolean(
    firebaseClientConfig.apiKey &&
    firebaseClientConfig.authDomain &&
    firebaseClientConfig.projectId &&
    firebaseClientConfig.appId
  );
}

/**
 * Returns existing FirebaseApp instance or initializes a new one.
 * Avoids duplicate app initialization during Next.js client-side re-renders.
 */
export function getFirebaseClientApp(): FirebaseApp {
  if (getApps().length > 0) {
    return getApp();
  }

  if (!isFirebaseClientConfigured()) {
    throw new Error(
      "[Firebase Client] Missing required environment variables. Ensure NEXT_PUBLIC_FIREBASE_API_KEY, " +
      "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN, NEXT_PUBLIC_FIREBASE_PROJECT_ID, and NEXT_PUBLIC_FIREBASE_APP_ID are set."
    );
  }

  return initializeApp({
    apiKey: firebaseClientConfig.apiKey,
    authDomain: firebaseClientConfig.authDomain,
    projectId: firebaseClientConfig.projectId,
    storageBucket: firebaseClientConfig.storageBucket,
    messagingSenderId: firebaseClientConfig.messagingSenderId,
    appId: firebaseClientConfig.appId,
  });
}

/**
 * Returns the Firebase Auth client instance.
 */
export function getFirebaseAuth(): Auth {
  const app = getFirebaseClientApp();
  return getAuth(app);
}
