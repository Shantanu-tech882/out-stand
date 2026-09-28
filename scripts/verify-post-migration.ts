import { prisma } from "../lib/db/prisma";

async function main() {
  try {
    console.log("=== 1. ENUM VERIFICATION: ReservationStatus ===");
    const enumResult: any = await prisma.$queryRawUnsafe(`
      SELECT t.typname as enum_name, array_agg(e.enumlabel ORDER BY e.enumsortorder) as values
      FROM pg_type t
      JOIN pg_enum e ON t.oid = e.enumtypid
      JOIN pg_namespace n ON n.oid = t.typnamespace
      WHERE n.nspname = 'public' AND t.typname = 'ReservationStatus'
      GROUP BY t.typname;
    `);
    console.log("ENUM_RESULT:", JSON.stringify(enumResult, null, 2));

    console.log("\n=== 2. TABLE COLUMNS VERIFICATION: AICreditReservation ===");
    const reservationColumns: any = await prisma.$queryRawUnsafe(`
      SELECT column_name, data_type, is_nullable, column_default, udt_name
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'AICreditReservation'
      ORDER BY ordinal_position;
    `);
    console.log("AICREDITRESERVATION_COLUMNS:", JSON.stringify(reservationColumns, null, 2));

    console.log("\n=== 3. INDEXES VERIFICATION: AICreditReservation ===");
    const reservationIndexes: any = await prisma.$queryRawUnsafe(`
      SELECT indexname, indexdef
      FROM pg_indexes
      WHERE schemaname = 'public' AND tablename = 'AICreditReservation'
      ORDER BY indexname;
    `);
    console.log("AICREDITRESERVATION_INDEXES:", JSON.stringify(reservationIndexes, null, 2));

    console.log("\n=== 4. COLUMNS & CONSTRAINTS: AIUsageLog.reservationId ===");
    const aiUsageLogColumns: any = await prisma.$queryRawUnsafe(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'AIUsageLog' AND column_name = 'reservationId';
    `);
    console.log("AIUSAGELOG_RESERVATIONID_COLUMN:", JSON.stringify(aiUsageLogColumns, null, 2));

    const aiUsageLogIndexes: any = await prisma.$queryRawUnsafe(`
      SELECT indexname, indexdef
      FROM pg_indexes
      WHERE schemaname = 'public' AND tablename = 'AIUsageLog' AND indexname = 'AIUsageLog_reservationId_key';
    `);
    console.log("AIUSAGELOG_UNIQUE_INDEX:", JSON.stringify(aiUsageLogIndexes, null, 2));

    const foreignKeys: any = await prisma.$queryRawUnsafe(`
      SELECT
        tc.constraint_name,
        tc.table_name,
        kcu.column_name,
        ccu.table_name AS foreign_table_name,
        ccu.column_name AS foreign_column_name,
        rc.delete_rule,
        rc.update_rule
      FROM information_schema.table_constraints AS tc
      JOIN information_schema.key_column_usage AS kcu
        ON tc.constraint_name = kcu.constraint_name
        AND tc.table_schema = kcu.table_schema
      JOIN information_schema.referential_constraints AS rc
        ON tc.constraint_name = rc.constraint_name
      JOIN information_schema.constraint_column_usage AS ccu
        ON ccu.constraint_name = tc.constraint_name
        AND ccu.table_schema = tc.table_schema
      WHERE tc.table_schema = 'public' AND tc.table_name = 'AIUsageLog' AND kcu.column_name = 'reservationId';
    `);
    console.log("AIUSAGELOG_FOREIGN_KEYS:", JSON.stringify(foreignKeys, null, 2));

    console.log("\n=== 5. COLUMNS: UserSubscription (version, pendingCredits) ===");
    const userSubColumns: any = await prisma.$queryRawUnsafe(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'UserSubscription' AND column_name IN ('version', 'pendingCredits')
      ORDER BY column_name;
    `);
    console.log("USERSUBSCRIPTION_COLUMNS:", JSON.stringify(userSubColumns, null, 2));

    console.log("\n=== 6. ROW COUNTS VERIFICATION ===");
    const counts = {
      UserSubscription: await prisma.$queryRawUnsafe(`SELECT count(*) as count FROM "UserSubscription"`),
      AIUsageLog: await prisma.$queryRawUnsafe(`SELECT count(*) as count FROM "AIUsageLog"`),
      AICreditReservation: await prisma.$queryRawUnsafe(`SELECT count(*) as count FROM "AICreditReservation"`),
      AIModelRegistry: await prisma.$queryRawUnsafe(`SELECT count(*) as count FROM "AIModelRegistry"`),
      Payment: await prisma.$queryRawUnsafe(`SELECT count(*) as count FROM "Payment"`),
      Profile: await prisma.$queryRawUnsafe(`SELECT count(*) as count FROM "Profile"`),
      Subject: await prisma.$queryRawUnsafe(`SELECT count(*) as count FROM "Subject"`),
      Topic: await prisma.$queryRawUnsafe(`SELECT count(*) as count FROM "Topic"`),
      Note: await prisma.$queryRawUnsafe(`SELECT count(*) as count FROM "Note"`),
      Quiz: await prisma.$queryRawUnsafe(`SELECT count(*) as count FROM "Quiz"`),
      Flashcard: await prisma.$queryRawUnsafe(`SELECT count(*) as count FROM "Flashcard"`),
      GamificationProfile: await prisma.$queryRawUnsafe(`SELECT count(*) as count FROM "GamificationProfile"`),
    };
    console.log("POST_MIGRATION_ROW_COUNTS:", JSON.stringify(counts, (key, value) =>
      typeof value === "bigint" ? value.toString() : value, 2));

    console.log("\n=== 7. DATA INTEGRITY CHECK ON EXISTING ROWS ===");
    const subRows: any = await prisma.$queryRawUnsafe(`
      SELECT id, "userId", tier, "monthlyCredits", "extraCredits", "pendingCredits", version, "renewsAt"
      FROM "UserSubscription"
      ORDER BY "createdAt" ASC;
    `);
    console.log("EXISTING_USER_SUBSCRIPTION_ROWS:", JSON.stringify(subRows, null, 2));

    const legacyUsageSummary: any = await prisma.$queryRawUnsafe(`
      SELECT
        count(*) as total_rows,
        count("reservationId") as non_null_reservation_id_count,
        sum("creditsUsed") as total_credits_used
      FROM "AIUsageLog";
    `);
    console.log("EXISTING_AIUSAGELOG_INTEGRITY:", JSON.stringify(legacyUsageSummary, (key, value) =>
      typeof value === "bigint" ? value.toString() : value, 2));

  } catch (err: any) {
    console.error("VERIFICATION_ERROR:", err.message);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
