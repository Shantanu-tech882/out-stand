import {
  adminCreateUserAchievement,
  adminCreateUserGamificationProfile,
  adminDeleteUserAchievement,
  adminDeleteUserGamificationProfile,
  adminUpdateUserGamificationProfile,
} from "../../dataconnect-generated/admin";
import type { FirebaseDataConnectContext } from "./data-connect";

export interface FirebaseGamificationProfileValues {
  xp: number;
  level: number;
  streakDays: number;
  lastStudyDate: string | null;
}

/**
 * Gamification writes use NO_ACCESS operations. This module accepts only a
 * verified Firebase context and derives the owner UID from that context; it
 * never accepts a caller-supplied user ID. Do not call these from client code.
 */
export async function createFirebaseGamificationProfileForApi(
  context: FirebaseDataConnectContext,
  values: FirebaseGamificationProfileValues
): Promise<void> {
  await adminCreateUserGamificationProfile(context.dataConnect, {
    userId: context.user.id,
    ...values,
  });
}

export async function updateFirebaseGamificationProfileForApi(
  context: FirebaseDataConnectContext,
  values: FirebaseGamificationProfileValues
): Promise<void> {
  await adminUpdateUserGamificationProfile(context.dataConnect, {
    userId: context.user.id,
    ...values,
  });
}

export async function deleteFirebaseGamificationProfileForApi(
  context: FirebaseDataConnectContext
): Promise<void> {
  await adminDeleteUserGamificationProfile(context.dataConnect, {
    userId: context.user.id,
  });
}

export async function createFirebaseAchievementForApi(
  context: FirebaseDataConnectContext,
  achievementKey: string
): Promise<void> {
  await adminCreateUserAchievement(context.dataConnect, {
    userId: context.user.id,
    achievementKey,
  });
}

export async function deleteFirebaseAchievementForApi(
  context: FirebaseDataConnectContext,
  achievementKey: string
): Promise<void> {
  await adminDeleteUserAchievement(context.dataConnect, {
    userId: context.user.id,
    achievementKey,
  });
}