import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { prisma } from "@/lib/prisma";
import { getOrCreateGamificationProfile, ACHIEVEMENTS } from "@/lib/gamification";
import {
  checkRateLimit,
  createRateLimitResponse,
  RATE_LIMIT_POLICIES,
} from "@/lib/rate-limiter";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { user } = await getAuthenticatedUser(request);

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rateLimit = await checkRateLimit(
      `user:${user.id}:read:gamification`,
      RATE_LIMIT_POLICIES.API_READ
    );
    if (!rateLimit.allowed) {
      return createRateLimitResponse(rateLimit);
    }

    const profile = await getOrCreateGamificationProfile(user.id);
    const userAchievements = await prisma.userAchievement.findMany({
      where: { userId: user.id },
    });

    const unlockedKeys = new Set(userAchievements.map((a) => a.achievementKey));

    const achievementsList = ACHIEVEMENTS.map((a) => ({
      ...a,
      unlocked: unlockedKeys.has(a.key),
      unlockedAt: userAchievements.find((ua) => ua.achievementKey === a.key)?.unlockedAt || null,
    }));

    return NextResponse.json({
      profile: {
        xp: profile.xp,
        level: profile.level,
        streakDays: profile.streakDays,
      },
      achievements: achievementsList,
    });
  } catch (error) {
    console.error("Error fetching gamification data:", error);
    return NextResponse.json(
      { error: "Failed to fetch gamification profile." },
      { status: 500 }
    );
  }
}
