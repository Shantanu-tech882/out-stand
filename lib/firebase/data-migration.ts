export const SOURCE_MODEL_NAMES = [
  "Profile",
  "Subject",
  "Topic",
  "StudyPreference",
  "StudyPlan",
  "StudyTask",
  "Note",
  "Quiz",
  "QuizQuestion",
  "QuizAttempt",
  "FlashcardDeck",
  "Flashcard",
  "GamificationProfile",
  "UserAchievement",
  "AICreditReservation",
  "UserSubscription",
  "AIModelRegistry",
  "AIUsageLog",
  "Payment",
] as const;

export const SOURCE_DATA_EXPORT_FORMAT = "smartstudy-supabase-data-export-v1";
export type SourceModelName = (typeof SOURCE_MODEL_NAMES)[number];
export type SourceRow = Record<string, unknown> & { id: string };
export type SourceRows = Record<SourceModelName, SourceRow[]>;

export interface CompleteSourceDataExport {
  format: typeof SOURCE_DATA_EXPORT_FORMAT;
  complete: true;
  totalCount: number;
  tableCounts: Record<SourceModelName, number>;
  tables: SourceRows;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const DIRECT_OWNER_MODELS: readonly SourceModelName[] = [
  "Profile",
  "Subject",
  "StudyPreference",
  "StudyPlan",
  "Note",
  "Quiz",
  "QuizAttempt",
  "FlashcardDeck",
  "GamificationProfile",
  "UserAchievement",
  "AICreditReservation",
  "UserSubscription",
  "AIUsageLog",
  "Payment",
];

const DERIVED_OWNER_RELATIONS = {
  Topic: { foreignKey: "subjectId", parentModel: "Subject" },
  StudyTask: { foreignKey: "planId", parentModel: "StudyPlan" },
  QuizQuestion: { foreignKey: "quizId", parentModel: "Quiz" },
  Flashcard: { foreignKey: "deckId", parentModel: "FlashcardDeck" },
} as const satisfies Partial<
  Record<SourceModelName, { foreignKey: string; parentModel: SourceModelName }>
>;

interface OwnerDisposition {
  sourceOwnerId: string | null;
  firebaseUid: string | null;
}

export interface DataMigrationCounts {
  source: number;
  importable: number;
  held: number;
}

export interface OwnerPartition {
  importable: SourceRows;
  held: SourceRows;
  counts: Record<SourceModelName, DataMigrationCounts>;
}

export class DataMigrationValidationError extends Error {
  readonly code: string;

