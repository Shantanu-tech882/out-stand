import assert from "node:assert/strict";
import {
  DataMigrationValidationError,
  partitionRowsByVerifiedOwner,
  SOURCE_DATA_EXPORT_FORMAT,
  SOURCE_MODEL_NAMES,
  type CompleteSourceDataExport,
  type SourceRows,
} from "../../lib/firebase/data-migration";

const uuid = (value: number) =>
  `00000000-0000-4000-8000-${String(value).padStart(12, "0")}`;

function emptyRows(): SourceRows {
  return Object.fromEntries(SOURCE_MODEL_NAMES.map((model) => [model, []])) as unknown as SourceRows;
}

function completeExport(tables: SourceRows): CompleteSourceDataExport {
  const tableCounts = Object.fromEntries(
    SOURCE_MODEL_NAMES.map((model) => [model, tables[model].length])
  ) as Record<(typeof SOURCE_MODEL_NAMES)[number], number>;
  const totalCount = SOURCE_MODEL_NAMES.reduce((total, model) => total + tableCounts[model], 0);
  return { format: SOURCE_DATA_EXPORT_FORMAT, complete: true, totalCount, tableCounts, tables };
}

function run(name: string, check: () => void): void {
  check();
  console.log("PASS: " + name);
}

const matchedUid = uuid(9001);
const secondMatchedUid = uuid(9002);
const mappedUid = uuid(9003);
const ownerA = "legacy-owner-A";
const ownerB = "legacy-owner-B";
const ownerC = "legacy-owner-C";
const ownerD = "legacy-owner-D";
const knownUids = new Set([matchedUid, secondMatchedUid, mappedUid]);

function populatedSnapshot(): CompleteSourceDataExport {
  const tables = emptyRows();
  tables.Profile.push({ id: uuid(1), userId: matchedUid, name: "Student", university: "Test" });
  tables.Subject.push({ id: uuid(2), userId: matchedUid, name: "Math" });
  tables.Topic.push({ id: uuid(3), subjectId: uuid(2), name: "Algebra" });
  tables.StudyPreference.push({ id: uuid(4), userId: matchedUid, weekdayMinutes: 60 });
  tables.StudyPlan.push({ id: uuid(5), userId: ownerA, version: 1 });
  tables.StudyTask.push({ id: uuid(6), planId: uuid(5), title: "Review" });
  tables.Note.push({ id: uuid(7), userId: ownerB, title: "Held note", content: "Keep" });
  tables.Quiz.push({ id: uuid(8), userId: matchedUid, title: "Quiz" });
  tables.QuizQuestion.push({ id: uuid(9), quizId: uuid(8), question: "Q?" });
  tables.QuizAttempt.push({ id: uuid(10), userId: matchedUid, quizId: uuid(8), score: 1 });
  tables.FlashcardDeck.push({ id: uuid(11), userId: ownerC, title: "Held deck" });
  tables.Flashcard.push({ id: uuid(12), deckId: uuid(11), front: "A", back: "B" });
  tables.GamificationProfile.push({ id: uuid(13), userId: secondMatchedUid, xp: 20 });
  tables.UserAchievement.push({ id: uuid(14), userId: matchedUid, achievementKey: "first" });
  tables.AICreditReservation.push({ id: uuid(15), userId: matchedUid, modelId: "m", feature: "quiz" });
  tables.UserSubscription.push({ id: uuid(16), userId: ownerD, tier: "FREE" });
  tables.AIModelRegistry.push({ id: "smartstudy-fast", provider: "internal" });
  tables.AIUsageLog.push({ id: uuid(17), userId: matchedUid, reservationId: uuid(15), creditsUsed: 1 });
  tables.Payment.push({ id: uuid(18), userId: matchedUid, amount: 100, status: "PAID" });
  return completeExport(tables);
}

run("requires a count-checked complete manifest before partitioning", () => {
  const source = populatedSnapshot();
  assert.throws(
    () => partitionRowsByVerifiedOwner({ ...source, complete: false }, knownUids),
    (error: unknown) => error instanceof DataMigrationValidationError &&
      error.code === "complete_source_export_manifest_required"
  );
  assert.throws(
    () => partitionRowsByVerifiedOwner(
      { ...source, totalCount: source.totalCount + 1 },
      knownUids
    ),
    (error: unknown) => error instanceof DataMigrationValidationError &&
      error.code === "source_total_count_mismatch"
  );
});

