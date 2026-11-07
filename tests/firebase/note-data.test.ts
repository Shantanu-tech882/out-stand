import assert from "node:assert/strict";
import {
  isFirebaseSqlConnectNotesEnabled,
  mapNoteDataConnectToApi,
} from "../../lib/firebase/note-data";
import { toApiUuid, toDataConnectUuid } from "../../lib/firebase/subject-data";

const uuid = "12345678-90ab-cdef-1234-567890abcdef";
const compactUuid = "1234567890abcdef1234567890abcdef";
assert.equal(toDataConnectUuid(uuid), compactUuid);
assert.equal(toApiUuid(compactUuid), uuid);

const previousFlag = process.env.FIREBASE_SQL_CONNECT_NOTES_ENABLED;
try {
  delete process.env.FIREBASE_SQL_CONNECT_NOTES_ENABLED;
  assert.equal(isFirebaseSqlConnectNotesEnabled(), false);
  process.env.FIREBASE_SQL_CONNECT_NOTES_ENABLED = "true";
  assert.equal(isFirebaseSqlConnectNotesEnabled(), true);
  process.env.FIREBASE_SQL_CONNECT_NOTES_ENABLED = "TRUE";
  assert.equal(isFirebaseSqlConnectNotesEnabled(), false);
} finally {
  if (previousFlag === undefined) {
    delete process.env.FIREBASE_SQL_CONNECT_NOTES_ENABLED;
  } else {
    process.env.FIREBASE_SQL_CONNECT_NOTES_ENABLED = previousFlag;
  }
}

const userId = "unchanged-firebase-uid";
const dataConnectNote = {
  id: compactUuid,
  userId,
  subjectId: compactUuid,
  topicId: null,
  title: "Notes",
  content: "Content",
  summary: null,
  keyConcepts: null,
  createdAt: "2026-10-16T00:00:00.000Z",
  updatedAt: "2026-10-16T00:00:00.000Z",
} as unknown as Parameters<typeof mapNoteDataConnectToApi>[0];
const mapped = mapNoteDataConnectToApi(dataConnectNote);
assert.equal(mapped.id, uuid);
assert.equal(mapped.subjectId, uuid);
assert.equal(mapped.topicId, null);
assert.equal(mapped.userId, userId);

console.log("PASS: Notes API migration gate, UUID format, and nullable relationship mapping.");