# SmartStudy AI — Persistent Security Handoff

> **PERSISTENT CONTEXT DOCUMENT FOR FUTURE CLAUDE CODE & ANTIGRAVITY SESSIONS**
> *Last Verified Repository State: September 2026*
> *Target Branch: architecture/mobile-first-migration*

---

## 1. Project

- **Name:** SmartStudy AI
- **Description:** Full-stack AI-powered study SaaS providing personalized study planning, intelligent tutoring, spaced repetition flashcards, note summarization, and practice quiz generation.
- **Web Architecture:** Next.js 14 App Router (`app/`), React 18, Tailwind CSS, Lucide icons.
- **Database & ORM:** Prisma ORM 6.19.3 + Supabase PostgreSQL (`prisma/schema.prisma`).
- **Mobile Application:** Expo SDK 57 / React Native 0.86 in `apps/mobile` using Expo Router and React 19.
- **Monorepo Layout:** npm workspaces (`packages/*`, `apps/*`).
- **Billing Provider:** Razorpay (Subscriptions & Extra Credit Packs).
- **AI Providers:** NVIDIA NIM, Google Gemini, Anthropic Claude (unified via `lib/ai/`).

---

## 2. Current Billing Status

Razorpay **TEST Mode** has successfully completed an end-to-end integration and verification flow:

$$\text{SmartStudy} \longrightarrow \text{Razorpay TEST order} \longrightarrow \text{Netbanking TEST payment} \longrightarrow \text{Success} \longrightarrow \text{Server verification} \longrightarrow \text{Payment PAID} \longrightarrow \text{+100 AI credits}$$

- **Verified Transaction:** Top-up pack purchase of +100 credits in Razorpay Test Mode.
- **Observed Balance Change:** User AI credit balance successfully increased from **11,200** to **11,300**.
- **Credentials Policy:** No production API keys, live secrets, webhook secrets, payment signatures, or personal financial credentials are committed to version control. All credentials must remain strictly in local environment variables (`.env` / `.env.local` / Supabase vault).

---

## 3. Existing Billing Security Architecture

The following security controls and mechanisms are currently implemented and verified in the source code:

1. **Server-Authoritative Product & Price Lookup**
   - Implemented in `lib/billing/payment-service.ts` (`createPaymentOrder`).
   - Prices and credit entitlements are derived strictly from server-defined constants in `lib/ai/model-registry.ts` (`SUBSCRIPTION_ENTITLEMENTS` and `CREDIT_PACKS`).
   - Client requests cannot dictate amounts, currency, or credit quantities.

2. **Genuine Razorpay Orders API**
   - `createRazorpayOrder` in `lib/billing/payment-service.ts` calls `https://api.razorpay.com/v1/orders` using HTTP Basic Auth (`RAZORPAY_KEY_ID:RAZORPAY_KEY_SECRET`).
   - Orders are created server-side prior to client checkout.

3. **Mandatory Payment Signature Verification**
   - Implemented in `lib/billing/payment-service.ts` (`verifyAndProcessPayment`) and `app/api/billing/webhook/route.ts`.
   - Reconstructs HMAC-SHA256 digests from `order_id|payment_id` (or raw webhook body).

4. **Timing-Safe Signature Comparison**
   - Implemented using Node.js `crypto.timingSafeEqual(sigBuffer, expBuffer)`.
   - Length checks precede comparison to prevent buffer mismatch exceptions while preventing timing side-channel attacks.

5. **Atomic Payment Fulfillment**
   - Handled inside `prisma.$transaction(async (tx) => { ... })` in both `payment-service.ts` and `webhook/route.ts`.
   - Marking the payment as `PAID` and granting the subscription tier / extra credits occur within the same transactional unit.

6. **Conditional Payment Status Transition**
   - Status updates use `tx.payment.updateMany({ where: { id, status: { not: "PAID" } }, data: { status: "PAID", ... } })`.
   - If the payment was already transitioned to `PAID`, `updateResult.count === 0`, preventing re-execution of fulfillment logic.

