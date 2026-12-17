import assert from "node:assert/strict";
import {
  AuthMigrationValidationError,
  parseSupabaseAuthExport,
  planFirebaseAuthImport,
  SUPABASE_AUTH_EXPORT_FORMAT,
} from "../../lib/firebase/auth-migration";

let passed = 0;
const validId = "7ea40104-5614-4cdb-925e-b88dd1bc2e43";

function completeExport(users: unknown[]) {
  return {
    format: SUPABASE_AUTH_EXPORT_FORMAT,
    complete: true,
    totalCount: users.length,
    users,
  };
}

function run(name: string, fn: () => void): void {
  fn();
  passed++;
  console.log("PASS: " + name);
}

run("rejects exports without a complete count-checked manifest", () => {
  assert.throws(
    () => parseSupabaseAuthExport([{ id: validId, email: "student@example.com" }]),
    (error: unknown) => error instanceof AuthMigrationValidationError &&
      error.issues.some((issue) => issue.code === "complete_export_manifest_required")
  );
  assert.throws(
    () => parseSupabaseAuthExport({
      format: SUPABASE_AUTH_EXPORT_FORMAT,
      complete: true,
      totalCount: 2,
      users: [{ id: validId, email: "student@example.com" }],
    }),
    (error: unknown) => error instanceof AuthMigrationValidationError &&
      error.issues.some((issue) => issue.code === "export_count_mismatch")
  );
});

run("preserves the legacy UUID and imports no password", () => {
  const [user] = parseSupabaseAuthExport(completeExport([{
    id: validId,
    email: "student@example.com",
    email_confirmed_at: "2024-01-02T03:04:05.000Z",
    created_at: "2024-01-01T00:00:00.000Z",
    user_metadata: { full_name: "Student" },
    identities: [{ provider: "email" }],
  }]));
  assert.equal(user.uid, validId);
  assert.equal(user.email, "student@example.com");
  assert.equal(user.emailVerified, true);
  assert.equal(user.displayName, "Student");
  assert.equal(user.metadata?.creationTime, "2024-01-01T00:00:00.000Z");
  assert.equal("passwordHash" in user, false);
  assert.equal("passwordSalt" in user, false);
});

run("rejects duplicate IDs and case-insensitive duplicate emails", () => {
  const users = [
    { id: validId, email: "student@example.com" },
    { id: validId.toUpperCase(), email: "STUDENT@example.com" },
  ];
  assert.throws(
    () => parseSupabaseAuthExport(completeExport(users)),
    (error: unknown) => {
      assert.ok(error instanceof AuthMigrationValidationError);
      assert.ok(error.issues.some((issue) => issue.code === "duplicate_legacy_uuid"));
      assert.ok(error.issues.some((issue) => issue.code === "duplicate_email"));
      return true;
    }
  );
});

run("rejects non-email identity providers", () => {
  assert.throws(
    () => parseSupabaseAuthExport(completeExport([{
      id: validId,
      email: "student@example.com",
      identities: [{ provider: "google" }],
    }])),
    (error: unknown) => error instanceof AuthMigrationValidationError &&
      error.issues.some((issue) => issue.code === "unsupported_non_email_identity")
  );
});

run("rejects missing email and malformed legacy IDs", () => {
  assert.throws(
    () => parseSupabaseAuthExport(completeExport([{ id: "not-a-uuid", email: "" }])),
    (error: unknown) => error instanceof AuthMigrationValidationError &&
      error.issues.some((issue) => issue.code === "invalid_legacy_uuid") &&
      error.issues.some((issue) => issue.code === "missing_or_invalid_email")
  );
});

run("keeps current Firebase accounts unchanged and blocks identifier collisions", () => {
  const legacy = parseSupabaseAuthExport(completeExport([
    { id: validId, email: "same@example.com" },
    { id: "7ea40104-5614-4cdb-925e-b88dd1bc2e44", email: "collision@example.com" },
    { id: "7ea40104-5614-4cdb-925e-b88dd1bc2e45", email: "new@example.com" },
  ]));
  const plan = planFirebaseAuthImport(legacy, [
    { uid: validId, email: "SAME@example.com", providerIds: [] },
    { uid: "firebase-other-uid", email: "collision@example.com", providerIds: [] },
  ]);
  assert.equal(plan.alreadyPresent, 1);
  assert.equal(plan.toImport.length, 1);
  assert.equal(plan.toImport[0].email, "new@example.com");
  assert.deepEqual(plan.conflicts.map((issue) => issue.code), ["firebase_email_collision"]);
});

run("flags matching Firebase password accounts for the reset gate", () => {
  const legacy = parseSupabaseAuthExport(completeExport([
    { id: validId, email: "same@example.com" },
  ]));
  const plan = planFirebaseAuthImport(legacy, [
    { uid: validId, email: "same@example.com", providerIds: ["password"] },
  ]);
  assert.equal(plan.alreadyPresent, 1);
  assert.equal(plan.passwordResetRequired, 1);
  assert.deepEqual(plan.conflicts, []);
});

console.log("\n" + passed + " auth migration tests passed.");
