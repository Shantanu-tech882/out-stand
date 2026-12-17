/**
 * tests/helpers/test-db-guard.ts
 *
 * Authoritative fail-closed database safety guard for all integration and concurrency tests.
 *
 * Strict Safety Rules:
 * 1. Integration tests MUST NEVER execute under NODE_ENV=production.
 * 2. Integration tests MUST NEVER connect to staging, production, or remote cloud databases.
 * 3. Both TEST_DATABASE_URL and DATABASE_URL are independently validated when present.
 * 4. Conflicting or ambiguous configurations (e.g. pointing to different targets) fail closed.
 * 5. Target database URLs must be strictly local (localhost, 127.0.0.1, ::1, or host.docker.internal).
 * 6. Target database URLs must explicitly identify as test databases (e.g. database name contains 'test'
 *    or uses dedicated test port 5433).
 * 7. Any URL containing remote cloud keywords (supabase, pooler, aws, rds, render, neon, railway, cloudsql)
 *    or environment keywords (prod, production, staging, stage) is FATALLY REJECTED before any connection
 *    or query can be made.
 */

/**
 * Redacts credentials (specifically the password) from a database URL before logging or throwing.
 */
export function maskDatabaseUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.password) {
      parsed.password = "***";
    }
    return parsed.toString();
  } catch {
    return rawUrl.replace(/(:\/\/[^:@/\s]+:)([^@/\s]+)(@)/g, "$1***$3");
  }
}

/**
 * Rejects execution if NODE_ENV is set to 'production'.
 */
export function assertNotProduction(callerSuite: string): void {
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      `[FATAL TEST DATABASE SAFETY VIOLATION] Suite '${callerSuite}' rejected execution because NODE_ENV is set to 'production'. Database integration tests are strictly prohibited from running under NODE_ENV=production.`
    );
  }
}

/**
 * Validates that a database URL points to a safe, local, isolated test database.
 */
export function validateTestDatabaseUrl(url: string | undefined | null, callerSuite: string): string {
  assertNotProduction(callerSuite);

  if (!url || typeof url !== "string" || !url.trim()) {
    throw new Error(
      `[FATAL TEST DATABASE SAFETY VIOLATION] Suite '${callerSuite}' requires an explicit test database configuration, but no database URL was found in TEST_DATABASE_URL or DATABASE_URL.`
    );
  }

  const trimmed = url.trim().toLowerCase();

  // 1. Strict rejection of remote cloud providers and hosted databases
  const remotePatterns = [
    "supabase.co",
    "supabase.com",
    "pooler.supabase",
    "aws",
    "rds.amazonaws.com",
    "render.com",
    "neon.tech",
    "railway.app",
    "cloudsql",
    "azure",
    "cockroachlabs.cloud",
  ];

  for (const pattern of remotePatterns) {
    if (trimmed.includes(pattern)) {
      throw new Error(
        `[FATAL TEST DATABASE SAFETY VIOLATION] Suite '${callerSuite}' attempted to target remote cloud host matching '${pattern}'. Remote databases are strictly forbidden for integration tests! Rejected URL: ${maskDatabaseUrl(url)}`
      );
    }
  }

  // 2. Strict rejection of staging or production environment labels
  const forbiddenKeywords = ["prod", "production", "staging", "stage"];
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    const pathname = parsed.pathname.toLowerCase();

    for (const keyword of forbiddenKeywords) {
      if (host.includes(keyword) || pathname.includes(keyword)) {
        throw new Error(
          `[FATAL TEST DATABASE SAFETY VIOLATION] Suite '${callerSuite}' rejected database URL containing forbidden environment label '${keyword}'. Rejected URL: ${maskDatabaseUrl(url)}`
        );
      }
    }

    // 3. Strict requirement: host MUST be local loopback or docker container host
    const isLocalHost =
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host === "host.docker.internal";

    if (!isLocalHost) {
      throw new Error(
        `[FATAL TEST DATABASE SAFETY VIOLATION] Suite '${callerSuite}' rejected non-local host '${host}'. Integration tests must run strictly against local test containers or loopback instances.`
      );
    }

    // 4. Strict requirement: explicit test database identity
    // Database name must contain 'test' OR port must be test port 5433
    const isTestPort = parsed.port === "5433";
    const hasTestInDbName = pathname.includes("test");

    if (!isTestPort && !hasTestInDbName) {
      throw new Error(
        `[FATAL TEST DATABASE SAFETY VIOLATION] Suite '${callerSuite}' rejected database '${pathname}' on port '${parsed.port}'. Test database must explicitly contain 'test' in the database name (e.g. /smartstudy_test) or use dedicated test port 5433.`
      );
    }
  } catch (err: any) {
    if (err.message?.includes("FATAL TEST DATABASE SAFETY VIOLATION")) {
      throw err;
    }
    throw new Error(
      `[FATAL TEST DATABASE SAFETY VIOLATION] Suite '${callerSuite}' provided malformed database URL: ${maskDatabaseUrl(url)}. Error: ${err.message}`
    );
  }

  return url;
}