7. **Transaction-Aware Entitlement Fulfillment**
   - `setUserSubscriptionTier` and `addPurchasedCredits` in `lib/ai/subscription-engine.ts` accept an optional `{ tx?: Prisma.TransactionClient }` parameter, allowing atomic participation in parent transactions without connection deadlocks or partial state commits.

8. **Duplicate Verification Protection**
   - `verifyAndProcessPayment` performs a fast-path check: if `payment.status === "PAID"`, it immediately returns `{ success: true, alreadyProcessed: true }` with current subscription status without double-crediting.

9. **Concurrent Verify & Webhook Protection**
   - Both client-driven `/api/billing/verify-payment` and Razorpay `/api/billing/webhook` race conditions are synchronized via atomic row updates (`status: { not: "PAID" }`). Only one thread captures the row and fulfills entitlement; the loser receives `alreadyProcessed: true`.

10. **AI Credit Reservation State Machine**
    - Implemented in `lib/ai/credit-engine.ts` using `AICreditReservation`.
    - Lifecycle: `PENDING` $\rightarrow$ `SETTLED` (on AI completion) OR `RELEASED` (on AI failure) OR `STALE_UNKNOWN` / `EXPIRED` (watchdog recovery).
    - Prevents AI usage overdrafts during long-running streaming completions.

11. **Serializable Credit Transactions**
    - Credit reservations and reconciliations run under PostgreSQL `Serializable` transaction isolation (`Prisma.TransactionIsolationLevel.Serializable`).

12. **Retry Handling for Serialization Conflicts**
    - `withSerializableRetry` in `lib/ai/credit-engine.ts` catches Postgres serialization failures (`40001`, `P2034`, deadlock `40P01`) and retries up to 5 times with exponential backoff and jitter.

13. **Reservation-Linked AI Usage Logs**
    - `settleCreditReservation` and `releaseCreditReservation` create an `AIUsageLog` tied to `reservationId` (`@unique` foreign key in Prisma).
    - Guarantees exactly one usage log per reservation, preventing double-billing.

14. **User Ownership Checks**
    - Order creation, verification, and usage logging bind `userId` from authenticated session contexts (`getAuthenticatedUser`), preventing cross-user fulfillment.

15. **Universal Authentication Support (Bearer JWT + Cookies)**
    - `lib/supabase/auth-helper.ts` provides `getAuthenticatedUser(request)`.
    - Extracts `Authorization: Bearer <token>` for mobile apps (Expo/React Native) and falls back to Supabase auth cookies for Web browser sessions.

---

## 4. Existing Tests

All existing tests have been verified by live execution in this environment:

### 1. `tests/concurrency/credit-accounting.test.ts`
- **Execution Command:** `npx tsx tests/concurrency/credit-accounting.test.ts`
- **Verification Status:** **100% PASSED (8 of 8 scenarios passed)**
- **What it proves:**
  1. *Scenario 1:* Two concurrent reservations at boundary (1 credit remaining) $\rightarrow$ exactly 1 succeeds, 1 rejected with `INSUFFICIENT_CREDITS`.
  2. *Scenario 2:* Ten concurrent reservations against 3 available credits $\rightarrow$ exactly 3 succeed, 7 rejected, unique reservation IDs allocated, all 3 settled cleanly.
  3. *Scenario 3:* Exact credit-boundary reservation (cost 2) succeeds and subsequent 1-credit request is rejected.
  4. *Scenario 4:* Duplicate settlement idempotency $\rightarrow$ second settlement flags `alreadySettled`, creates exactly 1 `AIUsageLog`.
  5. *Scenario 5:* Duplicate release idempotency $\rightarrow$ second release flags `alreadyReleased`, decrements `pendingCredits` once.
  6. *Scenario 6:* Settlement racing release $\rightarrow$ cannot release a settled reservation; cannot settle a released reservation.
  7. *Scenario 7:* Reservation crossing a billing cycle renewal $\rightarrow$ pending reservations persist across monthly rollover; settlement credits are attributed to the originating billing cycle.
  8. *Scenario 8:* Stale/crash watchdog $\rightarrow$ `PENDING` transitions to `STALE_UNKNOWN` after 15m (still holding balance to prevent overdrafts), and transitions to `EXPIRED` after 24h, releasing pending credits back to available balance.

