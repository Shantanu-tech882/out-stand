import { prisma } from "../lib/db/prisma";
import * as fs from "fs";
import * as path from "path";

async function main() {
  const sqlFilePath = path.join(__dirname, "prisma-migrate-diff.sql");
  let sql = fs.readFileSync(sqlFilePath, "utf8");

  if (sql.charCodeAt(0) === 0xfeff) {
    sql = sql.slice(1);
  }

  if (!sql.trim()) {
    throw new Error("Migration SQL file is empty.");
  }

  const statements = sql
    .split(";")
    .map((statement) => statement.trim())
    .filter((statement) => statement.length > 0);

  console.log(
    `Applying ${statements.length} verified DDL statements from: ${sqlFilePath}`
  );

  await prisma.$transaction(
    async (tx) => {
      for (let i = 0; i < statements.length; i++) {
        console.log(`Executing statement ${i + 1}/${statements.length}...`);
        await tx.$executeRawUnsafe(statements[i]);
      }
    },
    { timeout: 30000 }
  );

  console.log("MIGRATION_EXECUTION_SUCCESS");
}

main()
  .catch((error) => {
    console.error("MIGRATION_EXECUTION_ERROR:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
