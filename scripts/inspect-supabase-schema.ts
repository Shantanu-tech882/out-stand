import { loadEnvConfig } from "@next/env";
import { Prisma, PrismaClient } from "@prisma/client";

interface ColumnInfo {
  table_name: string;
  column_name: string;
  data_type: string;
  udt_name: string;
  is_nullable: "YES" | "NO";
  ordinal_position: number;
}

interface ConstraintInfo {
  table_name: string;
  constraint_name: string;
  constraint_type: string;
  definition: string;
  validated: boolean;
}

interface IndexInfo {
  table_name: string;
  index_name: string;
  index_definition: string;
}

interface EstimateInfo {
  table_name: string;
  estimated_rows: string | null;
}

interface EnumValueInfo {
  enum_name: string;
  enum_value: string;
}

interface RowCountInfo {
  table_name: string;
  row_count: string;
}

interface IdentifierIntegrityInfo {
  table_name: string;
  invalid_uuid_counts: Record<string, string>;
  user_id_counts?: {
    distinct_user_ids: string;
    uuid_shaped_user_ids: string;
    empty_user_ids: string;
  };
}

interface OwnerIdentitySummary {
  distinct_owner_ids: string;
  uuid_shaped_owner_ids: string;
  non_uuid_shaped_owner_ids: string;
  empty_owner_id_rows: string;
}

const UUID_TEXT_PATTERN = "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$";

function quotedIdentifier(identifier: string): string {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(identifier)) {
    throw new Error("Unexpected database identifier in schema metadata.");
  }
  return `"${identifier.replace(/"/g, '""')}"`;
}

function expectedPostgresType(kind: string, type: string): string | null {
  if (kind === "enum") return `USER-DEFINED:${type}`;
  switch (type) {
    case "String": return "text";
    case "Int": return "integer";
    case "Float": return "double precision";
    case "Boolean": return "boolean";
    case "DateTime": return "timestamp without time zone";
    case "Json": return "jsonb";
    case "BigInt": return "bigint";
    case "Decimal": return "numeric";
    case "Bytes": return "bytea";
    default: return null;
  }
}

function compareWithPrisma(
  columns: ColumnInfo[],
  tables: EstimateInfo[],
  enumValues: EnumValueInfo[]
) {
  const columnsByTable = new Map<string, Map<string, ColumnInfo>>();
  for (const column of columns) {
    const table = columnsByTable.get(column.table_name) ?? new Map<string, ColumnInfo>();
    table.set(column.column_name, column);
    columnsByTable.set(column.table_name, table);
  }

  const models = Prisma.dmmf.datamodel.models;
  const expectedTableNames = new Set(models.map((model) => model.dbName ?? model.name));
  const actualTableNames = new Set(tables.map((table) => table.table_name));
  const missingTables = Array.from(expectedTableNames).filter((name) => !actualTableNames.has(name));
  const extraTables = Array.from(actualTableNames).filter((name) => !expectedTableNames.has(name));
  const missingColumns: string[] = [];
  const extraColumns: string[] = [];
  const typeMismatches: Array<{ field: string; prismaType: string; postgresType: string }> = [];
  const nullabilityMismatches: Array<{ field: string; prismaRequired: boolean; postgresNullable: boolean }> = [];
  let expectedColumnCount = 0;

  for (const model of models) {
    const tableName = model.dbName ?? model.name;
    const actualColumns = columnsByTable.get(tableName) ?? new Map<string, ColumnInfo>();
    const scalarFields = model.fields.filter((field) => field.kind === "scalar" || field.kind === "enum");
    const expectedColumnNames = new Set(scalarFields.map((field) => field.dbName ?? field.name));
    expectedColumnCount += expectedColumnNames.size;

    for (const field of scalarFields) {
      const columnName = field.dbName ?? field.name;
      const qualifiedName = `${tableName}.${columnName}`;
      const actual = actualColumns.get(columnName);
      if (!actual) {
        missingColumns.push(qualifiedName);
        continue;
      }

      const expectedType = expectedPostgresType(field.kind, field.type);
      const actualType = actual.data_type === "USER-DEFINED"
        ? `USER-DEFINED:${actual.udt_name}`
        : actual.data_type;
      if (expectedType && actualType !== expectedType) {
        typeMismatches.push({ field: qualifiedName, prismaType: expectedType, postgresType: actualType });
      }

      const postgresNullable = actual.is_nullable === "YES";
      if (postgresNullable === field.isRequired) {
        nullabilityMismatches.push({ field: qualifiedName, prismaRequired: field.isRequired, postgresNullable });
      }
    }

    for (const columnName of Array.from(actualColumns.keys())) {
      if (!expectedColumnNames.has(columnName)) extraColumns.push(`${tableName}.${columnName}`);
    }
  }

  const actualEnums = new Map<string, Set<string>>();
  for (const item of enumValues) {
    const labels = actualEnums.get(item.enum_name) ?? new Set<string>();
    labels.add(item.enum_value);
    actualEnums.set(item.enum_name, labels);
  }
  const enumMismatches: Array<{ enum: string; missing: string[]; extra: string[] }> = [];
  for (const expected of Prisma.dmmf.datamodel.enums) {
    const enumName = expected.dbName ?? expected.name;
    const actual = actualEnums.get(enumName) ?? new Set<string>();
    const expectedLabels = new Set(expected.values.map((value) => value.dbName ?? value.name));
    const missing = Array.from(expectedLabels).filter((value) => !actual.has(value));
    const extra = Array.from(actual).filter((value) => !expectedLabels.has(value));
    if (!actualEnums.has(enumName) || missing.length > 0 || extra.length > 0) {
      enumMismatches.push({ enum: enumName, missing, extra });
    }
  }

  return {
    tables: { expected: expectedTableNames.size, actual: actualTableNames.size, missing: missingTables, extra: extraTables },
    columns: { expected: expectedColumnCount, actual: columns.length },
    missingColumns,
    extraColumns,
    typeMismatches,
    nullabilityMismatches,
    enumMismatches,
  };
}