### 2. `tests/concurrency/billing-atomic.test.ts`
- **Execution Command:** `npx tsx tests/concurrency/billing-atomic.test.ts`
- **Verification Status:** **100% PASSED (4 of 4 scenarios passed)**
- **What it proves:**
  1. *Scenario 1:* Successful transaction grants credits and transitions `Payment.status` to `PAID` atomically.
  2. *Scenario 2:* Fulfillment crash inside transaction rolls back `Payment.status` to `PENDING` without partial credit grants.
  3. *Scenario 3:* Concurrent client verification and server webhook calls fulfill entitlement exactly once (`fulfillmentCount === 1`).
  4. *Scenario 4:* Retry after a transient failure successfully fulfills entitlement without duplicate credit assignment.

### 3. `tests/security/m01-rate-limiting.test.ts`
- **Execution Command:** `npx tsx tests/security/m01-rate-limiting.test.ts`
- **Verification Status:** **100% PASSED (18 of 18 scenarios passed)**
- **What it proves:**
  1. Requests below limits are allowed; request exceeding quota returns HTTP 429.
  2. RFC-compliant headers (`Retry-After`, `X-RateLimit-Limit`, `X-RateLimit-Remaining`).
  3. Key isolation per authenticated user (`user:${userId}`) and per client IP (`ip:${clientIp}`).
  4. Platform trusted proxy headers (`x-vercel-forwarded-for`, `cf-connecting-ip`, `x-real-ip`) take precedence over untrusted `x-forwarded-for`.
  5. Fail-closed production guards: unconfigured Redis, network failures, or timeouts return HTTP 503 and never fall back to memory.
  6. Bounded 2.5s request timeout aborts hung Redis calls and fails closed to HTTP 503.
  7. Concurrent increments on the same key are serialized accurately without dropped counts.
  8. Documents mathematical boundary-burst characteristics across fixed-window transitions.
  9. Partial Redis pipeline failure and malformed/missing TTL handling fail closed or default cleanly without `NaN`.
  10. Excessive billing requests are intercepted before Razorpay order creation; excessive AI requests are intercepted before credit checks or external AI calls.

---

## 5. Important Existing Fixes — DO NOT REGRESS

The following architectural fixes were previously implemented to resolve critical environment/runtime defects. **Do not remove or alter these without explicit approval:**

### 1. PWA Development Fix
- **Problem:** In development, Webpack HMR generates new chunk hashes on each change. A cache-first service worker would serve stale `/_next/static/` runtime chunks, triggering `TypeError: Cannot read properties of undefined (reading 'call')`.
- **Implementation in `components/providers/pwa-provider.tsx`:**
  - Service worker registration is **production-only**: `if (process.env.NODE_ENV === "production") navigator.serviceWorker.register("/sw.js")`.
  - In development, the provider iterates and calls `registration.unregister()` to clear any stale workers.
- **Implementation in `public/sw.js`:**
  - Never caches API requests (`/api/*`) or non-GET requests.
  - Bypasses caching for webpack runtime chunks (`url.pathname.includes("webpack")`).

### 2. Dashboard Client/Server Boundary
- **Problem:** Importing server-side subscription engines (`lib/ai/subscription-engine.ts`) directly into client components pulls in `prisma` and Node.js backend modules, causing client bundling failures.
- **Implementation:** `UserEntitlementStatus` and model definitions are provided to React client components via `components/providers/user-data-provider.tsx` using `/api/user/subscription` and `/api/onboarding` API fetches. Client components must consume `useUserData()`.

### 3. Next.js Lockfile Workaround
- **Location:** Line 1 of `next.config.mjs`:
  ```js
  process.env.NEXT_IGNORE_INCORRECT_LOCKFILE = "1";
  ```
- **Reason:** Required to bypass Next 14.2.35 lockfile and SWC native patcher mismatch caused by the npm workspace monorepo layout (`packages/*`, `apps/*`).
- **Rule:** Do not remove this flag unless a coordinated Next.js/npm workspace upgrade validates clean builds without it.

