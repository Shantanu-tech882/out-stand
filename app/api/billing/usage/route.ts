import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { prisma } from "@/lib/prisma";
import { getUserSubscription } from "@/lib/ai/subscription-engine";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { user } = await getAuthenticatedUser(request);

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [subscription, logs, featureGroup, modelGroup] = await Promise.all([
      getUserSubscription(user.id, user.email, { isEmailVerified: user.emailVerified }),
      prisma.aIUsageLog.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
      prisma.aIUsageLog.groupBy({
        by: ["feature"],
        where: { userId: user.id, status: "SUCCESS" },
        _sum: { creditsUsed: true },
        _count: { id: true },
      }),
      prisma.aIUsageLog.groupBy({
        by: ["modelId"],
        where: { userId: user.id, status: "SUCCESS" },
        _sum: { creditsUsed: true },
        _count: { id: true },
      }),
    ]);

    const featureStats = featureGroup.map((f) => ({
      feature: f.feature,
      requestsCount: f._count.id,
      creditsUsed: f._sum.creditsUsed || 0,
    }));

    const modelStats = modelGroup.map((m) => ({
      modelId: m.modelId,
      requestsCount: m._count.id,
      creditsUsed: m._sum.creditsUsed || 0,
    }));

    return NextResponse.json({
      subscription,
      logs,
      featureStats,
      modelStats,
    });
  } catch (error) {
    console.error("Error fetching AI usage stats:", error);
    return NextResponse.json(
      { error: "Failed to fetch AI usage statistics." },
      { status: 500 }
    );
  }
}
