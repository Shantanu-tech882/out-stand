import { prisma } from "../lib/db/prisma";

async function main() {
  try {
    const migrations = await prisma.$queryRawUnsafe(`
      SELECT id, checksum, finished_at, migration_name, logs, rolled_back_at, started_at, applied_steps_count
      FROM "_prisma_migrations"
      ORDER BY started_at ASC;
    `);
    console.log("MIGRATIONS_RESULT:", JSON.stringify(migrations, null, 2));
  } catch (err: any) {
    if (err.message?.includes('relation "_prisma_migrations" does not exist') || err.code === '42P01') {
      console.log("MIGRATIONS_RESULT: _prisma_migrations table DOES NOT EXIST");
    } else {
      console.log("MIGRATIONS_ERROR:", err.message);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main();
