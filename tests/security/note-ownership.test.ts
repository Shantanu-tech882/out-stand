/**
 * tests/security/note-ownership.test.ts
 *
 * Security Regression Test Suite: Note Relationship Ownership Validation
 *
 * Verifies that:
 * 1. Unauthenticated requests to POST /api/notes and PATCH /api/notes/[id] are rejected with 401.
 * 2. Missing title in POST /api/notes is rejected with 400.
 * 3. Valid note creation without relationships persists cleanly.
 * 4. Attempting to link a subject owned by another user (foreign subjectId) is rejected with 404.
 * 5. Attempting to link a topic owned by another user (foreign topicId) is rejected with 404.
 * 6. Attempting to link a topic that belongs to a different subject than subjectId is rejected with 400.
 * 7. Legitimate note creation with matching user-owned subject and topic succeeds.
 * 8. Updating a note (PATCH) to reference a foreign subject is rejected with 404.
 * 9. Updating a note (PATCH) to reference a foreign topic is rejected with 404.
 * 10. Updating a note (PATCH) to reference a conflicting topic/subject pair is rejected with 400.
 * 11. Legitimate note update (PATCH) with valid subject and topic succeeds.
 * 12. Explicitly clearing/unsetting subjectId (subjectId: null) succeeds.
 */

import assert from "node:assert/strict";
import { POST as createNote } from "../../app/api/notes/route";
import { PATCH as updateNote } from "../../app/api/notes/[id]/route";
import { prisma } from "../../lib/prisma";

let passedTests = 0;
let totalTests = 0;

