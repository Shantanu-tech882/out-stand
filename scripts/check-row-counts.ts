import { prisma } from "../lib/db/prisma";

async function main() {
  try {
    const counts = {
      UserSubscription: await prisma.$queryRawUnsafe(`SELECT count(*) as count FROM "UserSubscription"`),
      AIUsageLog: await prisma.$queryRawUnsafe(`SELECT count(*) as count FROM "AIUsageLog"`),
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

    console.log("ROW_COUNTS:", JSON.stringify(counts, (key, value) =>
      typeof value === "bigint" ? value.toString() : value, 2));

    // Inspect non-sensitive aggregation/summary of UserSubscription
    const subSummary = await prisma.$queryRawUnsafe(`
      SELECT
        tier,
        count(*) as row_count,
        avg("monthlyCredits") as avg_monthly_credits,
        avg("extraCredits") as avg_extra_credits,
        min("renewsAt") as min_renews_at,
        max("renewsAt") as max_renews_at
      FROM "UserSubscription"
      GROUP BY tier;
    `);

    console.log("USER_SUBSCRIPTION_AGGREGATE_SUMMARY:", JSON.stringify(subSummary, (key, value) =>
      typeof value === "bigint" ? value.toString() : value, 2));

    // Inspect AIUsageLog status breakdown
    const usageSummary = await prisma.$queryRawUnsafe(`
      SELECT
        feature,
        status,
        count(*) as count,
        sum("creditsUsed") as total_credits_used,
        min("createdAt") as min_created_at,
        max("createdAt") as max_created_at
      FROM "AIUsageLog"
      GROUP BY feature, status;
    `);

    console.log("AI_USAGE_LOG_SUMMARY:", JSON.stringify(usageSummary, (key, value) =>
      typeof value === "bigint" ? value.toString() : value, 2));

  } catch (err: any) {
    console.error("ROW_COUNT_INSPECTION_ERROR:", err.message);
  } finally {
    await prisma.$disconnect();
  }
}

main();
