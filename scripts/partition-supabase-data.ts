import { readFile, writeFile, realpath } from "node:fs/promises";
import { basename, dirname, isAbsolute, relative, resolve, sep } from "node:path";
import {
  AuthMigrationValidationError,
  parseSupabaseAuthExport,
} from "../lib/firebase/auth-migration";
import {
  DataMigrationValidationError,
  partitionRowsByVerifiedOwner,
  SOURCE_MODEL_NAMES,
  type CompleteSourceDataExport,
  type DataMigrationCounts,
  type OwnerPartition,
  type SourceModelName,
} from "../lib/firebase/data-migration";

const OWNER_MAPPING_FORMAT = "smartstudy-owner-mappings-v1";
const PARTITION_FORMAT = "smartstudy-firebase-data-partition-v1";

interface CliOptions {
  dataPath?: string;
  authPath?: string;
  mappingPath?: string;
  outputPath?: string;
  help: boolean;
}

class SafePartitionError extends Error {}

function parseArgs(args: string[]): CliOptions {
  const options: CliOptions = { help: false };
  for (let index = 0; index < args.length; index++) {
    const argument = args[index];
    if (argument === "--data") options.dataPath = args[++index];
    else if (argument === "--auth-export") options.authPath = args[++index];
    else if (argument === "--owner-mappings") options.mappingPath = args[++index];
    else if (argument === "--output") options.outputPath = args[++index];
    else if (argument === "--help" || argument === "-h") options.help = true;
    else throw new SafePartitionError("Unknown option. Use --help for usage.");
  }
  return options;
}

function printUsage(): void {
  console.log(
    "Usage: npx tsx scripts/partition-supabase-data.ts --data <complete-data-export.json> --auth-export <complete-auth-export.json> --output <absolute-path-outside-repository> [--owner-mappings <reviewed-map.json>]\n" +
    "This is an offline planning step only. It writes owner-matched and held rows into one count-checked file, prints counts only, and does not import or modify any database."
  );
}

function isInsideDirectory(directory: string, candidate: string): boolean {
  const pathFromDirectory = relative(directory, candidate);
  return pathFromDirectory === "" ||
    pathFromDirectory === ".." ||
    pathFromDirectory.startsWith(".." + sep) ||
    isAbsolute(pathFromDirectory);
}

async function resolveExternalInput(path: string, repositoryRoot: string): Promise<string> {
  if (!isAbsolute(path)) throw new SafePartitionError("All data files must use absolute paths.");
  let resolvedPath: string;
  try {
    resolvedPath = await realpath(path);
  } catch {
    throw new SafePartitionError("A requested external migration file could not be read.");
  }
  if (isInsideDirectory(repositoryRoot, resolvedPath)) {
    throw new SafePartitionError("Sensitive migration files must remain outside the repository.");
  }
  return resolvedPath;
}

async function resolveExternalOutput(path: string, repositoryRoot: string): Promise<string> {
  if (!isAbsolute(path)) throw new SafePartitionError("--output must be an absolute path.");
  let parent: string;
  try {
    parent = await realpath(dirname(resolve(path)));
  } catch {
    throw new SafePartitionError("The output directory must already exist.");
  }
  const outputPath = resolve(parent, basename(path));
  if (isInsideDirectory(repositoryRoot, outputPath)) {
    throw new SafePartitionError("The partition file must be written outside the repository.");
  }
  return outputPath;
}

async function readJson(path: string): Promise<unknown> {
  try {
    return JSON.parse(await readFile(path, "utf8")) as unknown;
  } catch {
    throw new SafePartitionError("A migration input file is not readable valid JSON.");
  }
}

function parseOwnerMappings(value: unknown): Map<string, string> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new SafePartitionError("The owner mapping file has an invalid manifest.");
  }
  const record = value as Record<string, unknown>;
  if (record.format !== OWNER_MAPPING_FORMAT ||
      record.complete !== true ||
      record.reviewed !== true ||
      !Number.isSafeInteger(record.totalCount) ||
      !Array.isArray(record.mappings) ||
      record.totalCount !== record.mappings.length) {
    throw new SafePartitionError("The owner mapping file has an invalid manifest.");
  }

  const mappings = new Map<string, string>();
  for (const entry of record.mappings) {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) {
      throw new SafePartitionError("The owner mapping file contains an invalid record.");
    }
    const item = entry as Record<string, unknown>;
    if (typeof item.sourceOwnerId !== "string" || item.sourceOwnerId.length === 0 ||
        typeof item.firebaseUid !== "string" || item.firebaseUid.length === 0 ||
        mappings.has(item.sourceOwnerId)) {
      throw new SafePartitionError("The owner mapping file contains an invalid or duplicate mapping.");
    }
    mappings.set(item.sourceOwnerId, item.firebaseUid);
  }
  return mappings;
}