async function runTest(name: string, fn: () => void | Promise<void>): Promise<void> {
  totalTests++;
  try {
    await fn();
    console.log(`  ✓ PASS: ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`  ✗ FAIL: ${name}`);
    console.error(err);
    throw err;
  }
}

// Mock auth helper options to simulate authenticated users without live credentials
function createAuthOptions(userId: string) {
  return {
    authOptions: {
      verifyFirebaseIdToken: async () => ({
        uid: userId,
        email: `${userId}@test.smartstudy.ai`,
      }),
    },
  };
}

function createMockRequest(url: string, method: string, body?: Record<string, unknown>, userId?: string): Request {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (userId) {
    // Generate valid 3-part mock JWT that inspectJwtIssuer identifies as Firebase
    const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
    const payload = Buffer.from(
      JSON.stringify({
        iss: "https://securetoken.google.com/smartstudy-ai",
        aud: "smartstudy-ai",
        sub: userId,
      })
    ).toString("base64url");
    headers["Authorization"] = `Bearer ${header}.${payload}.mock_sig`;
  }

  return new Request(url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
}

async function runAllTests(): Promise<void> {
  console.log("\n========================================================");
  console.log("NOTE RELATIONSHIP OWNERSHIP SECURITY TESTS");
  console.log("========================================================\n");

  const USER_ALICE = "user_alice_111";
  const USER_BOB = "user_bob_222";

  // Test fixtures
  const ALICE_SUBJECT_MATH = { id: "subj_math_alice", userId: USER_ALICE, name: "Math" };
  const ALICE_SUBJECT_SCIENCE = { id: "subj_sci_alice", userId: USER_ALICE, name: "Science" };
  const BOB_SUBJECT_HISTORY = { id: "subj_hist_bob", userId: USER_BOB, name: "History" };

  const ALICE_TOPIC_ALGEBRA = { id: "topic_alg_alice", subjectId: "subj_math_alice", name: "Algebra" };
  const ALICE_TOPIC_PHYSICS = { id: "topic_phys_alice", subjectId: "subj_sci_alice", name: "Physics" };
  const BOB_TOPIC_ROMAN = { id: "topic_rom_bob", subjectId: "subj_hist_bob", name: "Rome" };

  const ALICE_EXISTING_NOTE = {
    id: "note_alice_01",
    userId: USER_ALICE,
    title: "My Calculus Notes",
    content: "Derivatives",
    subjectId: "subj_math_alice",
    topicId: "topic_alg_alice",
    summary: null,
    keyConcepts: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  // Preserve original prisma methods
  const originalSubjectFindFirst = prisma.subject.findFirst;
  const originalTopicFindFirst = prisma.topic.findFirst;
  const originalNoteFindFirst = prisma.note.findFirst;
  const originalNoteCreate = prisma.note.create;
  const originalNoteUpdate = prisma.note.update;

  try {
    // Stub Prisma operations with isolated in-memory fixture lookup
    (prisma.subject as any).findFirst = async (args: any) => {
      const { id, userId } = args.where;
      const subjects = [ALICE_SUBJECT_MATH, ALICE_SUBJECT_SCIENCE, BOB_SUBJECT_HISTORY];
      return subjects.find((s) => s.id === id && s.userId === userId) ?? null;
    };

    (prisma.topic as any).findFirst = async (args: any) => {
      const { id, subject } = args.where;
      const topics = [
        { ...ALICE_TOPIC_ALGEBRA, subject: ALICE_SUBJECT_MATH },
        { ...ALICE_TOPIC_PHYSICS, subject: ALICE_SUBJECT_SCIENCE },
        { ...BOB_TOPIC_ROMAN, subject: BOB_SUBJECT_HISTORY },
      ];
      return topics.find((t) => t.id === id && t.subject.userId === subject?.userId) ?? null;
    };

    (prisma.note as any).findFirst = async (args: any) => {
      const { id, userId } = args.where;
      if (id === ALICE_EXISTING_NOTE.id && userId === ALICE_EXISTING_NOTE.userId) {
        return ALICE_EXISTING_NOTE;
      }
      return null;
    };

    (prisma.note as any).create = async (args: any) => {
      return {
        id: "note_created_" + Date.now(),
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
    };

    (prisma.note as any).update = async (args: any) => {
      return {
        ...ALICE_EXISTING_NOTE,
        ...args.data,
        updatedAt: new Date(),
      };
    };

    // -------------------------------------------------------------------------
    // GROUP 1: Authentication & Input Validation
    // -------------------------------------------------------------------------
    console.log("[Group 1] Authentication & Input Validation:");

    await runTest("1.1 POST /api/notes rejects unauthenticated requests with 401", async () => {
      const req = createMockRequest("http://localhost:3000/api/notes", "POST", { title: "Test" });
      const res = await createNote(req);
      assert.strictEqual(res.status, 401);
    });

    await runTest("1.2 PATCH /api/notes/[id] rejects unauthenticated requests with 401", async () => {
      const req = createMockRequest("http://localhost:3000/api/notes/note_1", "PATCH", { title: "Updated" });
      const res = await updateNote(req, { params: Promise.resolve({ id: "note_1" }) });
      assert.strictEqual(res.status, 401);
    });

    await runTest("1.3 POST /api/notes rejects missing or empty title with 400", async () => {
      const req = createMockRequest("http://localhost:3000/api/notes", "POST", { title: "   " }, USER_ALICE);
      const res = await createNote(req, createAuthOptions(USER_ALICE));
      assert.strictEqual(res.status, 400);
      const body = await res.json();
      assert.strictEqual(body.error, "Note title is required");
    });

    // -------------------------------------------------------------------------
    // GROUP 2: Note Creation Ownership Checks (POST)
    // -------------------------------------------------------------------------
    console.log("\n[Group 2] POST /api/notes Ownership Boundaries:");

    await runTest("2.1 Creating note without subjectId/topicId succeeds", async () => {
      const req = createMockRequest(
        "http://localhost:3000/api/notes",
        "POST",
        { title: "Standalone Note", content: "No subject" },
        USER_ALICE
      );
      const res = await createNote(req, createAuthOptions(USER_ALICE));
      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.title, "Standalone Note");
      assert.strictEqual(body.subjectId, null);
      assert.strictEqual(body.topicId, null);
    });

    await runTest("2.2 Creating note with foreign subjectId (owned by Bob) is rejected with 404", async () => {
      const req = createMockRequest(
        "http://localhost:3000/api/notes",
        "POST",
        { title: "Infiltrate Bob Subject", subjectId: BOB_SUBJECT_HISTORY.id },
        USER_ALICE
      );
      const res = await createNote(req, createAuthOptions(USER_ALICE));
      assert.strictEqual(res.status, 404);
      const body = await res.json();
      assert.strictEqual(body.error, "Subject not found or access denied.");
    });

    await runTest("2.3 Creating note with foreign topicId (owned by Bob) is rejected with 404", async () => {
      const req = createMockRequest(
        "http://localhost:3000/api/notes",
        "POST",
        { title: "Infiltrate Bob Topic", topicId: BOB_TOPIC_ROMAN.id },
        USER_ALICE
      );
      const res = await createNote(req, createAuthOptions(USER_ALICE));
      assert.strictEqual(res.status, 404);
      const body = await res.json();
      assert.strictEqual(body.error, "Topic not found or access denied.");
    });

    await runTest("2.4 Creating note with topic that does not belong to subjectId is rejected with 400", async () => {
      // Alice owns Math and Science. But Algebra belongs to Math, not Science!
      const req = createMockRequest(
        "http://localhost:3000/api/notes",
        "POST",
        {
          title: "Conflicting Subject and Topic",
          subjectId: ALICE_SUBJECT_SCIENCE.id,
          topicId: ALICE_TOPIC_ALGEBRA.id,
        },
        USER_ALICE
      );
      const res = await createNote(req, createAuthOptions(USER_ALICE));
      assert.strictEqual(res.status, 400);
      const body = await res.json();
      assert.strictEqual(body.error, "Topic does not belong to the specified subject.");
    });

    await runTest("2.5 Creating note with matching user-owned subject and topic succeeds", async () => {
      const req = createMockRequest(
        "http://localhost:3000/api/notes",
        "POST",
        {
          title: "Valid Math Note",
          content: "Algebra formulas",
          subjectId: ALICE_SUBJECT_MATH.id,
          topicId: ALICE_TOPIC_ALGEBRA.id,
        },
        USER_ALICE
      );
      const res = await createNote(req, createAuthOptions(USER_ALICE));
      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.subjectId, ALICE_SUBJECT_MATH.id);
      assert.strictEqual(body.topicId, ALICE_TOPIC_ALGEBRA.id);
    });

    // -------------------------------------------------------------------------
    // GROUP 3: Note Update Ownership Checks (PATCH)
    // -------------------------------------------------------------------------
    console.log("\n[Group 3] PATCH /api/notes/[id] Ownership Boundaries:");

    await runTest("3.1 Updating non-existent or other user's note returns 404", async () => {
      const req = createMockRequest(
        "http://localhost:3000/api/notes/non_existent",
        "PATCH",
        { title: "New Title" },
        USER_ALICE
      );
      const res = await updateNote(req, { params: Promise.resolve({ id: "non_existent" }) }, createAuthOptions(USER_ALICE));
      assert.strictEqual(res.status, 404);
      const body = await res.json();
      assert.strictEqual(body.error, "Note not found");
    });

    await runTest("3.2 Updating note with foreign subjectId returns 404", async () => {
      const req = createMockRequest(
        `http://localhost:3000/api/notes/${ALICE_EXISTING_NOTE.id}`,
        "PATCH",
        { subjectId: BOB_SUBJECT_HISTORY.id },
        USER_ALICE
      );
      const res = await updateNote(
        req,
        { params: Promise.resolve({ id: ALICE_EXISTING_NOTE.id }) },
        createAuthOptions(USER_ALICE)
      );
      assert.strictEqual(res.status, 404);
      const body = await res.json();
      assert.strictEqual(body.error, "Subject not found or access denied.");
    });

    await runTest("3.3 Updating note with foreign topicId returns 404", async () => {
      const req = createMockRequest(
        `http://localhost:3000/api/notes/${ALICE_EXISTING_NOTE.id}`,
        "PATCH",
        { topicId: BOB_TOPIC_ROMAN.id },
        USER_ALICE
      );
      const res = await updateNote(
        req,
        { params: Promise.resolve({ id: ALICE_EXISTING_NOTE.id }) },
        createAuthOptions(USER_ALICE)
      );
      assert.strictEqual(res.status, 404);
      const body = await res.json();
      assert.strictEqual(body.error, "Topic not found or access denied.");
    });

    await runTest("3.4 Updating note with topic that does not match updated subject returns 400", async () => {
      // Existing note is Math/Algebra. User updates subject to Science while keeping Algebra!
      const req = createMockRequest(
        `http://localhost:3000/api/notes/${ALICE_EXISTING_NOTE.id}`,
        "PATCH",
        { subjectId: ALICE_SUBJECT_SCIENCE.id },
        USER_ALICE
      );
      const res = await updateNote(
        req,
        { params: Promise.resolve({ id: ALICE_EXISTING_NOTE.id }) },
        createAuthOptions(USER_ALICE)
      );
      assert.strictEqual(res.status, 400);
      const body = await res.json();
      assert.strictEqual(body.error, "Topic does not belong to the specified subject.");
    });

    await runTest("3.5 Updating note with matching user-owned subject and topic succeeds", async () => {
      const req = createMockRequest(
        `http://localhost:3000/api/notes/${ALICE_EXISTING_NOTE.id}`,
        "PATCH",
        {
          subjectId: ALICE_SUBJECT_SCIENCE.id,
          topicId: ALICE_TOPIC_PHYSICS.id,
          title: "Switched to Physics",
        },
        USER_ALICE
      );
      const res = await updateNote(
        req,
        { params: Promise.resolve({ id: ALICE_EXISTING_NOTE.id }) },
        createAuthOptions(USER_ALICE)
      );
      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.subjectId, ALICE_SUBJECT_SCIENCE.id);
      assert.strictEqual(body.topicId, ALICE_TOPIC_PHYSICS.id);
    });

    await runTest("3.6 Updating note to clear subjectId (null) succeeds", async () => {
      const req = createMockRequest(
        `http://localhost:3000/api/notes/${ALICE_EXISTING_NOTE.id}`,
        "PATCH",
        { subjectId: null, topicId: null },
        USER_ALICE
      );
      const res = await updateNote(
        req,
        { params: Promise.resolve({ id: ALICE_EXISTING_NOTE.id }) },
        createAuthOptions(USER_ALICE)
      );
      assert.strictEqual(res.status, 200);
    });

    console.log("\n========================================================");
    console.log(`ALL NOTE OWNERSHIP TESTS PASSED: ${passedTests}/${totalTests}`);
    console.log("========================================================\n");
  } finally {
    // Restore original prisma methods
    prisma.subject.findFirst = originalSubjectFindFirst;
    prisma.topic.findFirst = originalTopicFindFirst;
    prisma.note.findFirst = originalNoteFindFirst;
    prisma.note.create = originalNoteCreate;
    prisma.note.update = originalNoteUpdate;
  }
}

runAllTests().catch((err) => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
