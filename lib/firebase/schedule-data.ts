import {
  getMyStudyPreference,
  createMyStudyPreference,
  updateMyStudyPreference,
  type GetMyStudyPreferenceData,
  PreferredStudyPeriod,
} from "../../dataconnect-generated/admin";
import { getAuthenticatedUser } from "./auth-helper";
import {
  getFirebaseDataConnectContext,
  type FirebaseDataConnectContext,
} from "./data-connect";
import { toApiUuid } from "./subject-data";

export { PreferredStudyPeriod };

export type DataConnectStudyPreference =
  GetMyStudyPreferenceData["studyPreferences"][number];

export interface StudyPreferenceApiRecord {
  id?: string;
  userId?: string;
  weekdayMinutes: number;
  weekendMinutes: number;
  preferredPeriod: "MORNING" | "AFTERNOON" | "EVENING" | "NIGHT" | "FLEXIBLE";
  createdAt?: string;
  updatedAt?: string;
}

export const DEFAULT_STUDY_PREFERENCE: StudyPreferenceApiRecord = {
  weekdayMinutes: 60,
  weekendMinutes: 120,
  preferredPeriod: "FLEXIBLE",
};

export type ScheduleApiBackend =
  | {
      kind: "firebase";
      context: FirebaseDataConnectContext;
      userId: string;
    }
  | {
      kind: "prisma";
      context: null;
      userId: string;
    }
  | {
      kind: "unauthorized";
      context: null;
      userId: null;
    };

/**
 * SQL Connect remains opt-in until target data, timestamp semantics, and route
 * parity have passed their migration gates. An enabled path accepts Firebase
 * tokens only and never falls back to Supabase authentication.
 */
export function isFirebaseSqlConnectScheduleEnabled(): boolean {
  return process.env.FIREBASE_SQL_CONNECT_SCHEDULE_ENABLED === "true";
}

export async function resolveScheduleApiBackend(
  request?: Request
): Promise<ScheduleApiBackend> {
  if (isFirebaseSqlConnectScheduleEnabled()) {
    const context = await getFirebaseDataConnectContext(request);
    return context
      ? { kind: "firebase", context, userId: context.user.id }
      : { kind: "unauthorized", context: null, userId: null };
  }

  const { user } = await getAuthenticatedUser(request);
  return user
    ? { kind: "prisma", context: null, userId: user.id }
    : { kind: "unauthorized", context: null, userId: null };
}

export function mapStudyPreferenceDataConnectToApi(
  pref: DataConnectStudyPreference
): StudyPreferenceApiRecord {
  return {
    id: toApiUuid(pref.id),
    userId: pref.userId,
    weekdayMinutes: pref.weekdayMinutes,
    weekendMinutes: pref.weekendMinutes,
    preferredPeriod: pref.preferredPeriod,
    createdAt: pref.createdAt,
    updatedAt: pref.updatedAt,
  };
}

export async function getFirebaseStudyPreferenceForApi(
  context: FirebaseDataConnectContext
): Promise<StudyPreferenceApiRecord | null> {
  const response = await getMyStudyPreference(
    context.dataConnect,
    context.userOptions
  );
  const pref = response.data.studyPreferences[0];
  return pref ? mapStudyPreferenceDataConnectToApi(pref) : null;
}

export async function updateFirebaseStudyPreferenceForApi(
  context: FirebaseDataConnectContext,
  input: {
    weekdayMinutes: number;
    weekendMinutes: number;
    preferredPeriod: PreferredStudyPeriod;
  }
): Promise<StudyPreferenceApiRecord> {
  const updateRes = await updateMyStudyPreference(
    context.dataConnect,
    {
      weekdayMinutes: input.weekdayMinutes,
      weekendMinutes: input.weekendMinutes,
      preferredPeriod: input.preferredPeriod,
    },
    context.userOptions
  );

  // If no row exists yet for this user in Data Connect, create one (idempotent upsert)
  if (!updateRes.data.studyPreference_update) {
    await createMyStudyPreference(
      context.dataConnect,
      {
        weekdayMinutes: input.weekdayMinutes,
        weekendMinutes: input.weekendMinutes,
        preferredPeriod: input.preferredPeriod,
      },
      context.userOptions
    );
  }

  const fresh = await getFirebaseStudyPreferenceForApi(context);
  if (!fresh) {
    throw new Error("Failed to load study preference after upsert");
  }
  return fresh;
}