---

## 6. Mobile Architecture

The mobile application is located in `apps/mobile` and is integrated with the web backend:

- **Framework:** Expo SDK 57 (`"expo": "~57.0.24"`), React Native 0.86, React 19.
- **Routing:** Expo Router (`"expo-router": "~57.0.22"`).
- **Authentication Storage:** Hardware-backed `expo-secure-store` via `SecureStorageAdapter` in `apps/mobile/lib/storage/secure-storage.ts`.
- **Supabase Client:** `@supabase/supabase-js` configured with `persistSession: true` and `detectSessionInUrl: false` (`apps/mobile/lib/supabase/client.ts`).
- **API Communication:** `ApiClient` in `apps/mobile/lib/api/client.ts` automatically attaches `Authorization: Bearer <session.access_token>` to every authenticated request.
- **Shared Code:** `@smartstudy/shared` workspace dependency provides shared models, schemas, and types.
- **Backend Parity:** The mobile client connects to the exact same Next.js App Router backend (`/api/*`).
- **CRITICAL SECURITY INVARIANT:** When modifying backend authentication or middleware, **never** assume requests only carry browser cookies. Bearer token support in `lib/supabase/auth-helper.ts` must always remain functional.

---

## 7. Security Audit — CURRENT FINDINGS

The latest read-only audit revealed the following findings across the codebase.

> [!IMPORTANT]
> **Audit findings are investigations, not automatic truths.** Always verify findings against actual code before proposing or applying fixes.

### CRITICAL
- **C-01: Insecure Direct Subscription Self-Upgrade**
  - *Location:* `app/api/user/subscription/route.ts` (lines 39–64).
  - *Verified Reality:* The `POST` handler accepts `{ tier }` directly from any authenticated user and calls `setUserSubscriptionTier(user.id, tier)` without payment verification or administrative authorization checks. An authenticated user can self-promote to `ULTRA` and acquire unlimited credits without paying.

### HIGH
- **H-01: Payment Amount/Currency/Capture Status Verification Needs Strengthening**
  - *Location:* `lib/billing/payment-service.ts` (`verifyAndProcessPayment`).
  - *Verified Reality:* Payment signature verification checks HMAC matching of `orderId|paymentId`. However, it does not query Razorpay's API (`/v1/payments/{paymentId}`) to verify that the payment entity has `status === "captured"`, that the captured amount matches `payment.amount * 100`, and that currency is `"INR"`.
- **H-02: Refund & Dispute Lifecycle Handling is Missing**
  - *Location:* `app/api/billing/webhook/route.ts`.
  - *Verified Reality:* The webhook handler only handles `payment.captured`, `order.paid`, and `payment.failed`. Events such as `payment.refunded`, `refund.processed`, or `payment.dispute.created` are unhandled, leaving `Payment.status` unchanged and subscriptions/credits unrevoked after refunds.
- **H-03: AI Credit Stale-Reservation Watchdog Not Scheduled in Production**
  - *Location:* `lib/ai/credit-engine.ts` (`reconcileStaleReservations`).
  - *Verified Reality:* The reconciliation function is implemented and thoroughly tested in unit tests, but no scheduled cron, route handler (e.g., `/api/cron/billing`), or background worker invokes it in production.
- **H-04: Admin Identification Based on Email Requires Stronger Protection [REMEDIATED & CLOSED]**
  - *Location:* `lib/ai/subscription-engine.ts` (`isUserAdmin`), `lib/supabase/auth-helper.ts`, `lib/firebase/auth-helper.ts`, `lib/ai/credit-engine.ts`.
  - *Remediation Status:* **REMEDIATED & CLOSED**. Authoritative email verification is enforced (`emailVerified: boolean`). Supabase strictly requires `Boolean(user.email_confirmed_at)` with no generic `confirmed_at` fallback. Dedicated `SMARTSTUDY_ADMIN_EMAILS` (requires `emailVerified === true`) and `SMARTSTUDY_ADMIN_UIDS` (immutable UIDs only) prevent cross-matching or unverified impersonation. Live Firebase Admin user lookup verifies freshness before granting email admin privileges to fail closed against stale token/cookie claims. All 8 API routes and 5 server pages forward normalized verification. Full test suite (`tests/security/h04-admin-email-verification.test.ts`) passes 29/29 tests.
  - *Future Enhancements Recorded:*
    1. Add production guards (`process.env.NODE_ENV === "production"`) to Firebase test verifier setter functions in `lib/firebase/admin.ts`.
    2. Consider provider-specific Firebase and Supabase UID allowlists (`SMARTSTUDY_ADMIN_FIREBASE_UIDS` vs `SMARTSTUDY_ADMIN_SUPABASE_UIDS`) or prefixing.