  constructor(code: string) {
    super("Data migration validation failed: " + code + ".");
    this.name = "DataMigrationValidationError";
    this.code = code;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function emptyRows(): SourceRows {
  return Object.fromEntries(SOURCE_MODEL_NAMES.map((name) => [name, []])) as unknown as SourceRows;
}

function hasExactKeys(value: Record<string, unknown>, expectedKeys: readonly string[]): boolean {
  const actual = Object.keys(value).sort();
  const expected = [...expectedKeys].sort();
  return actual.length === expected.length && actual.every((key, index) => key === expected[index]);
}

function validateAndReadRows(value: unknown): SourceRows {
  if (!isRecord(value) ||
      value.format !== SOURCE_DATA_EXPORT_FORMAT ||
      value.complete !== true ||
      typeof value.totalCount !== "number" ||
      !Number.isSafeInteger(value.totalCount) ||
      !isRecord(value.tableCounts) ||
      !isRecord(value.tables)) {
    throw new DataMigrationValidationError("complete_source_export_manifest_required");
  }

  if (!hasExactKeys(value.tableCounts, SOURCE_MODEL_NAMES) ||
      !hasExactKeys(value.tables, SOURCE_MODEL_NAMES)) {
    throw new DataMigrationValidationError("source_model_manifest_mismatch");
  }

  const rows = emptyRows();
  let actualTotal = 0;
  for (const model of SOURCE_MODEL_NAMES) {
    const modelRows = value.tables[model];
    const declaredCount = value.tableCounts[model];
    if (!Array.isArray(modelRows)) {
      throw new DataMigrationValidationError("source_table_rows_invalid");
    }
    if (typeof declaredCount !== "number" || !Number.isSafeInteger(declaredCount) || declaredCount < 0) {
      throw new DataMigrationValidationError("source_table_count_invalid");
    }
    if (declaredCount !== modelRows.length) {
      throw new DataMigrationValidationError("source_table_count_mismatch");
    }
    actualTotal += declaredCount;

    const seenIds = new Set<string>();
    for (const candidate of modelRows) {
      if (!isRecord(candidate) || typeof candidate.id !== "string" || candidate.id.length === 0) {
        throw new DataMigrationValidationError("source_record_id_missing");
      }
      if (model !== "AIModelRegistry" && !UUID_PATTERN.test(candidate.id)) {
        throw new DataMigrationValidationError("source_record_id_not_uuid");
      }
      if (seenIds.has(candidate.id)) {
        throw new DataMigrationValidationError("duplicate_source_record_id");
      }
      seenIds.add(candidate.id);
      rows[model].push(candidate as SourceRow);
    }
  }
  if (actualTotal !== value.totalCount) {
    throw new DataMigrationValidationError("source_total_count_mismatch");
  }
  return rows;
}

/**
 * Partitions a complete, count-checked 19-table source export without mutating it.
 * UUID owner IDs import only when the same UID is present in the Firebase Auth
 * import set. Non-UUID owners stay held unless a separately verified mapping
 * explicitly maps them to an existing Firebase UID.
 */
export function partitionRowsByVerifiedOwner(
  sourceValue: unknown,
  firebaseUids: ReadonlySet<string>,
  verifiedOwnerMappings: ReadonlyMap<string, string> = new Map()
): OwnerPartition {
  const source = validateAndReadRows(sourceValue);
  const importable = emptyRows();
  const held = emptyRows();
  const dispositions = new Map<SourceModelName, Map<string, OwnerDisposition>>();

  const sourceOwnerIds = new Set<string>();
  for (const model of DIRECT_OWNER_MODELS) {
    for (const row of source[model]) {
      if (typeof row.userId === "string" && row.userId.length > 0) {
        sourceOwnerIds.add(row.userId);
      }
    }
  }

  for (const [sourceOwnerId, firebaseUid] of Array.from(verifiedOwnerMappings.entries())) {
    if (!sourceOwnerId || UUID_PATTERN.test(sourceOwnerId)) {
      throw new DataMigrationValidationError("only_non_uuid_owner_ids_may_be_explicitly_mapped");
    }
    if (!sourceOwnerIds.has(sourceOwnerId)) {
      throw new DataMigrationValidationError("owner_mapping_source_not_in_snapshot");
    }
    if (!firebaseUid || !firebaseUids.has(firebaseUid)) {
      throw new DataMigrationValidationError("owner_mapping_target_not_in_firebase_auth_import");
    }
  }

  const targetOwnerIds = new Map<string, string>();
  for (const sourceOwnerId of Array.from(sourceOwnerIds)) {
    const explicitUid = verifiedOwnerMappings.get(sourceOwnerId);
    const firebaseUid = explicitUid ??
      (UUID_PATTERN.test(sourceOwnerId) && firebaseUids.has(sourceOwnerId) ? sourceOwnerId : undefined);
    if (!firebaseUid) continue;
    const previousSourceOwnerId = targetOwnerIds.get(firebaseUid);
    if (previousSourceOwnerId && previousSourceOwnerId !== sourceOwnerId) {
      throw new DataMigrationValidationError("multiple_source_owners_map_to_one_firebase_uid");
    }
    targetOwnerIds.set(firebaseUid, sourceOwnerId);
  }

  const resolveOwner = (sourceOwnerId: unknown): OwnerDisposition => {
    if (typeof sourceOwnerId !== "string" || sourceOwnerId.length === 0) {
      return { sourceOwnerId: null, firebaseUid: null };
    }
    if (UUID_PATTERN.test(sourceOwnerId) && firebaseUids.has(sourceOwnerId)) {
      return { sourceOwnerId, firebaseUid: sourceOwnerId };
    }
    const mappedUid = verifiedOwnerMappings.get(sourceOwnerId);
    if (mappedUid && firebaseUids.has(mappedUid)) {
      return { sourceOwnerId, firebaseUid: mappedUid };
    }
    return { sourceOwnerId, firebaseUid: null };
  };

  for (const model of DIRECT_OWNER_MODELS) {
    const modelDispositions = new Map<string, OwnerDisposition>();
    dispositions.set(model, modelDispositions);
    for (const row of source[model]) {
      const owner = resolveOwner(row.userId);
      modelDispositions.set(row.id, owner);
      if (!owner.firebaseUid) {
        held[model].push(row);
      } else if (owner.firebaseUid === owner.sourceOwnerId) {
        importable[model].push(row);
      } else {
        importable[model].push({ ...row, userId: owner.firebaseUid });
      }
    }
  }

  for (const [model, relation] of Object.entries(DERIVED_OWNER_RELATIONS) as Array<
    [keyof typeof DERIVED_OWNER_RELATIONS, (typeof DERIVED_OWNER_RELATIONS)[keyof typeof DERIVED_OWNER_RELATIONS]]
  >) {
    const parentDispositions = dispositions.get(relation.parentModel);
    if (!parentDispositions) {
      throw new DataMigrationValidationError("owner_parent_not_classified");
    }
    const modelDispositions = new Map<string, OwnerDisposition>();
    dispositions.set(model, modelDispositions);

    for (const row of source[model]) {
      const parentId = row[relation.foreignKey];
      if (typeof parentId !== "string") {
        throw new DataMigrationValidationError("owned_child_parent_id_missing");
      }
      const parent = parentDispositions.get(parentId);
      if (!parent) {
        throw new DataMigrationValidationError("owned_child_parent_missing_from_snapshot");
      }
      modelDispositions.set(row.id, parent);
      (parent.firebaseUid ? importable[model] : held[model]).push(row);
    }
  }

  for (const row of source.AIModelRegistry) importable.AIModelRegistry.push(row);

  const sourceById = (model: SourceModelName) =>
    new Map(source[model].map((row) => [row.id, row] as const));
  const assertSameOwner = (
    childModel: SourceModelName,
    parentModel: SourceModelName,
    parentIdField: string,
    optional: boolean
  ) => {
    const parents = sourceById(parentModel);
    const childDispositions = dispositions.get(childModel);
    const parentDispositions = dispositions.get(parentModel);
    if (!childDispositions || !parentDispositions) {
      throw new DataMigrationValidationError("relationship_owner_not_classified");
    }
    for (const child of source[childModel]) {
      const parentId = child[parentIdField];
      if (optional && (parentId === null || parentId === undefined)) continue;
      if (typeof parentId !== "string") {
        throw new DataMigrationValidationError("relationship_parent_id_invalid");
      }
      const parent = parents.get(parentId);
      if (!parent) {
        throw new DataMigrationValidationError("relationship_parent_missing_from_snapshot");
      }
      const childOwner = childDispositions.get(child.id);
      const parentOwner = parentDispositions.get(parent.id);
      if (!childOwner || !parentOwner || childOwner.sourceOwnerId !== parentOwner.sourceOwnerId) {
        throw new DataMigrationValidationError("cross_owner_relationship_detected");
      }
      if (childOwner.firebaseUid !== parentOwner.firebaseUid) {
        throw new DataMigrationValidationError("relationship_owner_mapping_mismatch");
      }
    }
  };

  assertSameOwner("QuizAttempt", "Quiz", "quizId", false);
  assertSameOwner("AIUsageLog", "AICreditReservation", "reservationId", true);

  const counts = {} as Record<SourceModelName, DataMigrationCounts>;
  for (const model of SOURCE_MODEL_NAMES) {
    const sourceCount = source[model].length;
    const importableCount = importable[model].length;
    const heldCount = held[model].length;
    if (importableCount + heldCount !== sourceCount) {
      throw new DataMigrationValidationError("partition_row_count_mismatch_" + model);
    }
    counts[model] = { source: sourceCount, importable: importableCount, held: heldCount };
  }

  return { importable, held, counts };
}