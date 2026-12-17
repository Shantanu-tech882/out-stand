import { apiClient } from "../lib/api/client";

export interface GamificationProfile {
  xp: number;
  level: number;
  streakDays: number;
}

export interface Achievement {
  key: string;
  name: string;
  description: string;
  unlocked: boolean;
  unlockedAt: string | null;
  [key: string]: unknown;
}

export interface GamificationData {
  profile: GamificationProfile;
  achievements: Achievement[];
}

export const gamificationService = {
  async getGamification(): Promise<GamificationData> {
    const response = await apiClient.get<GamificationData>(
      "/api/gamification"
    );

    if (!response) {
      throw new Error("Failed to fetch gamification data");
    }

    return response;
  },
};
