/**
 * tests/security/step4-hardening.test.ts
 *
 * Standalone CI regression tests for Step 4 hardening:
 * - DB-01: Standalone persistValidatedStudyPlan uses Serializable isolation with P2034 retry
 * - API-01: parseJsonObject + strict bounds across notes, subjects, tutor, reconcile-credits, and static route sweep
 * - AI-02: Blank/whitespace AI tutor reply throws, releases credit reservation, and never persists/charges redirect
 * - OBS-01: Safe error redaction/logging + static sweep ensuring zero 500 responses leak internals
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

function createMockJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${header}.${body}.sig`;
}

function collectRouteFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectRouteFiles(full));
    } else if (entry.name === "route.ts") {
      out.push(full);
    }
  }
  return out;
}

async function run() {
  console.log("==================================================");
  console.log("RUNNING STEP 4 HARDENING TESTS (DB-01, API-01, AI-02, OBS-01)");
  console.log("==================================================\n");

  const prevPrisma = (globalThis as any).prisma;
  const prevFetch = globalThis.fetch;
  const prevGemini = process.env.GEMINI_API_KEY;
  const prevCronSecret = process.env.CRON_SECRET;
  const prevNodeEnv = process.env.NODE_ENV;
  const prevAllowMem = process.env.ALLOW_IN_MEMORY_RATE_LIMIT;

  interface MockPlan {
    id: string;
    userId: string;
    version: number;
    isActive: boolean;
    summary: string;
    tasks: any[];
  }
  interface MockSub {
    id: string;
    userId: string;
    tier: string;
    monthlyCredits: number;
    extraCredits: number;
    pendingCredits: number;
    version: number;
    renewsAt: Date;
    activePaymentId: string | null;
    createdAt: Date;
    updatedAt: Date;
  }
  interface MockRes {
    id: string;
    userId: string;
    modelId: string;
    feature: string;
    creditsReserved: number;
    status: string;
    failureReason: string | null;
    billingCycleStart: Date;
    billingCycleEnd: Date;
    createdAt: Date;
    updatedAt: Date;
    settledAt: Date | null;
    releasedAt: Date | null;
  }

  const plans: MockPlan[] = [];
  const subs = new Map<string, MockSub>();
  const reservations = new Map<string, MockRes>();
  const tutorSessions: any[] = [];
  const tutorMessages: any[] = [];
  const txIsolationLevels: Array<string | undefined> = [];
  let failNextPlanTxWithP2034 = false;

  const mockPrisma: any = {
    user: {
      findUnique: async ({ where }: any) => ({
        id: where.id,
        email: `${where.id}@outstand.app`,
        firebaseUid: where.id,
      }),
      findFirst: async ({ where }: any) => ({
        id: where?.id ?? "step4_user",
        email: "step4@outstand.app",
        firebaseUid: where?.firebaseUid ?? "step4_user",
      }),
      upsert: async ({ create }: any) => ({
        id: create.id ?? "step4_user",
        email: create.email ?? "step4@outstand.app",
        firebaseUid: create.firebaseUid ?? "step4_user",
      }),
    },
    subject: {
      findMany: async () => [{ id: "subj_1", name: "Physics" }],
      findFirst: async () => null,
      create: async () => {
        throw new Error("Should not create invalid subject");
      },
    },
    topic: {
      findMany: async () => [{ id: "topic_1", subjectId: "subj_1" }],
      findFirst: async () => null,
    },
    note: {
      findFirst: async () => null,
      create: async () => {
        throw new Error("Should not create invalid note");
      },
    },
    studyPlan: {
      findFirst: async ({ where }: any) => {
        const userPlans = plans
          .filter((p) => p.userId === where.userId)
          .sort((a, b) => b.version - a.version);
        return userPlans[0] ?? null;
      },
      updateMany: async ({ where, data }: any) => {
        let count = 0;
        for (const p of plans) {
          if (p.userId === where.userId && (where.isActive === undefined || p.isActive === where.isActive)) {
            if (data.isActive !== undefined) p.isActive = data.isActive;
            count++;
          }
        }
        return { count };
      },
      create: async ({ data }: any) => {
        const plan: MockPlan = {
          id: `plan_${plans.length + 1}`,
          userId: data.userId,
          version: data.version,
          isActive: data.isActive,
          summary: data.summary,
          tasks: data.tasks?.create ?? [],
        };
        plans.push(plan);
        return plan;
      },
    },
    userSubscription: {
      findUnique: async ({ where }: any) => {
        const s = subs.get(where.userId);
        return s ? { ...s } : null;
      },
      create: async ({ data }: any) => {
        const rec: MockSub = {
          id: `sub_${subs.size + 1}`,
          userId: data.userId,
          tier: data.tier ?? "FREE",
          monthlyCredits: data.monthlyCredits ?? 10,
          extraCredits: data.extraCredits ?? 0,
          pendingCredits: data.pendingCredits ?? 0,
          version: data.version ?? 1,
          renewsAt: new Date(data.renewsAt),
          activePaymentId: data.activePaymentId ?? null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        subs.set(data.userId, rec);
        return { ...rec };
      },
      update: async ({ where, data }: any) => {
        const s = subs.get(where.userId);
        if (!s) throw new Error("Sub not found");
        if (data.monthlyCredits !== undefined) s.monthlyCredits = data.monthlyCredits;
        if (data.extraCredits?.increment !== undefined) s.extraCredits += data.extraCredits.increment;
        if (data.extraCredits?.decrement !== undefined) s.extraCredits -= data.extraCredits.decrement;
        if (typeof data.extraCredits === "number") s.extraCredits = data.extraCredits;
        if (data.pendingCredits?.increment !== undefined) s.pendingCredits += data.pendingCredits.increment;
        if (data.pendingCredits?.decrement !== undefined) s.pendingCredits -= data.pendingCredits.decrement;
        if (typeof data.pendingCredits === "number") s.pendingCredits = data.pendingCredits;
        return { ...s };
      },
      updateMany: async () => ({ count: 1 }),
    },
    aICreditReservation: {
      create: async ({ data }: any) => {
        const rec: MockRes = {
          id: `res_${reservations.size + 1}`,
          userId: data.userId,
          modelId: data.modelId,
          feature: data.feature,
          creditsReserved: data.creditsReserved,
          status: data.status ?? "PENDING",
          failureReason: null,
          billingCycleStart: new Date(data.billingCycleStart),
          billingCycleEnd: new Date(data.billingCycleEnd),
          createdAt: new Date(),
          updatedAt: new Date(),
          settledAt: null,
          releasedAt: null,
        };
        reservations.set(rec.id, rec);
        return { ...rec };
      },
      findUnique: async ({ where }: any) => {
        const r = reservations.get(where.id);
        return r ? { ...r } : null;
      },
      update: async ({ where, data }: any) => {
        const r = reservations.get(where.id);
        if (!r) throw new Error("Res missing");
        if (data.status !== undefined) r.status = data.status;
        if (data.failureReason !== undefined) r.failureReason = data.failureReason;
        if (data.releasedAt !== undefined) r.releasedAt = data.releasedAt;
        if (data.settledAt !== undefined) r.settledAt = data.settledAt;
        return { ...r };
      },
      aggregate: async ({ where }: any) => {
        let sum = 0;
        for (const r of reservations.values()) {
          if (where.userId && r.userId !== where.userId) continue;
          if (where.status?.in && !where.status.in.includes(r.status)) continue;
          if (typeof where.status === "string" && r.status !== where.status) continue;
          sum += r.creditsReserved;
        }
        return { _sum: { creditsReserved: sum } };
      },
    },
    tutorSession: {
      create: async ({ data }: any) => {
        tutorSessions.push(data);
        return { id: `ts_${tutorSessions.length}`, title: data.title };
      },
      update: async ({ data }: any) => {
        tutorSessions.push(data);
        return { id: "ts_upd", title: "updated" };
      },
      findFirst: async () => null,
    },
    tutorMessage: {
      create: async ({ data }: any) => {
        tutorMessages.push(data);
        return data;
      },
    },
    $transaction: async (cb: any, opts?: any) => {
      txIsolationLevels.push(opts?.isolationLevel);
      if (failNextPlanTxWithP2034) {
        failNextPlanTxWithP2034 = false;
        const err = new Error("could not serialize access due to concurrent update") as Error & { code: string };
        err.code = "P2034";
        throw err;
      }
      return await cb(mockPrisma);
    },
  };

  (globalThis as any).prisma = mockPrisma;
  (process.env as Record<string, string | undefined>).NODE_ENV = "test";
  process.env.ALLOW_IN_MEMORY_RATE_LIMIT = "true";
  process.env.GEMINI_API_KEY = "mock-gemini-key-step4";
  process.env.CRON_SECRET = "step4-cron-secret-value";

  try {
    const { persistValidatedStudyPlan } = await import("../../lib/ai/plan-persistence");
    const { parseJsonObject } = await import("../../lib/validations/api-requests");
    const { redactSensitiveText, serializeSafeError, logRouteError } = await import(
      "../../lib/logging/safe-error"
    );
    const { __setTestTokenVerifier } = await import("../../lib/firebase/admin");
    const { InMemoryRateLimiterStore, __setRateLimiterStore } = await import("../../lib/rate-limiter");
    const notesRoute = await import("../../app/api/notes/route");
    const noteIdRoute = await import("../../app/api/notes/[id]/route");
    const subjectsRoute = await import("../../app/api/subjects/route");
    const subjectIdRoute = await import("../../app/api/subjects/[id]/route");
    const tutorRoute = await import("../../app/api/ai/tutor/route");
    const reconcileCronRoute = await import("../../app/api/cron/reconcile-credits/route");

    __setRateLimiterStore(new InMemoryRateLimiterStore());
    __setTestTokenVerifier(async () => ({
      uid: "step4_user",
      email: "step4@outstand.app",
      email_verified: true,
      aud: "out-stand-test",
      auth_time: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 3600,
      iat: Math.floor(Date.now() / 1000),
      iss: "https://securetoken.google.com/out-stand-test",
      sub: "step4_user",
      firebase: { identities: {}, sign_in_provider: "password" },
    }));

    const authHeaders = () => {
      const jwt = createMockJwt({
        sub: "step4_user",
        user_id: "step4_user",
        email: "step4@outstand.app",
        email_verified: true,
      });
      return {
        Authorization: `Bearer ${jwt}`,
        "Content-Type": "application/json",
      };
    };

    // -----------------------------------------------------------------------
    // 1. DB-01: Standalone persistValidatedStudyPlan uses Serializable + retry
    // -----------------------------------------------------------------------
    plans.push({
      id: "plan_old",
      userId: "step4_user",
      version: 1,
      isActive: true,
      summary: "Old active plan",
      tasks: [],
    });
    failNextPlanTxWithP2034 = true;
    const savedPlan = await persistValidatedStudyPlan("step4_user", {
      summary: "New serialized plan",
      tasks: [
        {
          title: "Kinematics Review",
          subjectId: "subj_1",
          topicId: "topic_1",
          subjectName: "Physics",
          date: "2026-12-21",
          day: "MON",
          durationMinutes: 45,
          priority: "HIGH",
          taskType: "STUDY",
          reason: "Exam prep",
        },
      ],
    });
    assert.equal(txIsolationLevels.length, 2, "Expected P2034 retry to run 2 Serializable attempts");
    assert.ok(
      txIsolationLevels.every((lvl) => lvl === "Serializable"),
      `Expected all standalone plan writes to use Serializable isolation, got ${JSON.stringify(txIsolationLevels)}`
    );
    assert.equal(savedPlan.version, 2);
    assert.equal(plans.filter((p) => p.isActive).length, 1, "Strictly 1 active StudyPlan must remain");
    assert.equal(plans[0].isActive, false, "Prior active plan must be deactivated");
    console.log("  [PASS] DB-01: standalone persistValidatedStudyPlan uses Serializable + retries P2034");

    // -----------------------------------------------------------------------
    // 2. API-01: parseJsonObject + strict bounds across write routes
    // -----------------------------------------------------------------------
    const bigBody = JSON.stringify({ title: "a".repeat(270_000) });
    const bigRes = await parseJsonObject(
      new Request("http://localhost/test", { method: "POST", body: bigBody })
    );
    assert.equal(bigRes.ok, false);
    if (!bigRes.ok) assert.equal(bigRes.response.status, 413);

    const badJsonRes = await parseJsonObject(
      new Request("http://localhost/test", { method: "POST", body: "{not-json" })
    );
    assert.equal(badJsonRes.ok, false);
    if (!badJsonRes.ok) assert.equal(badJsonRes.response.status, 400);

    const emptyAllowed = await parseJsonObject(
      new Request("http://localhost/test", { method: "POST", body: "" }),
      { allowEmpty: true }
    );
    assert.equal(emptyAllowed.ok, true);

    // Notes POST bounds
    const noteLongTitle = await notesRoute.POST(
      new Request("http://localhost/api/notes", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ title: "T".repeat(201), content: "ok" }),
      })
    );
    assert.equal(noteLongTitle.status, 400);

    const noteBadContent = await notesRoute.POST(
      new Request("http://localhost/api/notes", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ title: "Valid", content: 12345 }),
      })
    );
    assert.equal(noteBadContent.status, 400);

    const noteLongContent = await notesRoute.POST(
      new Request("http://localhost/api/notes", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ title: "Valid", content: "c".repeat(100_001) }),
      })
    );
    assert.equal(noteLongContent.status, 400);

    const noteBadSubjectId = await notesRoute.POST(
      new Request("http://localhost/api/notes", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ title: "Valid", subjectId: 999 }),
      })
    );
    assert.equal(noteBadSubjectId.status, 400);

    // Notes PATCH bounds
    const notePatchBlankTitle = await noteIdRoute.PATCH(
      new Request("http://localhost/api/notes/n1", {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify({ title: "   " }),
      }),
      { params: Promise.resolve({ id: "n1" }) }
    );
    assert.equal(notePatchBlankTitle.status, 400);

    const notePatchLongSummary = await noteIdRoute.PATCH(
      new Request("http://localhost/api/notes/n1", {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify({ summary: "s".repeat(20_001) }),
      }),
      { params: Promise.resolve({ id: "n1" }) }
    );
    assert.equal(notePatchLongSummary.status, 400);

    const notePatchBadConcepts = await noteIdRoute.PATCH(
      new Request("http://localhost/api/notes/n1", {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify({ keyConcepts: ["array-not-string"] }),
      }),
      { params: Promise.resolve({ id: "n1" }) }
    );
    assert.equal(notePatchBadConcepts.status, 400);

    // Subjects POST/PATCH bounds
    const subjLongPost = await subjectsRoute.POST(
      new Request("http://localhost/api/subjects", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ name: "S".repeat(201), examDate: "2026-12-30" }),
      })
    );
    assert.equal(subjLongPost.status, 400);

    const subjLongPatch = await subjectIdRoute.PATCH(
      new Request("http://localhost/api/subjects/s1", {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify({ name: "S".repeat(201) }),
      }),
      { params: Promise.resolve({ id: "s1" }) }
    );
    assert.equal(subjLongPatch.status, 400);

    // Tutor POST bounds
    const tutorTooMany = await tutorRoute.POST(
      new Request("http://localhost/api/ai/tutor", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          messages: Array.from({ length: 51 }, () => ({ role: "user", content: "hi" })),
        }),
      })
    );
    assert.equal(tutorTooMany.status, 400);

    const tutorLongMeta = await tutorRoute.POST(
      new Request("http://localhost/api/ai/tutor", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          messages: [{ role: "user", content: "Explain Newton's laws" }],
          subjectName: "P".repeat(201),
        }),
      })
    );
    assert.equal(tutorLongMeta.status, 400);

    // Reconcile cron bad JSON / bad batchSize
    const cronBadJson = await reconcileCronRoute.POST(
      new Request("http://localhost/api/cron/reconcile-credits", {
        method: "POST",
        headers: {
          Authorization: "Bearer step4-cron-secret-value",
          "Content-Type": "application/json",
        },
        body: "{bad",
      })
    );
    assert.equal(cronBadJson.status, 400);

    const cronBadBatch = await reconcileCronRoute.POST(
      new Request("http://localhost/api/cron/reconcile-credits", {
        method: "POST",
        headers: {
          Authorization: "Bearer step4-cron-secret-value",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ batchSize: -5 }),
      })
    );
    assert.equal(cronBadBatch.status, 400);

    // Static check: no raw request.json() outside excluded billing verify route
    const routeFiles = collectRouteFiles(path.join(ROOT, "app", "api"));
    const rawJsonOffenders: string[] = [];
    for (const file of routeFiles) {
      const rel = path.relative(ROOT, file).replace(/\\/g, "/");
      if (rel === "app/api/billing/verify-payment/route.ts") continue;
      const src = fs.readFileSync(file, "utf8");
      if (/request\.json\s*\(/.test(src)) {
        rawJsonOffenders.push(rel);
      }
    }
    assert.deepEqual(rawJsonOffenders, [], `Unexpected raw request.json() usage in: ${rawJsonOffenders.join(", ")}`);
    console.log("  [PASS] API-01: parseJsonObject + strict bounds + zero non-billing raw request.json()");

    // -----------------------------------------------------------------------
    // 3. AI-02: Blank/whitespace AI tutor reply releases reservation, no persist
    // -----------------------------------------------------------------------
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [{ text: "   \n  " }],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );

    const emptyReplyRes = await tutorRoute.POST(
      new Request("http://localhost/api/ai/tutor", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          messages: [{ role: "user", content: "Explain conservation of momentum." }],
          modelId: "fast",
        }),
      })
    );
    assert.equal(emptyReplyRes.status, 500, "Empty AI tutor reply must NOT return 200 redirect");
    assert.equal(tutorSessions.length, 0, "Empty AI tutor reply must NOT persist TutorSession");
    assert.equal(tutorMessages.length, 0, "Empty AI tutor reply must NOT persist TutorMessage");
    const createdReservations = Array.from(reservations.values());
    assert.equal(createdReservations.length, 1, "Expected 1 credit reservation created before provider call");
    assert.equal(
      createdReservations[0].status,
      "RELEASED",
      "Expected credit reservation to be RELEASED on empty AI tutor reply"
    );
    const tutorRouteSrc = fs.readFileSync(
      path.join(ROOT, "app", "api", "ai", "tutor", "route.ts"),
      "utf8"
    );
    const emptyCheckIdx = tutorRouteSrc.indexOf('AI tutor returned an empty response.');
    const sanitizeIdx = tutorRouteSrc.indexOf("sanitizeTutorOutput(rawReply)");
    assert.ok(
      emptyCheckIdx > 0 && sanitizeIdx > emptyCheckIdx,
      "POST /api/ai/tutor must reject blank provider output BEFORE sanitizeTutorOutput()"
    );
    console.log("  [PASS] AI-02: blank tutor reply fails safely, persists nothing, and releases reservation");

    // -----------------------------------------------------------------------
    // 4. OBS-01: Sensitive log redaction + zero raw 500 responses
    // -----------------------------------------------------------------------
    const dirty =
      "Failed connecting to postgresql://admin:supersecret@db.example.com:5432/prod?sslmode=require " +
      "with Bearer eyJhbGciOiJIUzI1NiJ9.abcdefghijkl.mnopqr and key=AIzaSyAbCdEfGhIjKlMnOpQrStUvWxYz123 " +
      "sk-ant-api03-abcdefghijklmnop rzp_live_1234567890ab password=hunter2 " +
      "x".repeat(400);
    const cleaned = redactSensitiveText(dirty);
    assert.ok(!cleaned.includes("supersecret"), "DB password leaked");
    assert.ok(!cleaned.includes("AIzaSy"), "Gemini API key leaked");
    assert.ok(!cleaned.includes("sk-ant-"), "Anthropic API key leaked");
    assert.ok(!cleaned.includes("rzp_live_"), "Razorpay key leaked");
    assert.ok(!cleaned.includes("hunter2"), "password leaked");
    assert.ok(!cleaned.includes("eyJhbGci"), "JWT leaked");
    assert.ok(cleaned.includes("[truncated]"), "Overly long message should be truncated");

    const serialized = serializeSafeError(
      Object.assign(new Error("token=topsecretval failed"), { code: "P2002" })
    );
    assert.equal(serialized.code, "P2002");
    assert.ok(!serialized.message.includes("topsecretval"));

    const capturedLogs: any[] = [];
    const origError = console.error;
    console.error = (...args: any[]) => capturedLogs.push(args);
    try {
      logRouteError("TEST_ROUTE", new Error("DATABASE_URL=postgres://u:p@host/db"));
    } finally {
      console.error = origError;
    }
    assert.equal(capturedLogs.length, 1);
    assert.ok(!JSON.stringify(capturedLogs[0]).includes("u:p@host"));

    // Static check: no status: 500 NextResponse.json(...) payload returns error.message / err.message / .stack
    const leakOffenders: string[] = [];
    for (const file of routeFiles) {
      const rel = path.relative(ROOT, file).replace(/\\/g, "/");
      const src = fs.readFileSync(file, "utf8");
      const statusRegex = /status:\s*500\b/g;
      let statusMatch: RegExpExecArray | null;
      while ((statusMatch = statusRegex.exec(src)) !== null) {
        const callStart = src.lastIndexOf("NextResponse.json(", statusMatch.index);
        if (callStart === -1) continue;
        const payload = src.slice(callStart, statusMatch.index);
        if (/\b(?:error|err)\.message\b|\.stack\b|error\.meta\b/.test(payload)) {
          const line = src.slice(0, statusMatch.index).split(/\r?\n/).length;
          leakOffenders.push(`${rel}:${line}`);
        }
      }
    }
    assert.deepEqual(leakOffenders, [], `Potential 500 error leak in: ${leakOffenders.join(", ")}`);
    console.log("  [PASS] OBS-01: safe error redaction/serialization + zero raw 500 leaks");

    console.log("\nALL STEP 4 HARDENING TESTS PASSED!");
  } finally {
    (globalThis as any).prisma = prevPrisma;
    globalThis.fetch = prevFetch;
    if (prevGemini === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevGemini;
    if (prevCronSecret === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = prevCronSecret;
    (process.env as Record<string, string | undefined>).NODE_ENV = prevNodeEnv;
    if (prevAllowMem === undefined) delete process.env.ALLOW_IN_MEMORY_RATE_LIMIT;
    else process.env.ALLOW_IN_MEMORY_RATE_LIMIT = prevAllowMem;
  }
}

run().catch((err) => {
  console.error("STEP 4 HARDENING TEST FAILED:", err);
  process.exit(1);
});