run("imports only exact Firebase UID matches and holds unresolved owners with owned descendants", () => {
  const source = populatedSnapshot();
  const before = structuredClone(source);
  const partition = partitionRowsByVerifiedOwner(source, knownUids);

  assert.deepEqual(partition.importable.Profile, source.tables.Profile);
  assert.deepEqual(partition.importable.Topic, source.tables.Topic);
  assert.deepEqual(partition.importable.QuizQuestion, source.tables.QuizQuestion);
  assert.deepEqual(partition.importable.AIModelRegistry, source.tables.AIModelRegistry);
  assert.deepEqual(partition.held.StudyPlan, source.tables.StudyPlan);
  assert.deepEqual(partition.held.StudyTask, source.tables.StudyTask);
  assert.deepEqual(partition.held.Note, source.tables.Note);
  assert.deepEqual(partition.held.FlashcardDeck, source.tables.FlashcardDeck);
  assert.deepEqual(partition.held.Flashcard, source.tables.Flashcard);
  assert.deepEqual(partition.held.UserSubscription, source.tables.UserSubscription);
  assert.deepEqual(source, before, "Partitioning must not mutate the source snapshot.");
  assert.deepEqual(partition.counts.StudyTask, { source: 1, importable: 0, held: 1 });
  assert.deepEqual(partition.counts.Flashcard, { source: 1, importable: 0, held: 1 });
});

run("requires an explicit verified mapping before a non-UUID owner can be imported", () => {
  const source = populatedSnapshot();
  const partition = partitionRowsByVerifiedOwner(
    source,
    knownUids,
    new Map([[ownerA, mappedUid]])
  );

  assert.equal(partition.importable.StudyPlan[0]?.userId, mappedUid);
  assert.deepEqual(partition.importable.StudyTask, source.tables.StudyTask);
  assert.equal(partition.held.StudyPlan.length, 0);
  assert.equal(source.tables.StudyPlan[0]?.userId, ownerA, "The input snapshot remains unchanged.");
});

run("rejects cross-owner quiz attempts before producing an import plan", () => {
  const source = populatedSnapshot();
  source.tables.QuizAttempt[0]!.userId = secondMatchedUid;
  assert.throws(
    () => partitionRowsByVerifiedOwner(source, knownUids),
    (error: unknown) => error instanceof DataMigrationValidationError &&
      error.code === "cross_owner_relationship_detected"
  );
});

run("rejects relationships whose parent is absent from the complete source snapshot", () => {
  const source = populatedSnapshot();
  source.tables.StudyTask[0]!.planId = uuid(9999);
  assert.throws(
    () => partitionRowsByVerifiedOwner(source, knownUids),
    (error: unknown) => error instanceof DataMigrationValidationError &&
      error.code === "owned_child_parent_missing_from_snapshot"
  );
});

run("rejects stale mappings and attempts to merge separate source owners", () => {
  const source = populatedSnapshot();
  assert.throws(
    () => partitionRowsByVerifiedOwner(source, knownUids, new Map([["missing-owner", mappedUid]])),
    (error: unknown) => error instanceof DataMigrationValidationError &&
      error.code === "owner_mapping_source_not_in_snapshot"
  );
  assert.throws(
    () => partitionRowsByVerifiedOwner(source, knownUids, new Map([[ownerA, matchedUid]])),
    (error: unknown) => error instanceof DataMigrationValidationError &&
      error.code === "multiple_source_owners_map_to_one_firebase_uid"
  );
  assert.throws(
    () => partitionRowsByVerifiedOwner(
      source,
      knownUids,
      new Map([[ownerA, mappedUid], [ownerB, mappedUid]])
    ),
    (error: unknown) => error instanceof DataMigrationValidationError &&
      error.code === "multiple_source_owners_map_to_one_firebase_uid"
  );
  assert.throws(
    () => partitionRowsByVerifiedOwner(source, knownUids, new Map([[ownerA, uuid(9010)]])),
    (error: unknown) => error instanceof DataMigrationValidationError &&
      error.code === "owner_mapping_target_not_in_firebase_auth_import"
  );
});

run("rejects malformed row IDs without printing source record values", () => {
  const source = populatedSnapshot();
  source.tables.Profile[0]!.id = "sensitive-owner-record";
  assert.throws(
    () => partitionRowsByVerifiedOwner(source, knownUids),
    (error: unknown) => error instanceof DataMigrationValidationError &&
      error.code === "source_record_id_not_uuid" &&
      !error.message.includes("sensitive-owner-record")
  );
});

console.log("\n7 data migration partition tests passed.");
