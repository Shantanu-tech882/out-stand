import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { __setTestTokenVerifier } from "../../lib/firebase/admin";
import { sanitizeBillingClientMessage } from "../../lib/billing/client-error";
import {
  isPaymentsEnabled,
  PAYMENTS_UNAVAILABLE_CODE,
  PAYMENTS_UNAVAILABLE_MESSAGE,
} from "../../lib/billing/payments-config";

function createMockJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${header}.${body}.sig`;
}

async function main() {
  console.log("==================================================");
  console.log("RUNNING PAYMENTS FEATURE FLAG VERIFICATION SUITE");
  console.log("==================================================");

  const prevPublic = process.env.NEXT_PUBLIC_PAYMENTS_ENABLED;
  const prevServer = process.env.PAYMENTS_ENABLED;

  try {
    // 1. Feature flag defaults to true when unset or "true"
    delete process.env.NEXT_PUBLIC_PAYMENTS_ENABLED;
    delete process.env.PAYMENTS_ENABLED;
    assert.strictEqual(isPaymentsEnabled(), true);

    process.env.NEXT_PUBLIC_PAYMENTS_ENABLED = "true";
    assert.strictEqual(isPaymentsEnabled(), true);

    // Returns false when either NEXT_PUBLIC_PAYMENTS_ENABLED or PAYMENTS_ENABLED is "false"
    process.env.NEXT_PUBLIC_PAYMENTS_ENABLED = "false";
    assert.strictEqual(isPaymentsEnabled(), false);

    delete process.env.NEXT_PUBLIC_PAYMENTS_ENABLED;
    process.env.PAYMENTS_ENABLED = " FALSE ";
    assert.strictEqual(isPaymentsEnabled(), false);
    console.log("  PASS: 1. isPaymentsEnabled() handles default true and fail-closed false env flags");

    // 2. Client error sanitizer preserves PAYMENTS_UNAVAILABLE_MESSAGE on 503
    assert.strictEqual(
      sanitizeBillingClientMessage(PAYMENTS_UNAVAILABLE_MESSAGE, 503),
      PAYMENTS_UNAVAILABLE_MESSAGE
    );
    console.log("  PASS: 2. sanitizeBillingClientMessage preserves temporary unavailability copy on HTTP 503");

    // 3. Server routes return 503 with PAYMENTS_TEMPORARILY_UNAVAILABLE when disabled (without touching Razorpay)
    const validToken = createMockJwt({
      iss: "https://securetoken.google.com/smartstudy-ai",
      aud: "smartstudy-ai",
      sub: "pay_flag_user_1",
      email: "student@smartstudy.ai",
      email_verified: true,
    });

    __setTestTokenVerifier((async () => ({
      uid: "pay_flag_user_1",
      email: "student@smartstudy.ai",
      email_verified: true,
      aud: "smartstudy-ai",
      auth_time: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 3600,
      iat: Math.floor(Date.now() / 1000),
      iss: "https://securetoken.google.com/smartstudy-ai",
      sub: "pay_flag_user_1",
      firebase: { identities: {}, sign_in_provider: "custom" },
    })) as any);

    const createOrderRoute = await import("../../app/api/billing/create-order/route");
    const verifyPaymentRoute = await import("../../app/api/billing/verify-payment/route");

    process.env.NEXT_PUBLIC_PAYMENTS_ENABLED = "false";

    // Unauthenticated still returns 401 first
    const unauthOrderRes = await createOrderRoute.POST(
      new Request("http://localhost/api/billing/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "SUBSCRIPTION", tier: "PRO" }),
      })
    );
    assert.strictEqual(unauthOrderRes.status, 401);

    // Authenticated create-order fails closed with 503 without invoking Razorpay or rate limiters
    const orderRes = await createOrderRoute.POST(
      new Request("http://localhost/api/billing/create-order", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${validToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ type: "SUBSCRIPTION", tier: "PRO" }),
      })
    );
    assert.strictEqual(orderRes.status, 503);
    const orderJson = await orderRes.json();
    assert.strictEqual(orderJson.error, PAYMENTS_UNAVAILABLE_MESSAGE);
    assert.strictEqual(orderJson.code, PAYMENTS_UNAVAILABLE_CODE);

    // Authenticated verify-payment fails closed with 503
    const verifyRes = await verifyPaymentRoute.POST(
      new Request("http://localhost/api/billing/verify-payment", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${validToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          orderId: "order_1",
          paymentId: "pay_1",
          signature: "sig_1",
        }),
      })
    );
    assert.strictEqual(verifyRes.status, 503);
    const verifyJson = await verifyRes.json();
    assert.strictEqual(verifyJson.error, PAYMENTS_UNAVAILABLE_MESSAGE);
    assert.strictEqual(verifyJson.code, PAYMENTS_UNAVAILABLE_CODE);
    console.log("  PASS: 3. create-order & verify-payment return 503 PAYMENTS_TEMPORARILY_UNAVAILABLE when paused");

    // 4. UI & free-tier isolation contracts
    const pricingPageSrc = fs.readFileSync(path.resolve("app/(app)/pricing/page.tsx"), "utf8");
    const pricingClientSrc = fs.readFileSync(path.resolve("app/(app)/pricing/pricing-client.tsx"), "utf8");
    const billingPageSrc = fs.readFileSync(path.resolve("app/(app)/billing/page.tsx"), "utf8");
    const billingClientSrc = fs.readFileSync(path.resolve("app/(app)/billing/billing-client.tsx"), "utf8");
    const bannerSrc = fs.readFileSync(path.resolve("components/billing/payments-unavailable-banner.tsx"), "utf8");
    const envExampleSrc = fs.readFileSync(path.resolve(".env.example"), "utf8");

    assert.ok(pricingPageSrc.includes("paymentsEnabled={isPaymentsEnabled()}"));
    assert.ok(billingPageSrc.includes("paymentsEnabled={isPaymentsEnabled()}"));
    assert.ok(bannerSrc.includes("Payments Temporarily Unavailable"));
    assert.ok(
      bannerSrc.includes(
        "Paid subscriptions and credit pack purchases are temporarily unavailable. You can continue using all AI Study Tutor, Study Planner, Notes, Quizzes, and Flashcards features under the Free plan."
      )
    );
    assert.ok(!bannerSrc.toLowerCase().includes("razorpay"));

    assert.ok(pricingClientSrc.includes("<PaymentsUnavailableBanner />"));
    assert.ok(pricingClientSrc.includes("if (!paymentsEnabled || isPaidActive || tier === \"FREE\""));
    assert.ok(pricingClientSrc.includes("if (!paymentsEnabled) return;"));
    assert.ok(pricingClientSrc.includes("Temporarily Unavailable"));

    assert.ok(billingClientSrc.includes("<PaymentsUnavailableBanner />"));
    assert.ok(billingClientSrc.includes("if (!paymentsEnabled) return;"));
    assert.ok(billingClientSrc.includes("Temporarily Unavailable"));
    assert.ok(envExampleSrc.includes('NEXT_PUBLIC_PAYMENTS_ENABLED="true"'));

    // Ensure Free AI endpoints & billing read endpoints remain unblocked
    for (const rel of [
      "app/api/billing/usage/route.ts",
      "app/api/billing/history/route.ts",
      "app/api/user/subscription/route.ts",
      "app/api/ai/tutor/route.ts",
      "app/api/ai/generate-plan/route.ts",
      "app/api/ai/summarize-note/route.ts",
      "app/api/quizzes/generate/route.ts",
      "app/api/flashcards/generate/route.ts",
    ]) {
      const src = fs.readFileSync(path.resolve(rel), "utf8");
      assert.ok(!src.includes("isPaymentsEnabled"), `${rel} must never block Free plan features`);
    }

    console.log("  PASS: 4. PricingClient & BillingClient render notice + disabled CTAs and Free AI routes remain unblocked");
    console.log("\n=== ALL PAYMENTS FEATURE FLAG TESTS PASSED ===");
  } finally {
    __setTestTokenVerifier(null);
    if (prevPublic === undefined) delete process.env.NEXT_PUBLIC_PAYMENTS_ENABLED;
    else process.env.NEXT_PUBLIC_PAYMENTS_ENABLED = prevPublic;
    if (prevServer === undefined) delete process.env.PAYMENTS_ENABLED;
    else process.env.PAYMENTS_ENABLED = prevServer;
  }
}

main().catch((err) => {
  console.error("Payments feature flag test failed:", err);
  process.exit(1);
});
