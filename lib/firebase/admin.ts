/**
 * lib/firebase/admin.ts
 *
 * Firebase Admin SDK initialization for SmartStudy AI (Server-Only).
 * Provides centralized administrative authentication helpers for:
 * - Firebase ID Token verification (from mobile Authorization: Bearer <token>)
 * - Firebase Session Cookie verification (from web cookie session)
 * - Session Cookie creation (for future web login / session endpoints)
 * - User lookup and administrative operations
 *
 * SECURITY RULES:
 * 1. This file is STRICTLY SERVER-ONLY. Client execution is blocked immediately.
 * 2. Credentials are read solely from server-side environment variables:
 *    - FIREBASE_PROJECT_ID
 *    - FIREBASE_CLIENT_EMAIL
 *    - FIREBASE_PRIVATE_KEY
 * 3. Never expose, log, or commit private keys or service account credentials.
 * 4. Never prefix these server environment variables with NEXT_PUBLIC_ or EXPO_PUBLIC_.
 */

import { initializeApp, getApps, getApp, cert, type App } from "firebase-admin/app";
import { getAuth, type Auth, type DecodedIdToken, type UserRecord } from "firebase-admin/auth";

// Strict runtime server guard
if (typeof window !== "undefined") {
  throw new Error("[Firebase Admin] Firebase Admin SDK cannot be executed in the browser client.");
}

export interface FirebaseAdminConfig {
  projectId?: string;
  clientEmail?: string;
  privateKey?: string;
}

/**
 * Returns the server configuration parsed from environment variables.
 * Private key newlines (escaped \n) are properly converted to real newlines.
 * Secrets are not logged or exposed outside server logic.
 */
export function getFirebaseAdminConfig(): FirebaseAdminConfig {
  const privateKeyRaw = process.env.FIREBASE_PRIVATE_KEY;
  const privateKey = privateKeyRaw ? privateKeyRaw.replace(/\\n/g, "\n") : undefined;

  return {
    projectId: process.env.FIREBASE_PROJECT_ID,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    privateKey,
  };
}

let customTokenVerifier: ((token: string, checkRevoked?: boolean) => Promise<DecodedIdToken>) | null = null;
let customCookieVerifier: ((cookie: string, checkRevoked?: boolean) => Promise<DecodedIdToken>) | null = null;
let customRefreshTokenRevoker: ((uid: string) => Promise<void>) | null = null;

export function __setTestTokenVerifier(fn: typeof customTokenVerifier) {
  customTokenVerifier = fn;
}

export function __setTestCookieVerifier(fn: typeof customCookieVerifier) {
  customCookieVerifier = fn;
}

export function __setTestRefreshTokenRevoker(fn: typeof customRefreshTokenRevoker) {
  customRefreshTokenRevoker = fn;
}

/**
 * Returns true if all required Firebase Admin environment credentials are set.
 */
export function isFirebaseAdminConfigured(): boolean {
  if (customTokenVerifier || customCookieVerifier) return true;
  const config = getFirebaseAdminConfig();
  return Boolean(config.projectId && config.clientEmail && config.privateKey);
}

/**
 * Singleton Firebase Admin App instance accessor.
 * Prevents multiple app initialization during Next.js hot-reload development.
 */
export function getAdminApp(): App {
  if (typeof window !== "undefined") {
    throw new Error("[Firebase Admin] Firebase Admin SDK cannot be executed in the browser client.");
  }

  const existingApps = getApps();
  if (existingApps.length > 0) {
    return existingApps[0];
  }

  const config = getFirebaseAdminConfig();
  if (!config.projectId || !config.clientEmail || !config.privateKey) {
    throw new Error(
      "[Firebase Admin] Missing required server configuration. Ensure FIREBASE_PROJECT_ID, " +
      "FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY environment variables are set."
    );
  }

  return initializeApp({
    credential: cert({
      projectId: config.projectId,
      clientEmail: config.clientEmail,
      privateKey: config.privateKey,
    }),
    projectId: config.projectId,
  });
}

/**
 * Returns the Firebase Admin Auth service instance.
 */
export function getAdminAuth(): Auth {
  return getAuth(getAdminApp());
}

/**
 * Verifies a Firebase ID token (JWT) sent by client (e.g. Authorization: Bearer <token>).
 *
 * @param idToken - The Firebase ID token to verify
 * @param checkRevoked - Optional flag to check if the token was revoked (requires network call)
 * @returns DecodedIdToken containing uid, email, etc.
 */
export async function verifyIdToken(
  idToken: string,
  checkRevoked = false
): Promise<DecodedIdToken> {
  if (customTokenVerifier) {
    return customTokenVerifier(idToken, checkRevoked);
  }
  const auth = getAdminAuth();
  return auth.verifyIdToken(idToken, checkRevoked);
}

/**
 * Verifies a Firebase Session Cookie (from secure HTTP-only cookies).
 *
 * @param sessionCookie - The Firebase session cookie string
 * @param checkRevoked - Optional flag to check if the session was revoked
 * @returns DecodedIdToken containing uid, email, etc.
 */
export async function verifySessionCookie(
  sessionCookie: string,
  checkRevoked = false
): Promise<DecodedIdToken> {
  if (customCookieVerifier) {
    return customCookieVerifier(sessionCookie, checkRevoked);
  }
  const auth = getAdminAuth();
  return auth.verifySessionCookie(sessionCookie, checkRevoked);
}

/**
 * Creates a Firebase session cookie from an ID token.
 * Max duration supported by Firebase is 14 days (1209600000 ms).
 * Default here: 5 days (432000000 ms).
 *
 * @param idToken - Valid Firebase ID token from client auth
 * @param expiresInMs - Expiration duration in milliseconds (default 5 days)
 * @returns Firebase session cookie string
 */
export async function createSessionCookie(
  idToken: string,
  expiresInMs = 5 * 24 * 60 * 60 * 1000
): Promise<string> {
  const auth = getAdminAuth();
  return auth.createSessionCookie(idToken, { expiresIn: expiresInMs });
}

/**
 * Fetches user profile from Firebase Auth by UID.
 */
export async function getFirebaseUser(uid: string): Promise<UserRecord> {
  const auth = getAdminAuth();
  return auth.getUser(uid);
}

/**
 * Fetches user profile from Firebase Auth by email.
 */
export async function getFirebaseUserByEmail(email: string): Promise<UserRecord> {
  const auth = getAdminAuth();
  return auth.getUserByEmail(email);
}

/**
 * Revokes all Firebase refresh tokens for a user on logout so stolen session cookies
 * fail subsequent checkRevoked=true verification immediately.
 */
export async function revokeRefreshTokens(uid: string): Promise<void> {
  if (customRefreshTokenRevoker) {
    return customRefreshTokenRevoker(uid);
  }
  const auth = getAdminAuth();
  await auth.revokeRefreshTokens(uid);
}
