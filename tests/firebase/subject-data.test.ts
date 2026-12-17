import assert from "node:assert/strict";
import {
  isFirebaseSqlConnectSubjectsEnabled,
  mapSubjectDataConnectToApi,
  toApiUuid,
  toDataConnectUuid,
  type SubjectApiRecord,
} from "../../lib/firebase/subject-data";

const uuid = "12345678-90ab-cdef-1234-567890abcdef";
const compactUuid = "1234567890abcdef1234567890abcdef";

assert.equal(toDataConnectUuid(uuid), compactUuid);
assert.equal(toDataConnectUuid(compactUuid.toUpperCase()), compactUuid);
assert.equal(toDataConnectUuid("not-a-uuid"), null);
assert.equal(toApiUuid(compactUuid), uuid);
assert.equal(toApiUuid(uuid), uuid);
assert.equal(toApiUuid("not-a-uuid"), "not-a-uuid");

const userId = "1234567890abcdef1234567890abcdef";
const dataConnectSubject = {
  id: compactUuid,
  userId,
  name: "Math",
  examDate: "2027-06-01T00:00:00.000Z",
  createdAt: "2026-10-16T00:00:00.000Z",
  updatedAt: "2026-10-16T00:00:00.000Z",
  topics: [
    {
      id: "abcdefabcdefabcdefabcdefabcdefab",
      subjectId: compactUuid,
      name: "Algebra",
      confidence: 3,
      status: "PENDING",
      reviewStage: 0,
      lastReviewedAt: null,
      nextReviewAt: null,
      createdAt: "2026-10-16T00:00:00.000Z",
      updatedAt: "2026-10-16T00:00:00.000Z",
    },
  ],
} as unknown as Parameters<typeof mapSubjectDataConnectToApi>[0];

const mapped = mapSubjectDataConnectToApi(dataConnectSubject) as SubjectApiRecord;
assert.equal(mapped.id, uuid);
assert.equal(mapped.userId, userId, "Firebase owner IDs must remain byte-for-byte unchanged.");
assert.equal(mapped.topics[0]?.id, "abcdefab-cdef-abcd-efab-cdefabcdefab");
assert.equal(mapped.topics[0]?.subjectId, uuid);

const previousFlag = process.env.FIREBASE_SQL_CONNECT_SUBJECTS_ENABLED;
try {
  delete process.env.FIREBASE_SQL_CONNECT_SUBJECTS_ENABLED;
  assert.equal(isFirebaseSqlConnectSubjectsEnabled(), false);
  process.env.FIREBASE_SQL_CONNECT_SUBJECTS_ENABLED = "true";
  assert.equal(isFirebaseSqlConnectSubjectsEnabled(), true);
  process.env.FIREBASE_SQL_CONNECT_SUBJECTS_ENABLED = "TRUE";
  assert.equal(isFirebaseSqlConnectSubjectsEnabled(), false);
} finally {
  if (previousFlag === undefined) {
    delete process.env.FIREBASE_SQL_CONNECT_SUBJECTS_ENABLED;
  } else {
    process.env.FIREBASE_SQL_CONNECT_SUBJECTS_ENABLED = previousFlag;
  }
}

console.log("PASS: Subject API UUID compatibility and default-off SQL Connect gate.");