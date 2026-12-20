/**
 * tests/ai/model-allowlist.test.ts
 *
 * Verifies AI-03 server-side model allowlist policy:
 * 1. ENABLED_AI_MODELS env allowlist parsing (unset, subset, legacy alias, fail-closed "none").
 * 2. getActiveModels() enforces BOTH ENABLED_AI_MODELS and AIModelRegistry.available = false.
 * 3. GET /api/ai/models omits disabled models and enforces tier authorization flags.
 * 4. validateRequestedAIModel rejects unknown/arbitrary IDs (400 INVALID_MODEL) and disabled models (403 MODEL_DISABLED).
 * 5. All 5 AI generation routes reject disabled/arbitrary modelId BEFORE credit reservation or provider fetch.
 * 6. getAIProvider rejects arbitrary strings (400) and env-disabled models (403).
 */

import assert from "node:assert/strict";

function createMockJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${header}.${body}.sig`;
}

async function main() {
  console.log("==================================================");
  console.log("RUNNING AI-03 SERVER-SIDE MODEL ALLOWLIST TESTS");
  console.log("==================================================\n");

  const prevEnvAllowed = process.env.ENABLED_AI_MODELS;
  const prevGeminiKey = process.env.GEMINI_API_KEY;
  const prevFetch = globalThis.fetch;
  const prevPrisma = (globalThis as any).prisma;

  let dbRegistryRows: Array<{ id: string; available: boolean }> = [];
  let reservationCreates = 0;
  let providerFetchCalls = 0;

  const mockPrisma: any = {
    aIModelRegistry: {
      findMany: async ({ where }: any) => {
        const ids: string[] = where?.id?.in || [];
        return dbRegistryRows.filter((row) => ids.includes(row.id));
      },
    },
    userSubscription: {
      findUnique: async () => ({
        id: "sub_ai03",
        userId: "ai03_user_1",
        tier: "ULTRA",
        monthlyCredits: 1000,
        extraCredits: 0,
        pendingCredits: 0,
        version: 1,
        renewsAt: new Date(Date.now() + 86_400_000),
      }),
      update: async ({ data }: any) => ({
        id: "sub_ai03",
        userId: "ai03_user_1",
        tier: "ULTRA",
        monthlyCredits: 1000,
        extraCredits: 0,
        pendingCredits: typeof data?.pendingCredits === "number" ? data.pendingCredits : 0,
        version: 2,
        renewsAt: new Date(Date.now() + 86_400_000),
      }),
      updateMany: async () => ({ count: 1 }),
    },
    aICreditReservation: {
      aggregate: async () => ({ _sum: { creditsReserved: 0 } }),
      create: async ({ data }: any) => {
        reservationCreates++;
        return { id: "res_ai03_1", ...data };
      },
      findUnique: async () => ({
        id: "res_ai03_1",
        status: "PENDING",
        creditsReserved: 2,
        userId: "ai03_user_1",
        modelId: "fast",
        feature: "SUMMARIZE",
        billingCycleStart: new Date(Date.now() - 86_400_000),
        billingCycleEnd: new Date(Date.now() + 86_400_000),
      }),
      update: async ({ data }: any) => ({ id: "res_ai03_1", ...data }),
    },
    aIUsageSummary: {
      upsert: async () => ({}),
    },
    note: {
      findFirst: async () => null,
      updateMany: async () => ({ count: 0 }),
    },
    subject: {
      findFirst: async () => null,
      findMany: async () => [],
    },
    topic: {
      findFirst: async () => null,
    },
    profile: {
      findUnique: async () => ({ name: "Student" }),
    },
    $transaction: async (cb: any) => cb(mockPrisma),
  };

  (globalThis as any).prisma = mockPrisma;
  process.env.GEMINI_API_KEY = "mock-gemini-key-ai03";
  delete process.env.ENABLED_AI_MODELS;

  globalThis.fetch = (async (url: unknown) => {
    providerFetchCalls++;
    const urlStr = String(url);
    if (urlStr.includes("generativelanguage.googleapis.com")) {
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      summary: "Test summary",
                      keyConcepts: ["Concept A"],
                      definitions: [{ term: "Term", definition: "Def" }],
                      examTips: ["Tip"],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    throw new Error(`Unmocked external fetch blocked in test: ${urlStr}`);
  }) as typeof fetch;

  const {
    getEnvAllowedModelIds,
    getActiveModels,
    validateRequestedAIModel,
  } = await import("../../lib/ai/model-registry");
  const { getAIProvider } = await import("../../lib/ai/providers/factory");
  const { AIProviderError } = await import("../../lib/ai/providers/types");
  const { __setTestTokenVerifier } = await import("../../lib/firebase/admin");
  const {
    InMemoryRateLimiterStore,
    __setRateLimiterStore,
  } = await import("../../lib/rate-limiter");

  const token = createMockJwt({
    iss: "https://securetoken.google.com/smartstudy-ai",
    aud: "smartstudy-ai",
    sub: "ai03_user_1",
    email: "ai03@outstand.app",
    email_verified: true,
  });

  __setRateLimiterStore(new InMemoryRateLimiterStore());
  __setTestTokenVerifier(async () => ({
    uid: "ai03_user_1",
    email: "ai03@outstand.app",
    email_verified: true,
    aud: "smartstudy-ai",
    auth_time: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 3600,
    iat: Math.floor(Date.now() / 1000),
    iss: "https://securetoken.google.com/smartstudy-ai",
    sub: "ai03_user_1",
    firebase: { identities: {}, sign_in_provider: "custom" },
  }) as any);

  try {
    // 1. Env allowlist parsing
    {
      delete process.env.ENABLED_AI_MODELS;
      assert.deepStrictEqual(Array.from(getEnvAllowedModelIds()).sort(), ["advance", "fast", "thinking"]);

      process.env.ENABLED_AI_MODELS = "fast, smartstudy-reasoning";
      assert.deepStrictEqual(Array.from(getEnvAllowedModelIds()).sort(), ["fast", "thinking"]);

      process.env.ENABLED_AI_MODELS = "none";
      assert.strictEqual(getEnvAllowedModelIds().size, 0, "Unknown-only ENABLED_AI_MODELS must fail closed");
      console.log("  PASS: 1. ENABLED_AI_MODELS parsing handles defaults, legacy aliases, and fail-closed empty sets");
    }

    // 2. Single source of truth: env allowlist + DB available flag
    {
      process.env.ENABLED_AI_MODELS = "fast,advance";
      dbRegistryRows = [
        { id: "fast", available: true },
        { id: "advance", available: false },
        { id: "thinking", available: true },
      ];
      const active = await getActiveModels();
      assert.deepStrictEqual(active.map((m) => m.id), ["fast"]);
      console.log("  PASS: 2. getActiveModels combines ENABLED_AI_MODELS and AIModelRegistry.available");
    }

    // 3. validateRequestedAIModel strict checks
    {
      process.env.ENABLED_AI_MODELS = "fast,advance";
      dbRegistryRows = [{ id: "advance", available: false }];

      for (const bad of ["gpt-4o", "claude-3-opus", "gemini-2.5-pro", 42, { id: "fast" }, ["fast"]]) {
        const res = await validateRequestedAIModel(bad);
        assert.strictEqual(res.ok, false);
        if (!res.ok) {
          assert.strictEqual(res.status, 400);
          assert.strictEqual(res.code, "INVALID_MODEL");
        }
      }

      for (const disabled of ["advance", "thinking", "smartstudy-reasoning"]) {
        const res = await validateRequestedAIModel(disabled);
        assert.strictEqual(res.ok, false);
        if (!res.ok) {
          assert.strictEqual(res.status, 403);
          assert.strictEqual(res.code, "MODEL_DISABLED");
        }
      }

      const defaultOk = await validateRequestedAIModel(undefined);
      assert.strictEqual(defaultOk.ok, true);
      if (defaultOk.ok) assert.strictEqual(defaultOk.modelId, "fast");

      // Disabling fast also blocks default omitted modelId
      process.env.ENABLED_AI_MODELS = "advance";
      dbRegistryRows = [];
      const defaultBlocked = await validateRequestedAIModel(undefined);
      assert.strictEqual(defaultBlocked.ok, false);
      if (!defaultBlocked.ok) {
        assert.strictEqual(defaultBlocked.status, 403);
        assert.strictEqual(defaultBlocked.code, "MODEL_DISABLED");
      }
      console.log("  PASS: 3. validateRequestedAIModel enforces 400 INVALID_MODEL and 403 MODEL_DISABLED");
    }

    // 4. GET /api/ai/models matches allowlist
    {
      process.env.ENABLED_AI_MODELS = "fast,advance";
      dbRegistryRows = [{ id: "advance", available: false }];
      const modelsRoute = await import("../../app/api/ai/models/route");
      const res = await modelsRoute.GET(
        new Request("https://outstand.app/api/ai/models", {
          headers: { Authorization: `Bearer ${token}` },
        })
      );
      assert.strictEqual(res.status, 200);
      const list = (await res.json()) as Array<{ id: string; isAuthorized: boolean }>;
      assert.deepStrictEqual(list.map((m) => m.id), ["fast"]);
      assert.strictEqual(list[0].isAuthorized, true);
      console.log("  PASS: 4. GET /api/ai/models reflects server-side allowlist");
    }

    // 5. All 5 AI generation routes reject disabled/arbitrary modelId BEFORE credit reservation or provider fetch
    {
      process.env.ENABLED_AI_MODELS = "fast";
      dbRegistryRows = [];
      reservationCreates = 0;
      providerFetchCalls = 0;

      const tutorRoute = await import("../../app/api/ai/tutor/route");
      const planRoute = await import("../../app/api/ai/generate-plan/route");
      const summarizeRoute = await import("../../app/api/ai/summarize-note/route");
      const quizzesRoute = await import("../../app/api/quizzes/generate/route");
      const flashcardsRoute = await import("../../app/api/flashcards/generate/route");

      const endpoints: Array<{
        name: string;
        handler: (req: Request) => Promise<Response>;
        url: string;
        baseBody: Record<string, unknown>;
      }> = [
        {
          name: "tutor",
          handler: tutorRoute.POST,
          url: "https://outstand.app/api/ai/tutor",
          baseBody: { messages: [{ role: "user", content: "Explain mitosis." }] },
        },
        {
          name: "generate-plan",
          handler: planRoute.POST,
          url: "https://outstand.app/api/ai/generate-plan",
          baseBody: {},
        },
        {
          name: "summarize-note",
          handler: summarizeRoute.POST,
          url: "https://outstand.app/api/ai/summarize-note",
          baseBody: { content: "Cell division notes." },
        },
        {
          name: "quizzes/generate",
          handler: quizzesRoute.POST,
          url: "https://outstand.app/api/quizzes/generate",
          baseBody: { count: 3, difficulty: "MEDIUM" },
        },
        {
          name: "flashcards/generate",
          handler: flashcardsRoute.POST,
          url: "https://outstand.app/api/flashcards/generate",
          baseBody: { count: 3 },
        },
      ];

      for (const ep of endpoints) {
        const disabledRes = await ep.handler(
          new Request(ep.url, {
            method: "POST",
            headers: {
              Origin: "https://outstand.app",
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ ...ep.baseBody, modelId: "thinking" }),
          })
        );
        assert.strictEqual(disabledRes.status, 403, `${ep.name} must reject disabled model with 403`);
        const disabledJson = await disabledRes.json();
        assert.strictEqual(disabledJson.code, "MODEL_DISABLED");

        const invalidRes = await ep.handler(
          new Request(ep.url, {
            method: "POST",
            headers: {
              Origin: "https://outstand.app",
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ ...ep.baseBody, modelId: "gpt-4o-mini" }),
          })
        );
        assert.strictEqual(invalidRes.status, 400, `${ep.name} must reject arbitrary model with 400`);
        const invalidJson = await invalidRes.json();
        assert.strictEqual(invalidJson.code, "INVALID_MODEL");
      }

      assert.strictEqual(reservationCreates, 0, "Disabled/invalid models must never create credit reservations");
      assert.strictEqual(providerFetchCalls, 0, "Disabled/invalid models must never invoke AI providers");

      // Enabled model succeeds end-to-end on summarize-note
      const allowedRes = await summarizeRoute.POST(
        new Request("https://outstand.app/api/ai/summarize-note", {
          method: "POST",
          headers: {
            Origin: "https://outstand.app",
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ content: "Cell division notes.", modelId: "fast" }),
        })
      );
      assert.strictEqual(allowedRes.status, 200);
      assert.strictEqual(reservationCreates, 1);
      assert.strictEqual(providerFetchCalls, 1);
      console.log("  PASS: 5. All 5 AI routes block disabled (403) and arbitrary (400) models pre-reservation/provider, and allow enabled models");
    }

    // 6. getAIProvider defense-in-depth
    {
      process.env.ENABLED_AI_MODELS = "fast";
      assert.throws(
        () => getAIProvider("gpt-4o"),
        (err: unknown) => err instanceof AIProviderError && err.code === "INVALID_MODEL" && err.status === 400
      );
      assert.throws(
        () => getAIProvider("thinking"),
        (err: unknown) => err instanceof AIProviderError && err.code === "MODEL_DISABLED" && err.status === 403
      );
      const okProvider = getAIProvider("fast");
      assert.ok(okProvider);
      console.log("  PASS: 6. getAIProvider rejects arbitrary (400) and env-disabled (403) models");
    }
  } finally {
    globalThis.fetch = prevFetch;
    (globalThis as any).prisma = prevPrisma;
    __setTestTokenVerifier(null);
    __setRateLimiterStore(null);
    if (prevEnvAllowed === undefined) delete process.env.ENABLED_AI_MODELS;
    else process.env.ENABLED_AI_MODELS = prevEnvAllowed;
    if (prevGeminiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevGeminiKey;
  }

  console.log("\n==================================================");
  console.log("ALL 6 AI-03 MODEL ALLOWLIST CHECKS PASSED");
  console.log("==================================================");
}

main().catch((err) => {
  console.error("AI-03 MODEL ALLOWLIST SUITE FAILED:", err);
  process.exit(1);
});
