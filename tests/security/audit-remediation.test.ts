import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { __setTestTokenVerifier } from "@/lib/firebase/admin";
import { getUserPaymentHistory } from "@/lib/billing/payment-service";
import {
  toClientSubscriptionDTO,
  type UserEntitlementStatus,
} from "@/lib/ai/subscription-engine";
import { POST as createFlashcardDeck } from "@/app/api/flashcards/route";
import { POST as summarizeNote, MAX_SUMMARIZE_NOTE_CHARS } from "@/app/api/ai/summarize-note/route";
import { isSecureRequest } from "@/app/api/auth/session/route";
import { PATCH as patchNote } from "@/app/api/notes/[id]/route";

function setNodeEnv(val: string | undefined) {
  (process.env as Record<string, string | undefined>)["NODE_ENV"] = val;
}

async function run() {
  const originalEnv = process.env.NODE_ENV;
  const origSubjectFindFirst = prisma.subject.findFirst;
  const origTopicFindFirst = prisma.topic.findFirst;
  const origDeckCreate = prisma.flashcardDeck.create;
  const origPaymentFindMany = prisma.payment.findMany;
  const origNoteFindFirst = prisma.note.findFirst;
  const origNoteUpdate = prisma.note.update;

  try {
    // 1. POST /api/flashcards: auth before JSON parse, 400 on invalid JSON, and IDOR guard
    {
      __setTestTokenVerifier(null);
      const unauthReq = new Request("http://localhost/api/flashcards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{not-valid-json",
      });
      const unauthRes = await createFlashcardDeck(unauthReq);
      assert.strictEqual(
        unauthRes.status,
        401,
        "Unauthenticated POST /api/flashcards must return 401 before parsing JSON"
      );

      __setTestTokenVerifier(async () => ({
        uid: "usr_owner_1",
        email: "owner@example.com",
        email_verified: true,
      }) as any);

      const badJsonReq = new Request("http://localhost/api/flashcards", {
        method: "POST",
        headers: {
          Authorization: "Bearer header.payload.sig",
          "Content-Type": "application/json",
        },
        body: "{broken-json",
      });
      const badJsonRes = await createFlashcardDeck(badJsonReq);
      assert.strictEqual(
        badJsonRes.status,
        400,
        "Authenticated malformed JSON on POST /api/flashcards must return 400"
      );

      // Cross-user subjectId IDOR attempt -> blocked before create
      let createCalled = false;
      (prisma.subject as any).findFirst = async () => null;
      (prisma.topic as any).findFirst = async () => null;
      (prisma.flashcardDeck as any).create = async (args: any) => {
        createCalled = true;
        return args;
      };

      const idorSubjReq = new Request("http://localhost/api/flashcards", {
        method: "POST",
        headers: {
          Authorization: "Bearer header.payload.sig",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: "Stolen Subject Link",
          subjectId: "subj_owned_by_someone_else",
        }),
      });
      const idorSubjRes = await createFlashcardDeck(idorSubjReq);
      assert.strictEqual(idorSubjRes.status, 404, "Unowned subjectId must return 404");
      assert.strictEqual(createCalled, false, "Deck must not be created on unowned subjectId");

      // Cross-user topicId IDOR attempt -> blocked before create
      const idorTopicReq = new Request("http://localhost/api/flashcards", {
        method: "POST",
        headers: {
          Authorization: "Bearer header.payload.sig",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: "Stolen Topic Link",
          topicId: "topic_owned_by_someone_else",
        }),
      });
      const idorTopicRes = await createFlashcardDeck(idorTopicReq);
      assert.strictEqual(idorTopicRes.status, 404, "Unowned topicId must return 404");
      assert.strictEqual(createCalled, false, "Deck must not be created on unowned topicId");

      // Empty string subjectId / topicId normalize cleanly to null
      let capturedCreateData: any = null;
      (prisma.flashcardDeck as any).create = async (args: any) => {
        capturedCreateData = args.data;
        return { id: "deck_1", ...args.data, cards: [] };
      };
      const emptyIdsReq = new Request("http://localhost/api/flashcards", {
        method: "POST",
        headers: {
          Authorization: "Bearer header.payload.sig",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: "Clean Deck",
          subjectId: "",
          topicId: "",
        }),
      });
      const emptyIdsRes = await createFlashcardDeck(emptyIdsReq);
      assert.strictEqual(emptyIdsRes.status, 200);
      assert.strictEqual(capturedCreateData.subjectId, null);
      assert.strictEqual(capturedCreateData.topicId, null);
      console.log("TEST [1. POST /api/flashcards auth-first, 400 JSON, and IDOR guard] ... PASSED");
    }

    // 2. POST /api/ai/summarize-note rejects oversized content (> 30_000 chars)
    {
      assert.strictEqual(MAX_SUMMARIZE_NOTE_CHARS, 30_000);
      __setTestTokenVerifier(async () => ({
        uid: "usr_summarize_cap",
        email: "cap@example.com",
        email_verified: true,
      }) as any);
      const oversizedReq = new Request("http://localhost/api/ai/summarize-note", {
        method: "POST",
        headers: {
          Authorization: "Bearer header.payload.sig",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          content: "a".repeat(MAX_SUMMARIZE_NOTE_CHARS + 1),
        }),
      });
      const oversizedRes = await summarizeNote(oversizedReq);
      assert.strictEqual(
        oversizedRes.status,
        400,
        "Oversized summarize-note payload must return 400"
      );
      console.log("TEST [2. POST /api/ai/summarize-note length cap] ... PASSED");
    }

    // 3. isSecureRequest handles comma-separated headers & production host rules
    {
      setNodeEnv("development");
      const commaHttpsReq = new Request("http://outstand.app/api/auth/session", {
        headers: { "x-forwarded-proto": "https, http" },
      });
      assert.strictEqual(isSecureRequest(commaHttpsReq), true);

      const commaHttpReq = new Request("http://outstand.app/api/auth/session", {
        headers: { "x-forwarded-proto": "http, https" },
      });
      assert.strictEqual(isSecureRequest(commaHttpReq), false);

      setNodeEnv("production");
      const prodNoHeaderReq = new Request("http://outstand.app/api/auth/session", {
        headers: { host: "outstand.app" },
      });
      assert.strictEqual(
        isSecureRequest(prodNoHeaderReq),
        true,
        "Production non-localhost host must enforce Secure even if x-forwarded-proto is stripped"
      );

      for (const localHost of ["localhost:3000", "127.0.0.1:3000", "[::1]:3000"]) {
        const localProdReq = new Request(`http://${localHost}/api/auth/session`, {
          headers: { host: localHost },
        });
        assert.strictEqual(
          isSecureRequest(localProdReq),
          false,
          `Production local host ${localHost} must allow HTTP testing`
        );
      }
      setNodeEnv("test");
      console.log("TEST [3. isSecureRequest header & production host rules] ... PASSED");
    }

    // 4. getUserPaymentHistory & ClientSubscriptionDTO omit internal fields
    {
      let capturedSelect: any = null;
      (prisma.payment as any).findMany = async (args: any) => {
        capturedSelect = args.select;
        return [
          {
            id: "pmt_1",
            type: "SUBSCRIPTION",
            tier: "PRO",
            creditsPurchased: null,
            amount: 399,
            currency: "INR",
            status: "PAID",
            providerOrderId: "order_123",
            createdAt: new Date(),
          },
        ];
      };
      const history = await getUserPaymentHistory("usr_1");
      assert.ok(capturedSelect, "getUserPaymentHistory must use explicit Prisma select");
      assert.strictEqual("metadata" in capturedSelect, false, "Must omit metadata");
      assert.strictEqual("providerPaymentId" in capturedSelect, false, "Must omit providerPaymentId");
      assert.strictEqual((history[0] as any).metadata, undefined);

      const rawSub: UserEntitlementStatus & { version: number } = {
        tier: "PRO",
        monthlyCredits: 500,
        extraCredits: 50,
        pendingCredits: 4,
        creditsUsed: 100,
        creditsRemaining: 446,
        billingCycleStart: new Date(),
        billingCycleEnd: new Date(),
        renewsAt: new Date(),
        activePaymentId: "secret_internal_payment_id",
        version: 9,
        isAdmin: false,
      };
      const dto = toClientSubscriptionDTO(rawSub);
      assert.strictEqual("activePaymentId" in dto, false, "DTO must omit activePaymentId");
      assert.strictEqual("pendingCredits" in dto, false, "DTO must omit pendingCredits");
      assert.strictEqual("billingCycleStart" in dto, false, "DTO must omit billingCycleStart");
      assert.strictEqual("billingCycleEnd" in dto, false, "DTO must omit billingCycleEnd");
      assert.strictEqual("version" in dto, false, "DTO must omit version");
      console.log("TEST [4. Narrowed payment history & client subscription DTOs] ... PASSED");
    }

    // 5. PATCH /api/notes/[id] normalizes empty subjectId: "" to null
    {
      let capturedUpdateData: any = null;
      (prisma.note as any).findFirst = async () => ({
        id: "note_1",
        userId: "usr_owner_1",
        subjectId: "subj_old",
        topicId: null,
      });
      (prisma.note as any).update = async (args: any) => {
        capturedUpdateData = args.data;
        return { id: "note_1", ...args.data };
      };

      const req = new Request("http://localhost/api/notes/note_1", {
        method: "PATCH",
        headers: {
          Authorization: "Bearer header.payload.sig",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: "Updated Note",
          subjectId: "",
          topicId: "",
        }),
      });
      const res = await patchNote(
        req,
        { params: Promise.resolve({ id: "note_1" }) },
        {
          authOptions: {
            verifyFirebaseIdToken: async () => ({
              uid: "usr_owner_1",
              email: "owner@example.com",
              email_verified: true,
            }),
          },
        }
      );
      assert.strictEqual(res.status, 200);
      assert.strictEqual(capturedUpdateData.subjectId, null, "Empty subjectId must normalize to null");
      assert.strictEqual(capturedUpdateData.topicId, null, "Empty topicId must normalize to null");
      console.log("TEST [5. PATCH /api/notes/[id] empty ID normalization] ... PASSED");
    }

    // 6. Static checks: rate-limit coverage, CSP image restrictions, and zero client imports of server-only files
    {
      const guardedRoutes = [
        "app/api/onboarding/route.ts",
        "app/api/tasks/session/route.ts",
        "app/api/reviews/route.ts",
        "app/api/flashcards/route.ts",
        "app/api/flashcards/[id]/route.ts",
        "app/api/flashcards/cards/route.ts",
        "app/api/flashcards/cards/[id]/route.ts",
        "app/api/quizzes/[id]/route.ts",
        "app/api/notes/[id]/route.ts",
        "app/api/ai/models/route.ts",
        "app/api/ai/tutor/sessions/route.ts",
        "app/api/notifications/route.ts",
        "app/api/billing/history/route.ts",
        "app/api/billing/usage/route.ts",
        "app/api/user/subscription/route.ts",
        "app/api/gamification/route.ts",
      ];
      for (const routeFile of guardedRoutes) {
        const src = fs.readFileSync(path.resolve(routeFile), "utf8");
        assert.ok(
          src.includes("checkRateLimit"),
          `${routeFile} must enforce checkRateLimit`
        );
      }

      const nextConfigSrc = fs.readFileSync(path.resolve("next.config.mjs"), "utf8");
      assert.ok(
        nextConfigSrc.includes("dangerouslyAllowSVG: false") &&
          nextConfigSrc.includes("remotePatterns") &&
          !nextConfigSrc.includes("img-src 'self' data: blob: https:;"),
        "next.config.mjs must harden images config and tighten img-src CSP"
      );

      // Verify no client file imports server-only modules
      const walk = (dir: string, out: string[] = []): string[] => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) walk(full, out);
          else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
        }
        return out;
      };
      const serverOnlyRe =
        /lib\/(?:firebase\/admin|prisma|db\/prisma|billing\/payment-service|ai\/credit-engine|ai\/subscription-engine|rate-limiter)/;
      for (const file of [...walk("app"), ...walk("components")]) {
        const src = fs.readFileSync(file, "utf8");
        if (/^["']use client["'];?/m.test(src)) {
          assert.ok(
            !serverOnlyRe.test(src),
            `Client component ${file} must not import server-only modules`
          );
        }
      }
      console.log("TEST [6. Rate-limit coverage, CSP/images, and client import boundaries] ... PASSED");
    }

    console.log("\n=== ALL AUDIT REMEDIATION SECURITY TESTS PASSED ===");
  } finally {
    setNodeEnv(originalEnv);
    __setTestTokenVerifier(null);
    prisma.subject.findFirst = origSubjectFindFirst;
    prisma.topic.findFirst = origTopicFindFirst;
    prisma.flashcardDeck.create = origDeckCreate;
    prisma.payment.findMany = origPaymentFindMany;
    prisma.note.findFirst = origNoteFindFirst;
    prisma.note.update = origNoteUpdate;
  }
}

run().catch((err) => {
  console.error("Audit remediation test suite failed:", err);
  process.exit(1);
});
