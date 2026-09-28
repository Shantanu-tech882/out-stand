/**
 * lib/services/gamification.ts
 *
 * Server-side gamification database service.
 * Handles XP updates, streaks, levels, and user achievement persistence.
 * Imports pure constants from @smartstudy/shared.
 */

import { prisma } from "@/lib/db/prisma";
import { XP_REWARDS, ACHIEVEMENTS, type AchievementDefinition } from "@smartstudy/shared";

export { XP_REWARDS, ACHIEVEMENTS, type AchievementDefinition };

export async function getOrCreateGamificationProfile(userId: string) {
  try {
    let profile = await prisma.gamificationProfile.findUnique({
      where: { userId },
    });

    if (!profile) {
      profile = await prisma.gamificationProfile.create({
        data: {
          userId,
          xp: 0,
          level: 1,
          streakDays: 1,
          lastStudyDate: new Date(),
        },
      });
    }

    return profile;
  } catch {
    return {
      id: "fallback-gamification-id",
      userId,
      xp: 0,
      level: 1,
      streakDays: 1,
      lastStudyDate: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }
}

export async function addXpAndCheckAchievements(
  userId: string,
  xpAmount: number,
  triggerReason?: string
) {
  try {
    const profile = await getOrCreateGamificationProfile(userId);
    const now = new Date();
    const todayStr = now.toISOString().split("T")[0];
    const lastStudyStr = profile.lastStudyDate
      ? new Date(profile.lastStudyDate).toISOString().split("T")[0]
      : null;

    let newStreak = profile.streakDays;
    if (lastStudyStr !== todayStr) {
      const yesterday = new Date(now.getTime() - 86400000).toISOString().split("T")[0];
      if (lastStudyStr === yesterday) {
        newStreak += 1;
      } else if (lastStudyStr && lastStudyStr < yesterday) {
        newStreak = 1;
      } else if (!lastStudyStr) {
        newStreak = 1;
      }
    }

    const updatedXp = profile.xp + xpAmount;
    const updatedLevel = Math.floor(updatedXp / 100) + 1;

    let updatedProfile: any = {
      ...profile,
      xp: updatedXp,
      level: updatedLevel,
      streakDays: newStreak,
      lastStudyDate: now,
    };

    try {
      updatedProfile = await prisma.gamificationProfile.upsert({
        where: { userId },
        update: {
          xp: updatedXp,
          level: updatedLevel,
          streakDays: newStreak,
          lastStudyDate: now,
        },
        create: {
          userId,
          xp: updatedXp,
          level: updatedLevel,
          streakDays: newStreak,
          lastStudyDate: now,
        },
      });
    } catch {
      // In-memory fallback if DB tables are unavailable in offline environment
    }

    // Evaluate Achievements
    const unlockedKeys: string[] = [];

    if (triggerReason === "TASK_COMPLETED" || triggerReason === "FOCUS_SESSION") {
      unlockedKeys.push("FIRST_SESSION");
    }

    if (newStreak >= 3) unlockedKeys.push("STREAK_3");
    if (newStreak >= 7) unlockedKeys.push("STREAK_7");

    if (triggerReason === "TASK_COMPLETED") {
      try {
        const completedTasksCount = await prisma.studyTask.count({
          where: { plan: { userId }, completed: true },
        });
        if (completedTasksCount >= 10) unlockedKeys.push("TASKS_10");
      } catch {
        // Fallback
      }
    }

    if (triggerReason === "REVIEW_COMPLETED") {
      try {
        const reviewedTopicsCount = await prisma.topic.count({
          where: { subject: { userId }, reviewStage: { gte: 1 } },
        });
        if (reviewedTopicsCount >= 5) unlockedKeys.push("REVIEW_MASTER");
      } catch {
        // Fallback
      }
    }

    if (triggerReason === "FOCUS_SESSION") {
      unlockedKeys.push("FOCUS_MASTER");
    }

    if (triggerReason === "QUIZ_COMPLETED") {
      unlockedKeys.push("QUIZ_MASTER");
    }

    for (const key of unlockedKeys) {
      try {
        await prisma.userAchievement.upsert({
          where: { userId_achievementKey: { userId, achievementKey: key } },
          update: {},
          create: { userId, achievementKey: key },
        });
      } catch {
        // Fallback
      }
    }

    return updatedProfile;
  } catch {
    return {
      id: "fallback-gamification-id",
      userId,
      xp: xpAmount,
      level: 1,
      streakDays: 1,
      lastStudyDate: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }
}