function sumCounts(counts: Record<SourceModelName, DataMigrationCounts>, key: "importable" | "held"): number {
  return SOURCE_MODEL_NAMES.reduce((total, model) => total + counts[model][key], 0);
}

function tableCounts(
  counts: Record<SourceModelName, DataMigrationCounts>,
  key: "importable" | "held"
): Record<SourceModelName, number> {
  return Object.fromEntries(
    SOURCE_MODEL_NAMES.map((model) => [model, counts[model][key]])
  ) as Record<SourceModelName, number>;
}

function createPartitionFile(source: CompleteSourceDataExport, partition: OwnerPartition) {
  const importableTotal = sumCounts(partition.counts, "importable");
  const heldTotal = sumCounts(partition.counts, "held");
  if (importableTotal + heldTotal !== source.totalCount) {
    throw new DataMigrationValidationError("partition_total_count_mismatch");
  }

  return {
    format: PARTITION_FORMAT,
    complete: true as const,
    phase: "identity_partition_only" as const,
    timestampStatus: "source_naive_timestamps_unconverted" as const,
    sourceTotalCount: source.totalCount,
    sourceTableCounts: source.tableCounts,
    ownerMatchedTotalCount: importableTotal,
    heldTotalCount: heldTotal,
    ownerMatched: {
      tableCounts: tableCounts(partition.counts, "importable"),
      tables: partition.importable,
    },
    held: {
      tableCounts: tableCounts(partition.counts, "held"),
      tables: partition.held,
    },
  };
}

async function main(): Promise<void> {
  let options: CliOptions;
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
  if (!options.dataPath || !options.authPath || !options.outputPath) {
    printUsage();
    throw new SafePartitionError("Data, Auth export, and output paths are required.");
  }

  const repositoryRoot = await realpath(process.cwd());
  const dataPath = await resolveExternalInput(options.dataPath, repositoryRoot);
  const authPath = await resolveExternalInput(options.authPath, repositoryRoot);
  const outputPath = await resolveExternalOutput(options.outputPath, repositoryRoot);
  const dataExport = await readJson(dataPath) as CompleteSourceDataExport;
  const authExport = await readJson(authPath);

  let authUsers;
  try {
    authUsers = parseSupabaseAuthExport(authExport);
  } catch (error) {
    if (error instanceof AuthMigrationValidationError) {
      throw new SafePartitionError("The complete Auth export is invalid or contains an unsupported provider; no partition was written.");
    }
    throw error;
  }

  let verifiedOwnerMappings = new Map<string, string>();
  if (options.mappingPath) {
    const mappingPath = await resolveExternalInput(options.mappingPath, repositoryRoot);
    verifiedOwnerMappings = parseOwnerMappings(await readJson(mappingPath));
  }

  const firebaseUids = new Set(authUsers.map((user) => user.uid));
  const partition = partitionRowsByVerifiedOwner(dataExport, firebaseUids, verifiedOwnerMappings);
  const partitionFile = createPartitionFile(dataExport, partition);
  const contents = JSON.stringify(
    partitionFile,
    (_key, value: unknown) => typeof value === "bigint" ? value.toString() : value,
    2
  );

  try {
    await writeFile(outputPath, contents, { encoding: "utf8", flag: "wx", mode: 0o600 });
  } catch {
    throw new SafePartitionError("The partition file could not be created; no existing file was overwritten.");
  }

  console.log("Offline identity partition completed; no database was modified.");
  console.log("Source rows: " + partitionFile.sourceTotalCount);
  console.log("Owner-matched rows: " + partitionFile.ownerMatchedTotalCount);
  console.log("Held rows: " + partitionFile.heldTotalCount);
  console.log("Per-table matched counts: " + JSON.stringify(partitionFile.ownerMatched.tableCounts));
  console.log("Per-table held counts: " + JSON.stringify(partitionFile.held.tableCounts));
  console.log("The partition file remains outside the repository; protect it as user data.");
}

main().catch((error: unknown) => {
  if (error instanceof SafePartitionError || error instanceof DataMigrationValidationError) {
    console.error(error.message);
  } else {
    console.error("Offline data partition failed; no partition was reported.");
  }
  process.exitCode = 1;
});