function safeErrorCode(error: unknown): string {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return "inspection_failed";
  }
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" && /^[A-Z0-9_]+$/.test(code)
    ? code
    : "inspection_failed";
}

async function main(): Promise<void> {
  loadEnvConfig(process.cwd());
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not configured; no database connection was attempted.");
  }

  const prisma = new PrismaClient({ log: [] });
  const includeExactCounts = process.argv.includes("--exact-counts");
  const includeIntegrityChecks = process.argv.includes("--integrity");
  try {
    const report = await prisma.$transaction(async (tx) => {
      // This must be the first statement after BEGIN. The inspector contains SELECTs only.
      await tx.$executeRaw`SET TRANSACTION READ ONLY`;

      const columns = await tx.$queryRaw<ColumnInfo[]>`
        SELECT table_name, column_name, data_type, udt_name, is_nullable, ordinal_position
        FROM information_schema.columns
        WHERE table_schema = 'public'
        ORDER BY table_name, ordinal_position
      `;

      const constraints = await tx.$queryRaw<ConstraintInfo[]>`
        SELECT c.relname AS table_name,
               con.conname AS constraint_name,
               con.contype::text AS constraint_type,
               pg_get_constraintdef(con.oid) AS definition,
               con.convalidated AS validated
        FROM pg_constraint con
        JOIN pg_class c ON c.oid = con.conrelid
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public'
          AND con.contype IN ('p', 'u', 'f', 'c')
        ORDER BY c.relname, con.conname
      `;

      const indexes = await tx.$queryRaw<IndexInfo[]>`
        SELECT tablename AS table_name,
               indexname AS index_name,
               indexdef AS index_definition
        FROM pg_indexes
        WHERE schemaname = 'public'
        ORDER BY tablename, indexname
      `;

      const estimates = await tx.$queryRaw<EstimateInfo[]>`
        SELECT c.relname AS table_name,
               CASE WHEN c.reltuples < 0 THEN NULL
                    ELSE round(c.reltuples)::text
               END AS estimated_rows
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
        ORDER BY c.relname
      `;

      const enumValues = await tx.$queryRaw<EnumValueInfo[]>`
        SELECT t.typname AS enum_name, e.enumlabel AS enum_value
        FROM pg_type t
        JOIN pg_namespace n ON n.oid = t.typnamespace
        JOIN pg_enum e ON e.enumtypid = t.oid
        WHERE n.nspname = 'public'
        ORDER BY t.typname, e.enumsortorder
      `;

      const exactRowCounts: RowCountInfo[] = [];
      if (includeExactCounts) {
        for (const table of estimates) {
          const result = await tx.$queryRaw<RowCountInfo[]>(Prisma.sql`
            SELECT ${table.table_name}::text AS table_name,
                   count(*)::text AS row_count
            FROM public.${Prisma.raw(quotedIdentifier(table.table_name))}
          `);
          exactRowCounts.push(result[0]);
        }
      }

      const identifierIntegrity: IdentifierIntegrityInfo[] = [];
      let ownerIdentitySummary: OwnerIdentitySummary | undefined;
      if (includeIntegrityChecks) {
        const uuidFieldNames = new Set([
          "id", "subjectId", "planId", "topicId", "noteId", "quizId", "deckId", "reservationId",
        ]);
        for (const model of Prisma.dmmf.datamodel.models) {
          const tableName = model.dbName ?? model.name;
          const uuidFields = model.fields.filter((field) =>
            field.kind === "scalar" && field.type === "String" && uuidFieldNames.has(field.name) &&
            !(model.name === "AIModelRegistry" && field.name === "id")
          );
          const userIdField = model.fields.find((field) =>
            field.kind === "scalar" && field.type === "String" && field.name === "userId"
          );
          const selectItems: Prisma.Sql[] = uuidFields.map((field) => {
            const column = Prisma.raw(quotedIdentifier(field.dbName ?? field.name));
            const alias = Prisma.raw(quotedIdentifier(`invalid_${field.name}`));
            return Prisma.sql`count(*) FILTER (
              WHERE ${column} IS NOT NULL AND ${column} !~* ${UUID_TEXT_PATTERN}
            )::text AS ${alias}`;
          });

          if (userIdField) {
            const column = Prisma.raw(quotedIdentifier(userIdField.dbName ?? userIdField.name));
            selectItems.push(Prisma.sql`count(DISTINCT ${column})::text AS distinct_user_ids`);
            selectItems.push(Prisma.sql`count(DISTINCT ${column}) FILTER (
              WHERE ${column} ~* ${UUID_TEXT_PATTERN}
            )::text AS uuid_shaped_user_ids`);
            selectItems.push(Prisma.sql`count(*) FILTER (WHERE ${column} = '')::text AS empty_user_ids`);
          }

          if (selectItems.length === 0) continue;
          const result = await tx.$queryRaw<Array<Record<string, string>>>(Prisma.sql`
            SELECT ${Prisma.join(selectItems)}
            FROM public.${Prisma.raw(quotedIdentifier(tableName))}
          `);
          const row = result[0] ?? {};
          const invalidUuidCounts: Record<string, string> = {};
          for (const field of uuidFields) {
            invalidUuidCounts[field.name] = row[`invalid_${field.name}`] ?? "0";
          }
          const userIdCounts = userIdField ? {
            distinct_user_ids: row.distinct_user_ids ?? "0",
            uuid_shaped_user_ids: row.uuid_shaped_user_ids ?? "0",
            empty_user_ids: row.empty_user_ids ?? "0",
          } : undefined;
          identifierIntegrity.push({
            table_name: tableName,
            invalid_uuid_counts: invalidUuidCounts,
            ...(userIdCounts ? { user_id_counts: userIdCounts } : {}),
          });
        }

        const ownerIdSelects = Prisma.dmmf.datamodel.models
          .filter((model) => model.fields.some((field) =>
            field.kind === "scalar" && field.type === "String" && field.name === "userId"
          ))
          .map((model) => {
            const tableName = model.dbName ?? model.name;
            return Prisma.sql`SELECT ${Prisma.raw(quotedIdentifier("userId"))} AS owner_id
              FROM public.${Prisma.raw(quotedIdentifier(tableName))}`;
          });
        const ownerSummaryRows = await tx.$queryRaw<OwnerIdentitySummary[]>(Prisma.sql`
          SELECT count(DISTINCT owner_id)::text AS distinct_owner_ids,
                 count(DISTINCT owner_id) FILTER (
                   WHERE owner_id ~* ${UUID_TEXT_PATTERN}
                 )::text AS uuid_shaped_owner_ids,
                 count(DISTINCT owner_id) FILTER (
                   WHERE owner_id !~* ${UUID_TEXT_PATTERN}
                 )::text AS non_uuid_shaped_owner_ids,
                 count(*) FILTER (WHERE owner_id = '')::text AS empty_owner_id_rows
          FROM (${Prisma.join(ownerIdSelects, " UNION ALL ")}) AS owner_id_values
        `);
        ownerIdentitySummary = ownerSummaryRows[0];
      }

      return {
        generatedAt: new Date().toISOString(),
        readOnly: true,
        rowCountsArePlannerEstimates: true,
        tables: estimates,
        columns,
        constraints,
        indexes,
        enumValues,
        exactRowCounts,
        identifierIntegrity,
        ownerIdentitySummary,
      };
    }, {
      maxWait: 10_000,
      timeout: includeExactCounts || includeIntegrityChecks ? 120_000 : 30_000,
    });

    const comparison = compareWithPrisma(report.columns, report.tables, report.enumValues);
    const constraintsByType = report.constraints.reduce<Record<string, number>>((counts, item) => {
      counts[item.constraint_type] = (counts[item.constraint_type] ?? 0) + 1;
      return counts;
    }, {});
    const indexesByTable: Record<string, string[]> = {};
    for (const index of report.indexes) {
      (indexesByTable[index.table_name] ??= []).push(index.index_name);
    }

    const summary = {
      generatedAt: report.generatedAt,
      readOnly: report.readOnly,
      rowCountsArePlannerEstimates: report.rowCountsArePlannerEstimates,
      exactRowCountsIncluded: includeExactCounts,
      prismaComparison: comparison,
      estimatedRows: report.tables,
      enumNames: Array.from(new Set(report.enumValues.map((item) => item.enum_name))),
      constraintsByType,
      unvalidatedConstraints: report.constraints.filter((item) => !item.validated),
      indexesByTable,
      ...(includeExactCounts ? { exactRowCounts: report.exactRowCounts } : {}),
      ...(includeIntegrityChecks ? {
        identifierIntegrity: report.identifierIntegrity,
        ownerIdentitySummary: report.ownerIdentitySummary,
      } : {}),
      ...(process.argv.includes("--full") ? {
        columns: report.columns,
        constraints: report.constraints,
        indexes: report.indexes,
        enumValues: report.enumValues,
      } : {}),
    };

    console.log(JSON.stringify(summary, null, 2));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  if (error instanceof Error && error.message.startsWith("DATABASE_URL is not configured")) {
    console.error(error.message);
  } else {
    console.error(
      "Read-only schema inspection failed (" + safeErrorCode(error) + "). No database changes were issued."
    );
  }
  process.exitCode = 1;
});
