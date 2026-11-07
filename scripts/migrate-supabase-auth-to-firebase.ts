import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { loadEnvConfig } from "@next/env";
import type { UserImportRecord } from "firebase-admin/auth";
import {
  AuthMigrationValidationError,
  parseSupabaseAuthExport,
  planFirebaseAuthImport,
  type LegacyFirebaseAuthUser,
} from "../lib/firebase/auth-migration";
import { getAdminAuth, getFirebaseAdminConfig } from "../lib/firebase/admin";

interface CliOptions {
  inputPath?: string;
  apply: boolean;
  projectId?: string;
  confirmNoConcurrentUsers: boolean;
  confirmExistingPasswordResets: boolean;
  help: boolean;
}

function parseArgs(args: string[]): CliOptions {
  const options: CliOptions = {
    apply: false,
    confirmNoConcurrentUsers: false,
    confirmExistingPasswordResets: false,
    help: false,
  };
  for (let index = 0; index < args.length; index++) {
    const arg = args[index];
    if (arg === "--input") {
      options.inputPath = args[++index];
    } else if (arg === "--apply") {
      options.apply = true;
    } else if (arg === "--project-id") {
      options.projectId = args[++index];
    } else if (arg === "--confirm-no-concurrent-users") {
      options.confirmNoConcurrentUsers = true;
    } else if (arg === "--confirm-existing-password-resets") {
      options.confirmExistingPasswordResets = true;
    } else if (arg === "--help" || arg === "-h") {
      options.help = true;
    } else {
      throw new Error("Unknown command-line option.");
    }
  }
  return options;
}

function printUsage(): void {
  console.log(
    "Usage: npx tsx scripts/migrate-supabase-auth-to-firebase.ts --input <supabase-auth-export.json> [--apply --project-id <FIREBASE_PROJECT_ID> --confirm-no-concurrent-users --confirm-existing-password-resets]\n" +
    "Default mode validates locally and does not contact Firebase. New passwordless accounts preserve legacy UUIDs; matching target accounts with passwords require reset confirmation before import."
  );
}

async function readExport(inputPath: string): Promise<unknown> {
  let content: string;
  try {
    content = await readFile(resolve(inputPath), "utf8");
  } catch {
    throw new Error("Could not read the specified Auth export file.");
  }

  try {
    return JSON.parse(content) as unknown;
  } catch {
    throw new Error("The Auth export file is not valid JSON.");
  }
}

async function listAllFirebaseUsers(auth: ReturnType<typeof getAdminAuth>) {
  const users: Array<{ uid: string; email?: string; providerIds: string[] }> = [];
  let pageToken: string | undefined;

  do {
    const page = await auth.listUsers(1000, pageToken);
    users.push(...page.users.map((user) => ({
      uid: user.uid,
      email: user.email,
      providerIds: user.providerData.map((provider) => provider.providerId),
    })));
    pageToken = page.pageToken;
  } while (pageToken);

  return users;
}

async function main(): Promise<void> {
  let options: CliOptions;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch {
    printUsage();
    throw new Error("Invalid command-line arguments.");
  }

  if (options.help) {
    printUsage();
    return;
  }
  if (!options.inputPath) {
    printUsage();
    throw new Error("An input export file is required.");
  }
  if (options.apply && !options.confirmNoConcurrentUsers) {
    throw new Error("Applying requires --confirm-no-concurrent-users after signup/imports have been paused.");
  }
  if (options.apply && !options.projectId) {
    throw new Error("Applying requires an explicit --project-id.");
  }
  if (!options.apply && (
    options.projectId ||
    options.confirmNoConcurrentUsers ||
    options.confirmExistingPasswordResets
  )) {
    throw new Error("Target confirmation flags are only accepted together with --apply.");
  }

  const exportData = await readExport(options.inputPath);
  let legacyUsers: LegacyFirebaseAuthUser[];
  try {
    legacyUsers = parseSupabaseAuthExport(exportData);
  } catch (error) {
    if (error instanceof AuthMigrationValidationError) {
      console.error("Export validation failed with " + error.issues.length + " issue(s):");
      for (const issue of error.issues) {
        console.error("  row " + (issue.index + 1) + ": " + issue.code);
      }
    }
    throw error;
  }

  console.log("Validated account records: " + legacyUsers.length);

  if (!options.apply) {
    console.log("Dry run only. Firebase was not contacted and no accounts were changed.");
    console.log("New Firebase accounts have no imported password; users must set one through the app password-reset flow.");
    return;
  }

  loadEnvConfig(process.cwd());
  const config = getFirebaseAdminConfig();
  if (!config.projectId || config.projectId !== options.projectId) {
    throw new Error("The requested target does not match FIREBASE_PROJECT_ID; no accounts were changed.");
  }

  const auth = getAdminAuth();
  const existingUsers = await listAllFirebaseUsers(auth);
  const plan = planFirebaseAuthImport(legacyUsers, existingUsers);
  if (plan.conflicts.length > 0) {
    console.error("Firebase preflight found " + plan.conflicts.length + " conflicting account record(s); no accounts were changed.");
    for (const issue of plan.conflicts) {
      console.error("  row " + (issue.index + 1) + ": " + issue.code);
    }
    throw new Error("Resolve Firebase identifier collisions before applying this import.");
  }

  console.log("Already present with matching UID and email: " + plan.alreadyPresent);
  console.log("Existing matching Firebase accounts requiring password reset: " + plan.passwordResetRequired);
  console.log("New passwordless accounts to import: " + plan.toImport.length);
  if (plan.alreadyPresent > 0) {
    console.log("Matching existing Firebase accounts are left unchanged.");
  }
  if (plan.passwordResetRequired > 0 && !options.confirmExistingPasswordResets) {
    throw new Error(
      "Existing Firebase password accounts require a coordinated reset before import. " +
      "After completing that reset process, rerun with --confirm-existing-password-resets."
    );
  }

  let successCount = 0;
  let failureCount = 0;
  for (let offset = 0; offset < plan.toImport.length; offset += 1000) {
    const batch = plan.toImport.slice(offset, offset + 1000);
    const records: UserImportRecord[] = batch.map((user) => ({
      uid: user.uid,
      email: user.email,
      emailVerified: user.emailVerified,
      disabled: user.disabled,
      ...(user.displayName ? { displayName: user.displayName } : {}),
      ...(user.metadata ? { metadata: user.metadata } : {}),
    }));

    let result;
    try {
      result = await auth.importUsers(records);
    } catch {
      throw new Error("Firebase Auth import outcome is uncertain; perform a fresh preflight before retrying.");
    }
    successCount += result.successCount;
    failureCount += result.failureCount;
    for (const error of result.errors) {
      const errorIndex = offset + error.index;
      const code = error.error.code ?? "firebase_import_error";
      console.error("  import record " + (errorIndex + 1) + ": " + code);
    }
  }

  console.log("Imported accounts: " + successCount);
  console.log("Failed account records: " + failureCount);
  if (failureCount > 0) throw new Error("Some records failed. Re-run preflight after reviewing the index-only errors.");
}

main().catch((error: unknown) => {
  if (error instanceof AuthMigrationValidationError) {
    process.exitCode = 1;
    return;
  }
  const message = error instanceof Error ? error.message : "Unexpected migration error.";
  console.error(message);
  process.exitCode = 1;
});



