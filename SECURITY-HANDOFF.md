# SmartStudy AI — Persistent Security Handoff

> **PERSISTENT CONTEXT DOCUMENT FOR FUTURE CLAUDE CODE & ANTIGRAVITY SESSIONS**
> *Last Verified Repository State: September 26, 2026 (N-1/N-2 remediated; pure unit tests, tsc, lint, production build green)*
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
   - `createRazorpayOrder` in `lib/billing/payment-service.ts` calls `POST https://api.razorpay.com/v1/orders` using HTTP Basic Auth (`RAZORPAY_KEY_ID:RAZORPAY_KEY_SECRET`).
   - Orders are created server-side prior to client checkout. The provider-issued `order.id` (required to be a string starting with `order_`) is stored in `Payment.providerOrderId` and returned to the client as the checkout order ID. No local or mock order ID is generated or sent to checkout.
   - The returned order's `amount` and `currency` must exactly match the request; a missing/malformed `id`, an amount/currency mismatch, or any HTTP/network error fails closed (throws before any payment row is created).
   - The `receipt` sent to Razorpay is an internal `rcpt_<timestamp>_<hex>` reference only — it is never used as an order ID.
   - Missing or blank `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` fails closed before any network or database call.
   - *Verification (2026-09-26):* pure unit tests with mocked `fetch` (`tests/security/n01-razorpay-orders-api.test.ts`, Part A: A1–A5) cover the request shape, Basic Auth, paise amount, amount/currency echo-match, malformed provider payloads, invalid amounts, and fail-closed paths. DB-backed and live Razorpay TEST-mode end-to-end verification have not been performed in this environment.

3. **Mandatory Payment Signature Verification**
   - Implemented in `lib/billing/payment-service.ts` (`verifyAndProcessPayment`) and `app/api/billing/webhook/route.ts`.
   - Reconstructs HMAC-SHA256 digests from `order_id|payment_id` (or raw webhook body).

4. **Timing-Safe Signature Comparison**
   - Checkout-response verification (`verifyRazorpayCheckoutSignature` in `lib/billing/payment-service.ts`) reconstructs the expected HMAC-SHA256 over `orderId|paymentId` and compares it with Node.js `crypto.timingSafeEqual` after an explicit equal-length guard, so malformed or different-length signatures return `false` cleanly instead of throwing a buffer-mismatch exception. (Prior code compared with plain `!==`; hardened 2026-09-26. Invalid-signature failure semantics are unchanged: the payment is marked `FAILED` and `"Invalid payment signature."` is thrown.)
   - Webhook verification (`app/api/billing/webhook/route.ts`) already used length-guarded `crypto.timingSafeEqual` on the raw request body; unchanged.
   - *Verification (2026-09-26):* pure unit tests (`tests/security/n01-razorpay-orders-api.test.ts`, Part A: A6–A8) cover valid-HMAC acceptance, wrong same-length HMAC rejection, and malformed/different-length signature handling without exceptions.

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
- **H-04: Admin Identification Based on Email Requires Stronger Protection**
  - *Location:* `lib/ai/subscription-engine.ts` (`isUserAdmin`).
  - *Verified Reality:* Admin status is determined by checking `SMARTSTUDY_ADMIN_EMAILS`. Relying purely on email strings without validating email confirmation status or using database-backed role/claims is susceptible to unconfirmed account impersonation.

### MEDIUM
- **M-01: Rate Limiting is Absent**
  - *Location:* `middleware.ts`, `app/api/*`.
  - *Verified Reality:* There is no rate limiter (e.g., Upstash / Redis / memory token bucket) protecting `/api/billing/*`, `/api/ai/*`, or auth endpoints against brute-force or abuse.
- **M-02: Webhook Payload Normalization for `order.paid` May Be Incomplete**
  - *Location:* `app/api/billing/webhook/route.ts` (lines 57–63).
  - *Verified Reality:* The route extracts `orderId = payload.payload?.payment?.entity?.order_id`. In pure `order.paid` events where no `payment` entity is nested in the root payload, `orderId` resolves to undefined and the event is dropped.
- **M-03: Repeated Subscription Purchases May Reset an Active Billing Cycle**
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
5. **Phase 5: Secure Administrative Identity (H-04)**
   - Enforce email verification checks and transition admin authorization to role-based access control or verified Supabase custom claims.
6. **Phase 6: Webhook & Rate Limiting Enhancements (M-01, M-02, M-03)**
   - Add API rate limiting; normalize Razorpay webhook payloads; handle subscription renewal cycle extensions.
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