function parseDbTarget(rawUrl: string): { host: string; port: string; pathname: string } {
  const parsed = new URL(rawUrl);
  return {
    host: parsed.hostname.toLowerCase(),
    port: parsed.port || "5432",
    pathname: parsed.pathname.toLowerCase(),
  };
}

/**
 * Enforces safe test database configuration by independently validating both
 * TEST_DATABASE_URL and DATABASE_URL when present.
 *
 * Rules:
 * - Fails closed if NODE_ENV === 'production'.
 * - Fails closed if neither variable is present.
 * - Validates DATABASE_URL if present (aborts if unsafe).
 * - Validates TEST_DATABASE_URL if present (aborts if unsafe).
 * - If both are present, verifies they target the same host, port, and database name.
 * - Synchronizes process.env.DATABASE_URL and process.env.TEST_DATABASE_URL to the verified safe URL.
 */
export function enforceSafeTestDatabase(callerSuite: string): string {
  assertNotProduction(callerSuite);

  const testDbUrl = process.env.TEST_DATABASE_URL?.trim();
  const dbUrl = process.env.DATABASE_URL?.trim();

  if (!testDbUrl && !dbUrl) {
    throw new Error(
      `[FATAL TEST DATABASE SAFETY VIOLATION] Suite '${callerSuite}' requires an explicit test database configuration, but neither TEST_DATABASE_URL nor DATABASE_URL was found.`
    );
  }

  let safeTestUrl: string | undefined;
  let safeDbUrl: string | undefined;

  // Independently validate DATABASE_URL if present
  if (dbUrl) {
    safeDbUrl = validateTestDatabaseUrl(dbUrl, callerSuite);
  }

  // Independently validate TEST_DATABASE_URL if present
  if (testDbUrl) {
    safeTestUrl = validateTestDatabaseUrl(testDbUrl, callerSuite);
  }

  // If both are present, verify they do not conflict
  if (safeTestUrl && safeDbUrl) {
    const targetTest = parseDbTarget(safeTestUrl);
    const targetDb = parseDbTarget(safeDbUrl);

    if (
      targetTest.host !== targetDb.host ||
      targetTest.port !== targetDb.port ||
      targetTest.pathname !== targetDb.pathname
    ) {
      throw new Error(
        `[FATAL TEST DATABASE SAFETY VIOLATION] Suite '${callerSuite}' detected conflicting database configurations: TEST_DATABASE_URL (${maskDatabaseUrl(safeTestUrl)}) and DATABASE_URL (${maskDatabaseUrl(safeDbUrl)}) point to different database targets. Set both to the same isolated test database or unset DATABASE_URL to avoid ambiguity.`
      );
    }
  }

  const safeUrl = safeTestUrl || safeDbUrl!;
  process.env.DATABASE_URL = safeUrl;
  process.env.TEST_DATABASE_URL = safeUrl;

  return safeUrl;
}

/**
 * Used by optional integration test suites (like M-03 PostgreSQL integration)
 * that skip cleanly when TEST_DATABASE_URL is not configured, but still fail closed
 * if NODE_ENV === 'production' or if an unsafe ambient DATABASE_URL is present.
 */
export function getSafeTestDbUrlOrSkip(callerSuite: string): string | null {
  assertNotProduction(callerSuite);

  const testDbUrl = process.env.TEST_DATABASE_URL?.trim();
  const dbUrl = process.env.DATABASE_URL?.trim();

  // If ambient DATABASE_URL is present, independently validate it to prevent unsafe ambient fallbacks
  if (dbUrl) {
    validateTestDatabaseUrl(dbUrl, callerSuite);
  }

  if (!testDbUrl) {
    return null;
  }

  const safeTestUrl = validateTestDatabaseUrl(testDbUrl, callerSuite);

  // If both are present, verify they do not conflict
  if (dbUrl) {
    const targetTest = parseDbTarget(safeTestUrl);
    const targetDb = parseDbTarget(dbUrl);

    if (
      targetTest.host !== targetDb.host ||
      targetTest.port !== targetDb.port ||
      targetTest.pathname !== targetDb.pathname
    ) {
      throw new Error(
        `[FATAL TEST DATABASE SAFETY VIOLATION] Suite '${callerSuite}' detected conflicting database configurations: TEST_DATABASE_URL (${maskDatabaseUrl(safeTestUrl)}) and DATABASE_URL (${maskDatabaseUrl(dbUrl)}) point to different database targets. Set both to the same isolated test database or unset DATABASE_URL to avoid ambiguity.`
      );
    }
  }

  process.env.DATABASE_URL = safeTestUrl;
  process.env.TEST_DATABASE_URL = safeTestUrl;

  return safeTestUrl;
}