### MEDIUM
- **M-01: Rate Limiting is Absent [REMEDIATED & CLOSED (APPLICATION LEVEL)]**
  - *Location:* `lib/rate-limiter.ts`, `app/api/billing/create-order/route.ts`, `app/api/billing/verify-payment/route.ts`, `app/api/auth/session/route.ts`, `app/api/ai/*`.
  - *Remediation Status:* **REMEDIATED & CLOSED**. Implemented a centralized rate-limiting abstraction (`lib/rate-limiter.ts`) supporting distributed Redis in production (`UPSTASH_REDIS_REST_URL`/`UPSTASH_REDIS_REST_TOKEN`) and memory-safe sliding-window limiter in local development/tests. In production, Redis failures fail closed with HTTP 503 rather than silently bypassing rate limits. Enforced policies:
    - `POST /api/billing/create-order`: 5 req/min per authenticated user (`user:${userId}`).
    - `POST /api/billing/verify-payment`: 10 req/min per authenticated user (`user:${userId}`).
    - `POST /api/auth/session`: 15 req/min per trusted client IP (`ip:${clientIp}`).
    - AI generation routes (`/api/ai/tutor`, `/api/quizzes/generate`, `/api/flashcards/generate`, `/api/ai/summarize-note`, `/api/ai/generate-plan`): 20 req/min per authenticated user (`user:${userId}`).
    Rate limit responses strictly follow RFC standard headers (`Retry-After`, `X-RateLimit-Limit`, `X-RateLimit-Remaining`) and HTTP 429. Trusted client IP extraction prioritizes platform headers (`x-vercel-forwarded-for`, `cf-connecting-ip`, `x-real-ip`) over untrusted `x-forwarded-for`.
  - *Hardening Patch Applied:*
    - Explicit bounded timeout (2.5 seconds) configured via `AbortController` on Upstash Redis REST calls. Network stalls, timeouts, and connection hangs fail closed immediately to HTTP 503.
    - Full pipeline error checking across all commands (`INCR`, `PEXPIRE`, `PTTL`) to fail closed on partial failures and avoid un-expiring keys.
    - Robust fallback for negative (`-1`), missing, or `NaN` TTLs to default window duration.
  - *Verification Completed:*
    - `tests/security/m01-rate-limiting.test.ts`: **18 / 18 PASSED (100%)** covering quotas, headers, window expiry, user/IP isolation, header spoofing protection, 503 fail-closed behavior, memory implementation, shared Redis instances, fast-path billing/AI interceptors, request timeouts, concurrency, boundary bursts, partial pipeline errors, and malformed TTLs.
    - `tests/security/h04-admin-email-verification.test.ts`: **29 / 29 PASSED**.
    - `tests/firebase/server-auth-abstraction.test.ts`: **12 / 12 PASSED**.
    - `npx tsc --noEmit`: Clean (0 errors).
    - `npm run lint`: Clean (0 errors/warnings).
    - `npm run build`: Clean (38/38 routes compiled successfully).
  - *Production Infrastructure Readiness & Operational Boundaries (UNVERIFIED):*
    - **Code remediation is complete and verified with deterministic mocks.**
    - **Live Upstash Redis connectivity has NOT been configured or tested** against live external cloud infrastructure.
    - **Production trusted-proxy and client IP stripping behavior remains unverified** against live edge hosting environments.
    - Live production requires provisioning `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` in the production vault; if unconfigured, routes fail closed safely with HTTP 503.
