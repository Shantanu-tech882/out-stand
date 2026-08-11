import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { getOrCreateGamificationProfile, ACHIEVEMENTS } from "@/lib/gamification";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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
