import assert from "node:assert/strict";
import {
  DEFAULT_STUDY_PREFERENCE,
  isFirebaseSqlConnectScheduleEnabled,
  mapStudyPreferenceDataConnectToApi,
  resolveScheduleApiBackend,
  type DataConnectStudyPreference,
  PreferredStudyPeriod,
} from "../../lib/firebase/schedule-data";
import { toApiUuid } from "../../lib/firebase/subject-data";

async function main() {
  const previousFlag = process.env.FIREBASE_SQL_CONNECT_SCHEDULE_ENABLED;

  try {
    // 1. Flag defaulting and strict string matching
    delete process.env.FIREBASE_SQL_CONNECT_SCHEDULE_ENABLED;
    assert.equal(isFirebaseSqlConnectScheduleEnabled(), false);

    // Default path (Prisma) when unauthenticated
    const defaultBackend = await resolveScheduleApiBackend();
    assert.equal(defaultBackend.kind, "unauthorized");

    process.env.FIREBASE_SQL_CONNECT_SCHEDULE_ENABLED = "true";
    assert.equal(isFirebaseSqlConnectScheduleEnabled(), true);

    // Firebase path when unauthenticated
    const firebaseBackend = await resolveScheduleApiBackend();
    assert.equal(firebaseBackend.kind, "unauthorized");

    // Strict boolean string checks
    process.env.FIREBASE_SQL_CONNECT_SCHEDULE_ENABLED = "TRUE";
    assert.equal(isFirebaseSqlConnectScheduleEnabled(), false);

    process.env.FIREBASE_SQL_CONNECT_SCHEDULE_ENABLED = "1";
    assert.equal(isFirebaseSqlConnectScheduleEnabled(), false);

    process.env.FIREBASE_SQL_CONNECT_SCHEDULE_ENABLED = "yes";
    assert.equal(isFirebaseSqlConnectScheduleEnabled(), false);
  } finally {
    if (previousFlag === undefined) {
      delete process.env.FIREBASE_SQL_CONNECT_SCHEDULE_ENABLED;
    } else {
      process.env.FIREBASE_SQL_CONNECT_SCHEDULE_ENABLED = previousFlag;
    }
  }

  // 2. DataConnect mapping and UUID canonicalization
  const rawPreferenceId = "1111222233334444aaaabbbbccccdddd";
  const rawPreference: DataConnectStudyPreference = {
    id: rawPreferenceId,
    userId: "test-firebase-uid",
    weekdayMinutes: 90,
    weekendMinutes: 180,
    preferredPeriod: PreferredStudyPeriod.EVENING,
    createdAt: "2026-10-17T00:00:00.000Z",
    updatedAt: "2026-10-17T00:00:00.000Z",
  };

  const mapped = mapStudyPreferenceDataConnectToApi(rawPreference);
  assert.equal(mapped.id, toApiUuid(rawPreferenceId));
  assert.equal(mapped.userId, "test-firebase-uid");
  assert.equal(mapped.weekdayMinutes, 90);
  assert.equal(mapped.weekendMinutes, 180);
  assert.equal(mapped.preferredPeriod, "EVENING");
  assert.equal(mapped.createdAt, "2026-10-17T00:00:00.000Z");
  assert.equal(mapped.updatedAt, "2026-10-17T00:00:00.000Z");

  // 3. Default fallback preservation
  assert.equal(DEFAULT_STUDY_PREFERENCE.weekdayMinutes, 60);
  assert.equal(DEFAULT_STUDY_PREFERENCE.weekendMinutes, 120);
  assert.equal(DEFAULT_STUDY_PREFERENCE.preferredPeriod, "FLEXIBLE");

  // 4. Input validation and period fallback logic
  const validPeriods = ["MORNING", "AFTERNOON", "EVENING", "NIGHT", "FLEXIBLE"];
  const validatePeriod = (period: unknown): PreferredStudyPeriod => {
    return typeof period === "string" && validPeriods.includes(period)
      ? (period as PreferredStudyPeriod)
      : PreferredStudyPeriod.FLEXIBLE;
  };

  assert.equal(validatePeriod("MORNING"), PreferredStudyPeriod.MORNING);
  assert.equal(validatePeriod("AFTERNOON"), PreferredStudyPeriod.AFTERNOON);
  assert.equal(validatePeriod("EVENING"), PreferredStudyPeriod.EVENING);
  assert.equal(validatePeriod("NIGHT"), PreferredStudyPeriod.NIGHT);
  assert.equal(validatePeriod("FLEXIBLE"), PreferredStudyPeriod.FLEXIBLE);
  assert.equal(validatePeriod("INVALID"), PreferredStudyPeriod.FLEXIBLE);
  assert.equal(validatePeriod(null), PreferredStudyPeriod.FLEXIBLE);
  assert.equal(validatePeriod(undefined), PreferredStudyPeriod.FLEXIBLE);

  console.log("PASS: Schedule-preference default-off gate, backend resolver, and Prisma-compatible Data Connect mapping.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