- **M-02: Webhook Payload Normalization for `order.paid` May Be Incomplete [REMEDIATED & CLOSED]**
  - *Location:* `app/api/billing/webhook/route.ts`, `tests/security/m02-webhook-normalization.test.ts`.
  - *Remediation Status:* **REMEDIATED & CLOSED**. Fully normalized Razorpay webhook payload extraction, eliminated synthetic payment IDs (`wh_${Date.now()}`), fixed the idempotency short-circuit to permit safe provider payment ID backfilling on subsequent `payment.captured` events, enforced exact paise amount and currency checks for `order.paid` and `payment.captured`, prevented cross-order identifier reassignment and conflicting payment ID overwrites, and added a bounded self-healing Razorpay API fallback lookup (`GET /v1/payments/{paymentId}`) for refunds arriving prior to identifier backfilling.
  - *Verification Completed:*
    - `tests/security/m02-webhook-normalization.test.ts`: **20 / 20 PASSED (100%)** covering pure `order.paid`, `payment.captured` backfilling, duplicate deliveries, refund after reconciliation, refund before reconciliation with self-healing provider lookup, provider 503 retryable behavior, underpayment/overpayment rejection, currency mismatch rejection, missing amount rejection, conflicting payment ID rejection, cross-order ID mismatch rejection, terminal-state protection (REFUNDED/FAILED cannot transition to PAID), out-of-order `payment.authorized` handling, partial refund manual review preservation, dispute lifecycle handling, and provider timeout fail-closed behavior.
    - `tests/security/m01-rate-limiting.test.ts`: **18 / 18 PASSED**.
    - `tests/security/h04-admin-email-verification.test.ts`: **29 / 29 PASSED**.
    - `tests/firebase/server-auth-abstraction.test.ts`: **12 / 12 PASSED**.
    - `npx tsc --noEmit`: Clean (0 errors).
    - `npm run lint`: Clean (0 errors/warnings).
    - `npm run build`: Clean (38/38 routes compiled successfully).
  - *Operational Boundaries & Live Infrastructure Status:*
    - **Code remediation is complete and verified with deterministic offline mocks.**
    - Tests requiring live Supabase database connectivity (`sec01-webhook-lifecycle.test.ts`, `h02-refund-lifecycle.test.ts`, `h01-razorpay-verification.test.ts`) require an active reachable database pooler (`aws-0-ap-southeast-1.pooler.supabase.com:6543`), while unit and security suites run deterministically offline with in-memory database mocks.
- **M-03: Repeated Subscription Purchases May Reset an Active Billing Cycle [NEXT UNRESOLVED FINDING]**
  - *Location:* `lib/ai/subscription-engine.ts` (`setUserSubscriptionTier`).
  - *Verified Reality:* Resetting the tier resets `renewsAt` to `now + 30 days` rather than extending from the remaining balance date or proration.

### LOW / INFO
- **L-01: `providerPaymentId` Lacks Database Unique Constraint**
  - *Location:* `prisma/schema.prisma` (`Payment` model line 323).
  - *Verified Reality:* `providerPaymentId` is indexed or nullable but lacks `@unique`, relying entirely on application code to prevent duplicate assignment.
- **L-02: Credit Balance Columns Lack Database-Level Non-Negative CHECK Constraints**
  - *Location:* `prisma/schema.prisma` (`UserSubscription` model).
  - *Verified Reality:* `monthlyCredits`, `extraCredits`, and `pendingCredits` lack PostgreSQL `CHECK (... >= 0)` constraints.
- **L-03: Webhook Secret Falls Back to API Key Secret**
  - *Location:* `app/api/billing/webhook/route.ts` (line 17).
  - *Verified Reality:* `const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || process.env.RAZORPAY_KEY_SECRET;`. Falling back to the API key secret can result in unexpected verification failures if Razorpay webhook signing secrets differ from API secrets.

---

## 8. Current Remediation Order

Remediate security findings systematically across discrete phases. **Do not fix everything at once:**

