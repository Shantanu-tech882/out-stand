import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Prisma } from "@prisma/client";

const schema = readFileSync("dataconnect/schema/schema.gql", "utf8");
const lines = schema.split(/\r?\n/);
const objectBlocks = new Map<string, string[]>();
const enumBlocks = new Map<string, string[]>();
let currentKind: "type" | "enum" | undefined;
let currentName: string | undefined;
let currentBlock: string[] = [];

for (const line of lines) {
  const typeMatch = line.match(/^type\s+([A-Za-z][A-Za-z0-9]*)\b/);
  const enumMatch = line.match(/^enum\s+([A-Za-z][A-Za-z0-9]*)\b/);
  if (typeMatch || enumMatch) {
    currentKind = typeMatch ? "type" : "enum";
    currentName = (typeMatch ?? enumMatch)?.[1];
    currentBlock = [line];
  } else if (currentKind && currentName) {
    currentBlock.push(line);
  }

  if (currentKind && currentName && line.includes("}")) {
    const target = currentKind === "type" ? objectBlocks : enumBlocks;
    target.set(currentName, currentBlock);
    currentKind = undefined;
    currentName = undefined;
    currentBlock = [];
  }
}

const expectedModels = Prisma.dmmf.datamodel.models;
const expectedEnums = Prisma.dmmf.datamodel.enums;
assert.equal(objectBlocks.size, expectedModels.length, "SQL Connect model count must match Prisma.");
assert.equal(enumBlocks.size, expectedEnums.length, "SQL Connect enum count must match Prisma.");

const scalarTypeMap: Record<string, string> = {
  String: "String",
  Int: "Int",
  Float: "Float",
  Boolean: "Boolean",
  DateTime: "Timestamp",
  Json: "Any",
  BigInt: "Int64",
  Decimal: "Float",
};
const uuidTextFieldNames = new Set([
  "id", "subjectId", "planId", "topicId", "noteId", "quizId", "deckId", "reservationId", "sessionId",
]);

let mappedScalarCount = 0;
for (const model of expectedModels) {
  const block = objectBlocks.get(model.name);
  assert.ok(block, `Missing SQL Connect type ${model.name}.`);
  const body = block!.join("\n");
  const tableName = body.match(/@table\s*\(name:\s*"([^"]+)"\)/)?.[1];
  assert.equal(tableName, model.dbName ?? model.name, `${model.name} table name must preserve the source name.`);

  for (const field of model.fields) {
    if (field.kind !== "scalar" && field.kind !== "enum") continue;
    const fieldLine: string | undefined = block!.find((candidate: string) =>
      new RegExp(`^\\s+${field.name}:`).test(candidate)
    );
    assert.ok(fieldLine, `Missing SQL Connect field ${model.name}.${field.name}.`);

    const fieldMatch: RegExpMatchArray | null = fieldLine!.match(/^\s+([A-Za-z][A-Za-z0-9]*):\s+([A-Za-z][A-Za-z0-9]*)(!?)(.*)$/);
    assert.ok(fieldMatch, `Could not parse SQL Connect field ${model.name}.${field.name}.`);
    assert.equal(fieldMatch![1], field.name);
    const isUuidColumn = field.type === "String" && uuidTextFieldNames.has(field.name) &&
      !(model.name === "AIModelRegistry" && field.name === "id");
    const expectedType = field.kind === "enum"
      ? field.type
      : isUuidColumn ? "UUID" : scalarTypeMap[field.type];
    assert.equal(fieldMatch![2], expectedType, `Type mismatch for ${model.name}.${field.name}.`);
    assert.equal(fieldMatch![3] === "!", field.isRequired, `Nullability mismatch for ${model.name}.${field.name}.`);

    const sourceColumnName = field.dbName ?? field.name;
    const columnName: string | undefined = fieldLine!.match(/@col\s*\(name:\s*"([^"]+)"/)?.[1];
    assert.equal(columnName, sourceColumnName, `Column mapping mismatch for ${model.name}.${field.name}.`);
    mappedScalarCount += 1;
  }
}

for (const expected of expectedEnums) {
  const block = enumBlocks.get(expected.name);
  assert.ok(block, `Missing SQL Connect enum ${expected.name}.`);
  const actualValues = block!.slice(1, -1)
    .map((line) => line.trim())
    .filter((line) => /^[A-Za-z][A-Za-z0-9_]*$/.test(line));
  const expectedValues = expected.values.map((value) => value.dbName ?? value.name);
  assert.deepEqual(actualValues, expectedValues, `Enum values must match for ${expected.name}.`);
}

assert.equal(mappedScalarCount, 190, "Every current Prisma scalar column must be mapped explicitly.");
const indexDirectiveCount = (schema.match(/@index\b/g) ?? []).length;
const uniqueDirectiveCount = (schema.match(/@unique\b/g) ?? []).length;
assert.equal(indexDirectiveCount, 41, "SQL Connect must retain every non-unique source index shape.");
assert.equal(uniqueDirectiveCount, 8, "SQL Connect must retain every source unique index.");
assert.equal(indexDirectiveCount + uniqueDirectiveCount + expectedModels.length, 71,
  "Explicit indexes, unique indexes, and primary keys must match the live source index count.");
const operations = readFileSync("dataconnect/default/operations.gql", "utf8");
const ownerScopedReadOperations = [
  "GetMyQuizzes",
  "GetMyFlashcardDecks",
  "GetMyGamificationProfile",
  "GetMyAchievements",
  "GetMyCreditReservations",
  "GetMySubscription",
  "GetMyAIUsageLogs",
  "GetMyPayments",
];
for (const name of ownerScopedReadOperations) {
  const start = operations.indexOf(`query ${name}`);
  assert.notEqual(start, -1, `Missing SQL Connect query ${name}.`);
  const nextQuery = operations.indexOf("\nquery ", start + 1);
  const nextMutation = operations.indexOf("\nmutation ", start + 1);
  const ends = [nextQuery, nextMutation].filter((index) => index >= 0);
  const end = ends.length > 0 ? Math.min(...ends) : operations.length;
  const body = operations.slice(start, end);
  assert.match(body, /@auth\(level: USER\)/, `${name} must require Firebase authentication.`);
  assert.match(body, /eq_expr: "auth\.uid"/, `${name} must scope rows to the Firebase UID.`);
}
const availableModelsStart = operations.indexOf("query GetAvailableAIModels");
assert.notEqual(availableModelsStart, -1, "Missing SQL Connect query GetAvailableAIModels.");
const availableModelsEnd = operations.indexOf("\nquery ", availableModelsStart + 1);
const availableModelsBody = operations.slice(
  availableModelsStart,
  availableModelsEnd >= 0 ? availableModelsEnd : operations.length
);
assert.match(availableModelsBody, /@auth\(level: USER\)/, "The AI model catalog must require Firebase authentication.");
assert.match(availableModelsBody, /where: \{ available: \{ eq: true \} \}/, "Only enabled AI models may be queried.");

console.log(`PASS: ${expectedModels.length} models, ${expectedEnums.length} enums, ${mappedScalarCount} exact column mappings, 71 index definitions, and owner-scoped reads match the source contract.`);
