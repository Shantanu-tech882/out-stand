export interface LegacyFirebaseAuthUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  disabled: boolean;
  displayName?: string;
  metadata?: {
    creationTime?: string;
    lastSignInTime?: string;
  };
}

export interface AuthMigrationIssue {
  index: number;
  code: string;
}

export class AuthMigrationValidationError extends Error {
  readonly issues: AuthMigrationIssue[];

  constructor(issues: AuthMigrationIssue[]) {
    super("The Supabase Auth export contains invalid or unsupported account records.");
    this.name = "AuthMigrationValidationError";
    this.issues = issues;
  }
}

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const result = value.trim();
  return result.length > 0 ? result : undefined;
}

function dateString(value: unknown): string | undefined {
  if (typeof value !== "string" || value.trim().length === 0) return undefined;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
}

function pickDisplayName(metadata: unknown): string | undefined {
  if (!isRecord(metadata)) return undefined;
  for (const key of ["full_name", "name", "display_name"]) {
    const value = nonEmptyString(metadata[key]);
    if (value) return value;
  }
  return undefined;
}

function parseBannedUntil(value: unknown): { disabled: boolean; invalid: boolean } {
  if (value === null || value === undefined || value === "") {
    return { disabled: false, invalid: false };
  }
  if (typeof value !== "string") return { disabled: false, invalid: true };
  const time = Date.parse(value);
  if (Number.isNaN(time)) return { disabled: false, invalid: true };
  return { disabled: time > Date.now(), invalid: false };
}

export const SUPABASE_AUTH_EXPORT_FORMAT = "smartstudy-supabase-auth-export-v1";

function extractUsers(value: unknown): unknown[] {
  if (!isRecord(value) ||
      value.format !== SUPABASE_AUTH_EXPORT_FORMAT ||
      value.complete !== true ||
      !Array.isArray(value.users)) {
    throw new AuthMigrationValidationError([{ index: 0, code: "complete_export_manifest_required" }]);
  }
  if (!Number.isSafeInteger(value.totalCount) || value.totalCount !== value.users.length) {
    throw new AuthMigrationValidationError([{ index: 0, code: "export_count_mismatch" }]);
  }
  return value.users;
}

/**
 * Converts a Supabase Auth Admin user export to passwordless Firebase import records.
 * Existing Supabase UUIDs are kept as Firebase UIDs so relational userId values remain valid.
 */
export function parseSupabaseAuthExport(value: unknown): LegacyFirebaseAuthUser[] {
  const rawUsers = extractUsers(value);
  const issues: AuthMigrationIssue[] = [];
  const users: LegacyFirebaseAuthUser[] = [];
  const seenIds = new Set<string>();
  const seenEmails = new Set<string>();

  if (rawUsers.length === 0) {
    throw new AuthMigrationValidationError([{ index: 0, code: "empty_export" }]);
  }

  rawUsers.forEach((rawUser, index) => {
    if (!isRecord(rawUser)) {
      issues.push({ index, code: "user_record_not_object" });
      return;
    }

    const id = nonEmptyString(rawUser.id);
    const email = nonEmptyString(rawUser.email);
    const validId = Boolean(id && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id));
    const validEmail = Boolean(email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
    if (!validId) issues.push({ index, code: "invalid_legacy_uuid" });
    if (!validEmail) issues.push({ index, code: "missing_or_invalid_email" });

    if (Array.isArray(rawUser.identities)) {
      for (const identity of rawUser.identities) {
        if (!isRecord(identity) || typeof identity.provider !== "string") {
          issues.push({ index, code: "invalid_identity_record" });
          continue;
        }
        if (identity.provider.toLowerCase() !== "email") {
          issues.push({ index, code: "unsupported_non_email_identity" });
        }
      }
    } else if (rawUser.identities !== undefined && rawUser.identities !== null) {
      issues.push({ index, code: "invalid_identities_collection" });
    }

    const ban = parseBannedUntil(rawUser.banned_until);
    if (ban.invalid) issues.push({ index, code: "invalid_ban_expiry" });

    const normalizedId = id?.toLowerCase();
    const normalizedEmail = email?.toLowerCase();
    if (normalizedId && seenIds.has(normalizedId)) {
      issues.push({ index, code: "duplicate_legacy_uuid" });
    } else if (normalizedId) {
      seenIds.add(normalizedId);
    }
    if (normalizedEmail && seenEmails.has(normalizedEmail)) {
      issues.push({ index, code: "duplicate_email" });
    } else if (normalizedEmail) {
      seenEmails.add(normalizedEmail);
    }

    if (!validId || !validEmail || !id || !email) return;

    const confirmedAt = rawUser.email_confirmed_at ?? rawUser.confirmed_at;
    const confirmed = typeof confirmedAt === "string" && confirmedAt.trim().length > 0;
    const disabled = rawUser.disabled === true || rawUser.is_disabled === true || ban.disabled;
    const createdAt = dateString(rawUser.created_at);
    const lastSignInTime = dateString(rawUser.last_sign_in_at);
    const displayName = pickDisplayName(rawUser.user_metadata);

    users.push({
      uid: id,
      email,
      emailVerified: confirmed,
      disabled,
      ...(displayName ? { displayName } : {}),
      ...((createdAt || lastSignInTime) ? {
        metadata: {
          ...(createdAt ? { creationTime: createdAt } : {}),
          ...(lastSignInTime ? { lastSignInTime } : {}),
        },
      } : {}),
    });
  });

  if (issues.length > 0) throw new AuthMigrationValidationError(issues);
  return users;
}

export interface ExistingFirebaseAuthUser {
  uid: string;
  email?: string;
  providerIds: string[];
}

export interface AuthImportPlan {
  toImport: LegacyFirebaseAuthUser[];
  alreadyPresent: number;
  passwordResetRequired: number;
  conflicts: AuthMigrationIssue[];
}

/**
 * Preflights duplicate identifiers because Firebase's bulk import API does not check them.
 * Exact existing UID/email pairs are left untouched and reported separately.
 */
export function planFirebaseAuthImport(
  legacyUsers: LegacyFirebaseAuthUser[],
  existingUsers: ExistingFirebaseAuthUser[]
): AuthImportPlan {
  const byUid = new Map(existingUsers.map((user) => [user.uid, user]));
  const byEmail = new Map<string, ExistingFirebaseAuthUser>();
  for (const user of existingUsers) {
    if (user.email) byEmail.set(user.email.toLowerCase(), user);
  }

  const toImport: LegacyFirebaseAuthUser[] = [];
  const conflicts: AuthMigrationIssue[] = [];
  let alreadyPresent = 0;
  let passwordResetRequired = 0;

  legacyUsers.forEach((user, index) => {
    const uidMatch = byUid.get(user.uid);
    const emailMatch = byEmail.get(user.email.toLowerCase());

    if (uidMatch) {
      if (uidMatch.email?.toLowerCase() === user.email.toLowerCase()) {
        alreadyPresent++;
        if (uidMatch.providerIds.includes("password")) passwordResetRequired++;
      } else {
        conflicts.push({ index, code: "firebase_uid_collision" });
      }
      return;
    }

    if (emailMatch) {
      conflicts.push({ index, code: "firebase_email_collision" });
      return;
    }

    toImport.push(user);
  });

  return { toImport, alreadyPresent, passwordResetRequired, conflicts };
}

