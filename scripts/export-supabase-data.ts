import { writeFile, realpath } from "node:fs/promises";
import { basename, dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { loadEnvConfig } from "@next/env";
import { Prisma } from "@prisma/client";
import {
  SOURCE_DATA_EXPORT_FORMAT,
  SOURCE_MODEL_NAMES,
  type SourceModelName,
  type SourceRow,
  type SourceRows,
} from "../lib/firebase/data-migration";

interface ExportOptions {
  outputPath?: string;
  confirmSourceReadOnly: boolean;
  help: boolean;
}

export class SafeExportError extends Error {}

function parseArgs(args: string[]): ExportOptions {
  const options: ExportOptions = { confirmSourceReadOnly: false, help: false };
  for (let index = 0; index < args.length; index++) {
    if (args[index] === "--output") {
      options.outputPath = args[++index];
    } else if (args[index] === "--confirm-source-read-only") {
      options.confirmSourceReadOnly = true;
    } else if (args[index] === "--help" || args[index] === "-h") {
      options.help = true;
    } else {
      throw new SafeExportError("Unknown option. Use --help for usage.");
    }
  }
  return options;
}

function printUsage(): void {
  console.log(
    "Usage: npx tsx scripts/export-supabase-data.ts --output <absolute-path-outside-repository> --confirm-source-read-only\n" +
    "Requires SUPABASE_DATABASE_URL. Reads every Prisma model in one repeatable-read, read-only transaction. The export contains user data and must be protected; no rows or connection values are printed."
  );
}

export function isInsideDirectory(directory: string, candidate: string): boolean {
  const resolvedDir = resolve(directory);
  const resolvedCandidate = resolve(candidate);
  const pathFromDirectory = relative(resolvedDir, resolvedCandidate);

  if (pathFromDirectory === "") {
    return true;
  }

  if (
    pathFromDirectory === ".." ||
    pathFromDirectory.startsWith(".." + sep) ||
    pathFromDirectory.startsWith("../") ||
    isAbsolute(pathFromDirectory)
  ) {
    return false;
  }

  return true;
}

export async function resolveSafeOutputPath(
  outputPath: string,
  customRepoRoot?: string
): Promise<string> {
  if (!outputPath || typeof outputPath !== "string" || !isAbsolute(outputPath)) {
    throw new SafeExportError("Provide --output as an absolute path outside the repository.");
  }
  const repositoryRoot = customRepoRoot ? await realpath(customRepoRoot) : await realpath(process.cwd());
  let parentDirectory: string;
  try {
    parentDirectory = await realpath(dirname(resolve(outputPath)));
  } catch {
    throw new SafeExportError("The export destination directory must already exist.");
  }
  const safePath = resolve(parentDirectory, basename(outputPath));
  if (isInsideDirectory(repositoryRoot, safePath)) {
    throw new SafeExportError("The data export must be written outside the repository.");
  }
  return safePath;
}

function quoteIdentifier(identifier: string): string {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(identifier)) {
    throw new SafeExportError("A source model or column name is not a safe SQL identifier.");
  }
  return '"' + identifier + '"';
}

function buildSelect(modelName: SourceModelName): string {
  const model = Prisma.dmmf.datamodel.models.find((candidate) => candidate.name === modelName);
  if (!model) throw new SafeExportError("The Prisma model contract does not match the source export list.");

  const idField = model.fields.find((field) => field.name === "id" && (field.kind === "scalar" || field.kind === "enum"));
  if (!idField) throw new SafeExportError("A source model has no primary record ID field.");

  const alias = quoteIdentifier("source_row");
  const columns = model.fields
    .filter((field) => field.kind === "scalar" || field.kind === "enum")
    .map((field) => {
      const column = alias + "." + quoteIdentifier(field.dbName ?? field.name);
      const expression = field.type === "DateTime" ? "(" + column + ")::text" : column;
      return expression + " AS " + quoteIdentifier(field.name);
    });
  const table = quoteIdentifier(model.dbName ?? model.name);
  const idColumn = alias + "." + quoteIdentifier(idField.dbName ?? idField.name);
  return "SELECT " + columns.join(", ") +
    " FROM " + table + " AS " + alias +
    " ORDER BY " + idColumn + " ASC";
}

function createCompleteExport(tables: SourceRows) {
  const tableCounts = Object.fromEntries(
    SOURCE_MODEL_NAMES.map((model) => [model, tables[model].length])
  ) as Record<SourceModelName, number>;
  const totalCount = SOURCE_MODEL_NAMES.reduce((total, model) => total + tableCounts[model], 0);
  return {
    format: SOURCE_DATA_EXPORT_FORMAT,
    complete: true as const,
    totalCount,
    tableCounts,
    tables,
  };
}

async function main(): Promise<void> {
  let options: ExportOptions;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error) {
    printUsage();
    throw error;
  }

  if (options.help) {
    printUsage();
    return;
  }
  if (!options.outputPath) {
    printUsage();
    throw new SafeExportError("An output file is required.");
  }
  if (!options.confirmSourceReadOnly) {
    throw new SafeExportError("Confirm the source transaction must remain read-only.");
  }

  const outputPath = await resolveSafeOutputPath(options.outputPath);
  loadEnvConfig(process.cwd());
  const sourceUrl = process.env.SUPABASE_DATABASE_URL;
  if (!sourceUrl) {
    throw new SafeExportError("Set SUPABASE_DATABASE_URL locally; the exporter will not fall back to target database URLs.");
  }

  process.env.DATABASE_URL = sourceUrl;
  process.env.DIRECT_URL = sourceUrl;
  const { prisma } = await import("../lib/db/prisma");
  try {
    const snapshot = await prisma.$transaction(
      async (tx) => {
        await tx.$executeRawUnsafe("SET TRANSACTION READ ONLY");
        const tables = Object.fromEntries(
          SOURCE_MODEL_NAMES.map((model) => [model, []])
        ) as unknown as SourceRows;

        for (const model of SOURCE_MODEL_NAMES) {
          const rows = await tx.$queryRawUnsafe<SourceRow[]>(buildSelect(model));
          if (rows.some((row) => typeof row.id !== "string" || row.id.length === 0)) {
            throw new SafeExportError("A source table returned a record without an ID; no complete export will be written.");
          }
          tables[model] = rows;
        }

        return createCompleteExport(tables);
      },
      { isolationLevel: "RepeatableRead", maxWait: 10000, timeout: 120000 }
    );

    const contents = JSON.stringify(
      snapshot,
      (_key, value: unknown) => typeof value === "bigint" ? value.toString() : value,
      2
    );
    await writeFile(outputPath, contents, { encoding: "utf8", flag: "wx", mode: 0o600 });

    console.log("Read-only source export completed.");
    console.log("Table row counts: " + JSON.stringify(snapshot.tableCounts));
    console.log("Total source rows: " + snapshot.totalCount);
    console.log("The complete export was created outside the repository; protect it as user data.");
  } finally {
    await prisma.$disconnect();
  }
}

const isDirectExecution = Boolean(
  process.argv[1] &&
  (resolve(process.argv[1]) === resolve(process.cwd(), "scripts/export-supabase-data.ts") ||
   resolve(process.argv[1]) === resolve(process.cwd(), "scripts/export-supabase-data") ||
   /[\\/]export-supabase-data(\.ts)?$/.test(process.argv[1]))
);

if (isDirectExecution) {
  main().catch((error: unknown) => {
    if (error instanceof SafeExportError) {
      console.error(error.message);
    } else {
      console.error("Read-only Supabase export failed; no complete export was reported.");
    }
    process.exitCode = 1;
  });
}
