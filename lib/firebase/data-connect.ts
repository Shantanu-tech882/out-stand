import {
  getDataConnect,
  type AuthClaims,
  type OperationOptions,
} from 'firebase-admin/data-connect';
import { connectorConfig } from '../../dataconnect-generated/admin';
import { getAdminApp } from './admin';
import { getFirebaseAuthenticatedUser } from './auth-helper';

export interface FirebaseDataConnectContext {
  dataConnect: ReturnType<typeof getDataConnect>;
  userOptions: OperationOptions;
  user: NonNullable<Awaited<ReturnType<typeof getFirebaseAuthenticatedUser>>['user']>;
}

/**
 * Verifies a Firebase ID token or session cookie before creating an impersonated
 * Data Connect context. Always pass `userOptions` to generated operations: an
 * Admin SDK call without impersonation bypasses Data Connect authorization rules.
 * Legacy Supabase sessions are intentionally not accepted here.
 */
export async function getFirebaseDataConnectContext(
  request?: Request
): Promise<FirebaseDataConnectContext | null> {
  const { user } = await getFirebaseAuthenticatedUser(request);
  if (!user) return null;

  const authClaims: AuthClaims = {
    sub: user.id,
    email_verified: user.emailVerified === true,
    ...(user.email ? { email: user.email } : {}),
  };

  return {
    dataConnect: getDataConnect(connectorConfig, getAdminApp()),
    userOptions: { impersonate: { authClaims } },
    user,
  };
}