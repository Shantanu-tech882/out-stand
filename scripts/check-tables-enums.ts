import { prisma } from "../lib/db/prisma";

async function main() {
  try {
    const tables: any = await prisma.$queryRawUnsafe(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
      ORDER BY table_name;
    `);
    console.log("EXISTING_TABLES:", JSON.stringify(tables.map((t: any) => t.table_name), null, 2));

    const enums: any = await prisma.$queryRawUnsafe(`
      SELECT t.typname as enum_name, array_agg(e.enumlabel ORDER BY e.enumsortorder) as values
      FROM pg_type t
      JOIN pg_enum e ON t.oid = e.enumtypid
      JOIN pg_namespace n ON n.oid = t.typnamespace
      WHERE n.nspname = 'public'
      GROUP BY t.typname
      ORDER BY enum_name;
    `);
    console.log("EXISTING_ENUMS:", JSON.stringify(enums, null, 2));

    const aiUsageColumns: any = await prisma.$queryRawUnsafe(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'AIUsageLog'
      ORDER BY ordinal_position;
    `);
    console.log("AIUSAGELOG_COLUMNS:", JSON.stringify(aiUsageColumns, null, 2));

    const userSubColumns: any = await prisma.$queryRawUnsafe(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'UserSubscription'
      ORDER BY ordinal_position;
    `);
    console.log("USERSUBSCRIPTION_COLUMNS:", JSON.stringify(userSubColumns, null, 2));

  } catch (err: any) {
    console.error("INSPECTION_ERROR:", err.message);
  } finally {
    await prisma.$disconnect();
  }
}

main();