1. **Phase 1: Secure/Remove `POST /api/user/subscription` (C-01)**
   - Remove or restrict `POST /api/user/subscription` to administrative privileges or delete the handler entirely so client self-upgrades are impossible.
2. **Phase 2: Authoritative Razorpay Verification (H-01)**
   - Enhance `verifyAndProcessPayment` to verify payment capture status, amount, and currency with Razorpay's API before entitlement fulfillment.
3. **Phase 3: Refund & Dispute Lifecycle (H-02)**
   - Add webhook handlers for refund and dispute events, updating `Payment.status = "REFUNDED"` and revoking corresponding entitlements.
4. **Phase 4: Production Stale Reservation Reconciliation (H-03)**
   - Expose a secure, token-protected cron endpoint (e.g. `/api/cron/reconcile-credits`) to periodically invoke `reconcileStaleReservations`.
5. **Phase 5: Secure Administrative Identity (H-04) [COMPLETED]**
   - Enforce email verification checks across Supabase and Firebase, isolate UID and email allowlists, establish session freshness checking, and forward normalized identity across all application routes and server pages.
6. **Phase 6: Webhook & Rate Limiting Enhancements (M-01 [REMEDIATED], M-02 [REMEDIATED], M-03 [NEXT])**
   - Add API rate limiting (M-01 [REMEDIATED & CLOSED (APPLICATION LEVEL)]); normalize Razorpay webhook payloads and reconcile payment identifiers (M-02 [REMEDIATED & CLOSED]); handle subscription renewal cycle extensions (M-03 [NEXT UNRESOLVED FINDING]).
7. **Phase 7: Database Defense-in-Depth (L-01, L-02, L-03)**
   - Add unique constraints, SQL check constraints, and isolate `RAZORPAY_WEBHOOK_SECRET`.

---

## 9. Agent Operating Rules

Before ANY code modification, any AI agent (Claude Code, Antigravity, or others) must adhere to these rules:

1. **Read this file** (`SECURITY-HANDOFF.md`) before making any decisions.
2. **Inspect the actual implementation** in the repository rather than relying on assumed behavior.
3. **Confirm the relevant finding** by checking current code and line numbers.
4. **Explain the intended change** clearly to the user before editing.
5. **Change only the requested security issue** — keep edits scoped and surgical.
6. **Preserve unrelated architecture** (do not alter database structures, layouts, or features outside scope).
7. **Never expose secrets** — no API keys, secrets, or access tokens in code, artifacts, or logs.
8. **Never make real payment transactions** — only use test mode or mock assertions.
9. **Never modify production data** — work strictly within test/development boundaries.
10. **Never run destructive database migrations** (`migrate reset`, `drop table`) without explicit consent.
11. **Never introduce mock payment fulfillment** in production routes.
12. **Never weaken authentication or authorization** — preserve both cookie and Bearer token paths.
13. **Add regression/security tests** for every security fix.
14. **Run relevant tests** after changes (`tests/concurrency/*.test.ts`).
15. **Run TypeScript validation** (`npx tsc --noEmit` / `npm run mobile:typecheck`).
16. **Run ESLint** (`npm run lint`).
17. **Run production build** when appropriate (`npm run build`).
18. **Review `git diff`** carefully before declaring completion.

---

## 10. Definition of Security Success

The ultimate objective is defense-in-depth where:

- Client input is **never authoritative** for money, tiers, or credit amounts.
- Payment must be **genuinely captured** by the provider before fulfilling entitlements.
- Payment **amount and currency** must match server records exactly.
- Signatures must be verified with **timing-safe** comparison.
- Users **cannot fulfill** another user's order or claim another user's credits.
- Payment fulfillment is **strictly idempotent and exactly-once**.
- Concurrent verification and webhook deliveries **cannot duplicate entitlements**.
- Refunds and disputes have **deterministic revocation semantics**.
- AI reservations **cannot permanently freeze** balances on failures or crashes.
- Credit balances **cannot become negative**.
- Privileged operations require **strong, verified authorization**.
- Abuse is prevented through **rate limiting**.
- Sensitive secrets **never reach clients or logs**.
- All security invariants are backed by **automated regression tests**.
