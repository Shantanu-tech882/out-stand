import { writeFile } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { loadEnvConfig } from "@next/env";
import { SUPABASE_AUTH_EXPORT_FORMAT } from "../lib/firebase/auth-migration";

const PAGE_SIZE = 1000;

function parseOutputPath(args: string[]): string {
  let outputPath: string | undefined;
  let confirmSourceFrozen = false;

  for (let index = 0; index < args.length; index++) {
    if (args[index] === "--output") {
      outputPath = args[++index];
    } else if (args[index] === "--confirm-supabase-auth-frozen") {
      confirmSourceFrozen = true;
    } else if (args[index] === "--help" || args[index] === "-h") {
      console.log("Usage: npx tsx scripts/export-supabase-auth-users.ts --output <absolute-path-outside-repository> --confirm-supabase-auth-frozen");
      process.exit(0);
    } else {
      throw new Error("Unknown command-line option.");
    }
  }

  if (!confirmSourceFrozen) {
    throw new Error("Confirm Supabase Auth signups and account changes are paused for this paginated export.");
  }
  if (!outputPath || !isAbsolute(outputPath)) {
    throw new Error("Provide --output with an absolute path outside the repository.");
  }

  const resolved = resolve(outputPath);
  const relativePath = relative(process.cwd(), resolved);
  const isInsideRepository =
    relativePath === "" ||
    (relativePath !== ".." &&
      !relativePath.startsWith(".." + sep) &&
      !isAbsolute(relativePath));
  if (isInsideRepository) {
    throw new Error("The Auth export must be written outside the repository.");
  }

  return resolved;
}

async function main(): Promise<void> {
  const outputPath = parseOutputPath(process.argv.slice(2));
  loadEnvConfig(process.cwd());

  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("The Supabase URL and server-only SUPABASE_SERVICE_ROLE_KEY must be configured.");
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });

  const users: unknown[] = [];
  let expectedTotal: number | undefined;
  let lastPage = 1;

  for (let page = 1; page <= lastPage; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({
      page,
      perPage: PAGE_SIZE,
    });
    if (error) throw new Error("Supabase Auth user listing failed; no export file was written.");

    if (!Number.isSafeInteger(data.total) || !Number.isSafeInteger(data.lastPage)) {
      throw new Error("Supabase did not return a verifiable user count; no export file was written.");
    }
    if (expectedTotal !== undefined && data.total !== expectedTotal) {
      throw new Error("Supabase user count changed during export; no export file was written.");
    }

    expectedTotal = data.total;
    lastPage = data.lastPage;
    users.push(...data.users);
  }

  if (expectedTotal === undefined || users.length !== expectedTotal) {
    throw new Error("The paginated Auth export count did not match Supabase; no export file was written.");
  }

  const exportData = {
    format: SUPABASE_AUTH_EXPORT_FORMAT,
    complete: true,
    totalCount: expectedTotal,
    generatedAt: new Date().toISOString(),
    users,
  };

  try {
    await writeFile(outputPath, JSON.stringify(exportData, null, 2), {
      encoding: "utf8",
      flag: "wx",
      mode: 0o600,
    });
  } catch {
    throw new Error("Could not create the export file; the destination may exist or be inaccessible.");
  }

  console.log("Exported Supabase Auth account records: " + expectedTotal);
  console.log("Export written to the requested file outside the repository.");
  console.log("The export contains personal account data; protect it and do not commit it.");
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Unexpected Supabase Auth export error.";
  console.error(message);
  process.exitCode = 1;
});
