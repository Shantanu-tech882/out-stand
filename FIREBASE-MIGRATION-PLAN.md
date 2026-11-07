# Supabase to Firebase Migration Plan

Snapshot date: 2026-10-16

## Decisions and scope

- [Certain] The selected backend is Firebase Authentication plus Firebase SQL Connect on Cloud SQL for PostgreSQL.
- [Certain] The selected target region is `asia-southeast1` (Singapore), matching the source region. Firebase lists it as an available SQL Connect region, but it is unavailable for Spark plan trials; Cloud SQL must use the same region. Local IDs in `dataconnect/dataconnect.yaml` are provisional and no cloud resource has been created. Confirm project billing/trial eligibility before provisioning. [Firebase region and trial limits](https://firebase.google.com/docs/sql-connect/manage-services-and-databases)
- [Certain] Existing Supabase Auth UUIDs must remain Firebase UIDs so application rows keep the same `userId` values.
- [Certain] Existing users must set a new Firebase password. The importer does not transfer password hashes.
- [Certain] For the four non-UUID-shaped owner ID values, the user chose preserve and hold: keep their records unchanged and exclude them from import until each ID is matched to an Auth account; never normalize, delete, or attach them to an unverified account.
- [Certain] The app UI and UX should stay unchanged during the backend migration.
- [Certain] This work has not exported live user/database data, imported users, deployed a schema, provisioned Cloud SQL, sent password-reset emails, or changed production data.

## Repository inventory

### Authentication and Supabase SDK

- [Certain] Browser auth flows use Supabase compatibility paths in `app/(auth)/login/page.tsx`, `app/(auth)/signup/page.tsx`, `app/(auth)/forgot-password/page.tsx`, and `app/(auth)/reset-password/page.tsx`. The current web login/signup/reset implementation attempts Firebase first in configured cases, but still retains Supabase fallback behavior.
- [Certain] `app/(app)/settings/page.tsx` and `components/layout/top-bar.tsx` still use Supabase browser Auth for current-user/sign-out behavior.
- [Certain] The browser compatibility calls are `signInWithPassword` (login), `signUp` (signup), `resetPasswordForEmail` (forgot password), `getSession`/`exchangeCodeForSession`/`updateUser`/`signOut` (password recovery), and `getUser`/`signOut` (settings and top bar).
- [Certain] `middleware.ts` now enters through `lib/firebase/middleware.ts`. Firebase session-cookie requests bypass Supabase session lookup; when no Firebase cookie exists, the middleware can still refresh a legacy Supabase session. Middleware checks cookie presence for routing only; server pages and APIs must verify Firebase tokens before returning protected data.
- [Certain] Forty-two production pages/routes now import the bridge from `lib/firebase/auth-helper.ts`. That module still re-exports the dual Firebase/Supabase implementation from `lib/supabase/auth-helper.ts` for staged compatibility.
- [Certain] Mobile Auth still has direct Supabase use in `apps/mobile/hooks/useAuth.tsx`, `apps/mobile/lib/supabase/client.ts`, `apps/mobile/lib/api/client.ts`, and `apps/mobile/app/(auth)/reset-password.tsx`; `apps/mobile/.env.example` still documents Supabase settings.
- [Certain] Mobile direct compatibility calls are `onAuthStateChange` for legacy recovery, `signOut`, and reset-email fallback in `hooks/useAuth.tsx`; `getAccessToken` as the bearer-token fallback in `lib/api/client.ts`; and `exchangeCodeForSession`, `setSession`, recovery-state listening, `updateUser`, and `signOut` in the mobile reset-password screen. Mobile signup/sign-in already call the Firebase-first Auth context.
- [Certain] `lib/supabase/client.ts` and `lib/supabase/server.ts` remain in the repository. The root and mobile `package.json` files still depend on Supabase SDK packages. They must remain until their usages and rollback need are removed.
- [Certain] No application `supabase.from(...)` table calls or `supabase.storage...` calls were found. The Supabase relational database is accessed through Prisma.
- [Certain] Runtime Supabase code is concentrated in the Auth bridges, browser/mobile compatibility flows, and PostgreSQL connection. Remaining compatibility entry files are `lib/supabase/client.ts`, `lib/supabase/server.ts`, `lib/supabase/auth-helper.ts`, `lib/supabase/middleware.ts`, `apps/mobile/lib/supabase/client.ts`, and the Auth callers listed above. Removing the SDKs before those callers and the Prisma database paths move would break current fallback behavior.
- [Certain] The dedicated Auth export script uses the Supabase Admin Auth API and a server-only service-role key; it is a one-time migration tool, not an app runtime dependency.

### Relational data and Prisma

- [Certain] Prisma reads `DATABASE_URL` and `DIRECT_URL` in `prisma/schema.prisma`.
- [Certain] There are 22 API route files, 10 server-rendered page files, and 11 library/service files with direct Prisma references. Other APIs reach Prisma indirectly through shared billing and AI-credit services.
- [Certain] The 22 direct API route files are:

  `app/api/ai/generate-plan/route.ts`, `app/api/ai/summarize-note/route.ts`, `app/api/billing/usage/route.ts`, `app/api/billing/webhook/route.ts`, `app/api/flashcards/generate/route.ts`, `app/api/flashcards/review/route.ts`, `app/api/flashcards/route.ts`, `app/api/gamification/route.ts`, `app/api/notes/[id]/route.ts`, `app/api/notes/route.ts`, `app/api/onboarding/route.ts`, `app/api/quizzes/[id]/attempt/route.ts`, `app/api/quizzes/generate/route.ts`, `app/api/quizzes/route.ts`, `app/api/reviews/route.ts`, `app/api/schedule/route.ts`, `app/api/subjects/[id]/route.ts`, `app/api/subjects/route.ts`, `app/api/tasks/reschedule/route.ts`, `app/api/tasks/route.ts`, `app/api/tasks/session/route.ts`, and `app/api/topics/route.ts`.

- [Certain] The 10 direct Prisma page files are:

  `app/(app)/billing/page.tsx`, `app/(app)/flashcards/page.tsx`, `app/(app)/focus/page.tsx`, `app/(app)/notes/page.tsx`, `app/(app)/plan/page.tsx`, `app/(app)/quizzes/page.tsx`, `app/(app)/settings/ai-usage/page.tsx`, `app/(app)/subjects/[id]/page.tsx`, `app/(app)/subjects/page.tsx`, and `app/(app)/tutor/page.tsx`.

- [Certain] The 11 Prisma library/service files are:

  `lib/ai/credit-engine.ts`, `lib/ai/model-registry.ts`, `lib/ai/plan-persistence.ts`, `lib/billing/payment-service.ts`, `lib/db/prisma.ts`, `lib/prisma.ts`, `lib/services/analytics-engine.ts`, `lib/services/daily-metrics.ts`, `lib/services/gamification.ts`, `lib/services/smart-recommendations.ts`, and `lib/services/spaced-repetition.ts`.

- [Certain] `prisma/schema.prisma` defines 19 models: `Profile`, `Subject`, `Topic`, `StudyPreference`, `StudyPlan`, `StudyTask`, `Note`, `Quiz`, `QuizQuestion`, `QuizAttempt`, `FlashcardDeck`, `Flashcard`, `GamificationProfile`, `UserAchievement`, `AICreditReservation`, `UserSubscription`, `AIModelRegistry`, `AIUsageLog`, and `Payment`; it defines seven enums.
- [Certain] No checked-in SQL migration files were found under `prisma/` or `supabase/`.
- [Certain] A live read-only catalog comparison on 2026-10-16 matched all 19 Prisma tables and 168 scalar columns, with no missing/extra columns, PostgreSQL type mismatch, nullability mismatch, or enum mismatch. The seven enum names and labels match Prisma. No row-level values were returned or printed; the data checks returned aggregates only.
- [Certain] Exact read-only counts cover 124 database rows: `AICreditReservation` 2, `AIModelRegistry` 0, `AIUsageLog` 38, `Flashcard` 5, `FlashcardDeck` 1, `GamificationProfile` 3, `Note` 1, `Payment` 19, `Profile` 3, `Quiz` 0, `QuizAttempt` 0, `QuizQuestion` 0, `StudyPlan` 4, `StudyPreference` 3, `StudyTask` 25, `Subject` 5, `Topic` 7, `UserAchievement` 2, and `UserSubscription` 6.
- [Certain] Read-only shape checks found zero malformed canonical UUID values in the non-null record-ID and UUID relationship columns checked across those rows. All 19 primary-key constraints and all six foreign keys are validated; the six foreign keys use the expected Prisma cascade behavior, with the optional AI usage reservation reference set to null on delete. The source catalog reports 54 indexes including primary-key indexes.
- [Certain] The owner `userId` columns are text and must stay text in SQL Connect. Across all owner columns there are six distinct IDs: two UUID-shaped and four non-UUID-shaped; no empty owner IDs were found. Per-table distinct/UUID-shaped counts are:

  | Table | Distinct owner IDs | UUID-shaped |
  | --- | ---: | ---: |
  | `Profile` | 3 | 2 |
  | `Subject` | 3 | 2 |
  | `StudyPreference` | 3 | 2 |
  | `StudyPlan` | 2 | 2 |
  | `Note` | 1 | 1 |
  | `Quiz` | 0 | 0 |
  | `QuizAttempt` | 0 | 0 |
  | `FlashcardDeck` | 1 | 1 |
  | `GamificationProfile` | 3 | 2 |
  | `UserAchievement` | 1 | 1 |
  | `AICreditReservation` | 1 | 1 |
  | `UserSubscription` | 6 | 2 |
  | `AIUsageLog` | 3 | 2 |
  | `Payment` | 1 | 1 |

  These values were not printed. They must be reconciled against the Supabase Auth export and classified before owner rows are imported; database-only counts do not establish whether they are test/orphan records or valid mapped accounts.
- [Certain] The source uses quoted mixed-case table and column names. SQL Connect defaults to snake_case, so the draft now uses `@table(name: ...)` and explicit `@col(name: ...)` on all 168 scalar columns to preserve exact names. [Firebase `@col` reference](https://firebase.google.com/docs/reference/sql-connect/gql/directive)
- [Certain] Every source `DateTime` column is `timestamp without time zone`; SQL Connect `Timestamp` maps to PostgreSQL `timestamptz`. Import must preserve instants using a validated UTC interpretation of the source's naive timestamps; the local schema/emulator does not prove production values' historical timezone semantics. [Firebase supported types](https://firebase.google.com/docs/sql-connect/schemas-guide#supported-data-types)
- [Certain] The Data Connect draft covers all 19 models and seven enums. UUID-shaped row keys/relationship IDs are represented as SQL Connect `UUID`, while Firebase `userId` values and `AIModelRegistry.id` remain `String`. All observed record and relationship IDs passed the canonical UUID shape check; the importer still must cast and round-trip IDs without changing them. SQL Connect SDK generation and local emulator tests pass for Profile, Subject, Topic, Note, StudyPreference, and owner-scoped StudyPlan/StudyTask reads. This is seven of the 19 models, with plan/task writes and side-effect transactions still unported.
- [Certain] `StudyTask` and several content records contain optional subject/topic/note IDs without Prisma foreign-key relations. Those IDs must be preserved but must not be treated as enforced foreign keys unless a separately reviewed schema change adds them.

## Target architecture

1. [Certain] Web/mobile clients authenticate with Firebase Auth. Web sessions use a Firebase `__session` cookie created only after the server verifies an ID token; mobile requests use verified Firebase bearer tokens.
2. [Certain] Protected API routes verify Firebase identity before any data operation. Server-side Data Connect calls use Admin SDK impersonation with verified Firebase claims to honor owner-scoped `@auth` rules. Unrestricted Admin SDK calls are reserved for explicit migration/administration scripts; admin-only operations are marked `NO_ACCESS`. [Firebase Admin SDK guidance](https://firebase.google.com/docs/sql-connect/admin-sdk) [SQL Connect authorization](https://firebase.google.com/docs/sql-connect/authorization-and-security)
3. [Likely] Keep the existing Next.js API boundary and response shapes, then replace Prisma operations behind those routes/services with generated Data Connect operations. This allows the existing screens to keep their current UI and request contracts.
4. [Certain] Operations must scope records by Firebase UID, including indirect ownership checks through subject, plan, quiz, deck, or reservation relationships. A Firebase login check alone does not prove that a row belongs to that user.
5. [Certain] Multi-table operations must use SQL Connect transactions where the same atomicity is required. SQL Connect's `@transaction` guarantees all-or-nothing mutations, but that alone does not match the credit engine's current PostgreSQL `SERIALIZABLE` isolation and retry behavior. [SQL Connect transaction behavior](https://firebase.google.com/docs/sql-connect/mutations-guide)

## Data and identity migration sequence

1. [Certain] The read-only source schema, exact row counts, enum/nullability comparison, UUID-shape aggregates, and foreign-key validation are captured. Before target import, reconcile owner IDs, verify timestamp UTC semantics, compare payment/credit aggregates, and create and verify a restorable backup.
2. [Certain] Freeze signups and account changes for the final paginated Supabase Auth export. The exporter requires an explicit freeze acknowledgement, writes outside the repository, uses exclusive file creation, and validates a complete count manifest.
3. [Certain] Preflight Firebase UID/email collisions before import. Import legacy UUIDs unchanged as Firebase UIDs, omit password hashes, reject non-email providers until a provider migration path is approved, and stop on any collision or partial import.
4. [Certain] Use the local data exporter to read all 19 Prisma model tables in one repeatable-read transaction with `SET TRANSACTION READ ONLY`, writing an exact-count manifest outside the repository. DateTime values are preserved as source text and remain unconverted until timestamp semantics are verified; this export has not been run.
5. [Certain] Partition the complete data/Auth exports offline. Exact source UUIDs are owner-matched only when present in the Auth export; unresolved owners and all dependent rows stay unchanged in a held bucket. A non-UUID owner can leave hold only through an external mapping file with an explicit review attestation, and mappings that merge source owners are rejected.
6. [Certain] In an isolated, billing-ready target, import only the owner-matched partition with explicit source-column mapping and validated text-to-UUID casts. Compare per-table row counts, primary keys, unique constraints, foreign keys, null values, and billing/credit aggregates before connecting application traffic.
7. [Certain] Generate Firebase password-reset links only after passwordless Auth imports are verified. The Auth emulator has shown an imported email account can reset and sign in under the same UID. No production reset email has been sent.
8. [Certain] Run shadow/read comparisons and route-level checks before enabling any Firebase data path. Retain the old Supabase database and a documented rollback window until migration acceptance; do not remove Supabase packages/configuration before replacement and data checks pass.

## Security and correctness gates

- [Certain] Every client-reachable Data Connect operation needs an explicit owner-scoped authorization rule; operations default to no client access without an authorization directive. Admin SDK calls must not bypass rules in public request paths.
- [Certain] Validate direct and indirect ownership, cross-user reads/writes, nullable relationships, cascading deletes, unique constraints, and updated timestamps in emulator tests.
- [Certain] `lib/ai/credit-engine.ts` currently uses serializable transactions, bounded retries, pending-credit counters, and idempotent settlement/release. Do not port credit reservation, settlement, expiration, or reconciliation until concurrent boundary/race tests prove the replacement invariant. If SQL Connect cannot express the invariant safely, retain a narrowly scoped Firebase-managed Cloud SQL transaction service rather than weakening accounting guarantees.
- [Certain] `lib/billing/payment-service.ts` and `app/api/billing/webhook/route.ts` have conditional status transitions and transactional entitlement fulfillment/refund behavior. These require duplicate webhook, concurrent payment, refund, and idempotency tests before cutover.
- [Certain] `app/api/onboarding/route.ts` replaces profile, subject/topic, and study-preference data in a transaction. It must remain all-or-nothing after migration.
- [Certain] The live source DDL uses `timestamp without time zone`, while SQL Connect `Timestamp` uses `timestamptz`; conversion semantics remain unverified. Prove a lossless UTC interpretation on non-production fixtures and against the app's established write/read behavior before import.
- [Certain] The current Auth importer rejects OAuth/non-email identity providers. The provider mix is unknown: the safe aggregate inspector is implemented, but the local environment has no `SUPABASE_SERVICE_ROLE_KEY`, so it could not list Auth accounts. Do not paste the service key into chat or commit it; configure it locally before the read-only count/export stage.
- [Certain] The target region is selected locally as `asia-southeast1`, but no resource is provisioned. Project-level SQL Connect/Cloud SQL billing eligibility and valid Firebase credentials must be confirmed before provisioning or live export/import. The read-only Supabase database connection succeeded for the catalog and aggregate checks in this stage.

## Staged gates

1. [Certain] **Inventory and local foundation (complete locally):** preserve existing local changes; record the backend map; centralize production imports behind the Firebase Auth entry point; make Firebase session-cookie requests bypass Supabase refresh; prepare guarded Auth export/import scripts; validate the draft schema and run local Auth/Data Connect emulator tests. Dual-auth fallback remains enabled until the later cutover.
2. [Certain] **Source verification:** database structure, exact row counts, UUID-shaped record/reference IDs, and foreign-key validation are now verified read-only. Still obtain a read-only Auth provider/UID count, reconcile all non-UUID owner IDs, confirm timestamp UTC semantics, and create/verify a restorable backup. Stop if IDs, providers, data integrity, or source access do not match the migration assumptions.
3. [Certain] **Complete Data Connect contract (in progress):** the local connector now has 54 operations with reads for all 19 models. Nine authenticated reads cover Quiz/QuizQuestion/QuizAttempt, FlashcardDeck/Flashcard, GamificationProfile, UserAchievement, AICreditReservation, UserSubscription, AIModelRegistry, AIUsageLog, and Payment. The eight owner-scoped reads filter by `auth.uid`; the AI model catalog requires authentication and returns available models only. Mutations now cover all 14 user-data models: Profile, Subject, Topic, Note, StudyPreference, StudyPlan, StudyTask, Quiz, QuizQuestion, QuizAttempt, FlashcardDeck, Flashcard, GamificationProfile, and UserAchievement. The five remaining read-only models are AICreditReservation, UserSubscription, AIModelRegistry, AIUsageLog, and Payment. Two real Auth Emulator users have populated isolation tests across the 14 user-data models. XP/achievement writes are NO_ACCESS server operations; the adapter derives the UID from a verified Firebase context, and direct user-context calls are denied. Billing/credit/payment mutations and transaction parity remain unported. Prisma is still the default and all SQL Connect route flags remain off.
4. [Certain] **Isolated data import:** provision a non-production target only after project/billing readiness; import Auth and the owner-matched data partition; compare all integrity reports and run reset/sign-in checks.
5. [Certain] **Application port:** migrate the 43 files with direct Prisma references plus indirect billing/AI callers behind stable services. Keep the existing UI and route contracts unchanged; do not move billing/credit code until transactional parity gates pass.
6. [Certain] **Cutover and rollback:** freeze writes, perform the final delta/consistency pass, enable Firebase data access, monitor errors and accounting invariants, and keep the old database available read-only during the agreed rollback period.
7. [Certain] **Decommission:** remove Supabase Auth fallback, SDK dependencies, environment variables, and old database configuration only after users can reset/sign in, all application data paths use Firebase, reconciliation passes, and rollback is no longer needed.

## Work completed locally

- [Certain] Added Auth export/import planning scripts and validation that preserve legacy UIDs, reject duplicate IDs/emails and unsupported providers, and never import old passwords.
- [Certain] Added a complete-manifest data partitioner and seven tests. It imports UUID-owned rows only when the exact UID is in the Auth export, holds unresolved owners and dependent rows unchanged, requires an explicitly reviewed external map for non-UUID owners, rejects conflicting owner relationships, and checks every per-table and total count.
- [Certain] Added `scripts/export-supabase-data.ts`: it requires a separate `SUPABASE_DATABASE_URL`, reads all 19 model tables in a `RepeatableRead` transaction after `SET TRANSACTION READ ONLY`, casts source DateTime columns to text, and writes an exclusive file outside the repository. It has not been run and no export data file exists.
- [Certain] Added `scripts/partition-supabase-data.ts`: it works offline on external complete data/Auth exports, writes a single count-checked matched/held partition file outside the repository, marks timestamps unconverted, and prints counts only. It has not been run; no owner mapping file or partition data file exists.
- [Certain] Added a local SQL Connect schema/config and generated JS/Admin SDKs. The connector has 54 operations: reads for all 19 models and mutations for all 14 user-data models. Two real Auth Emulator users have populated owner-only read/update/delete tests across Profile, Subject/Topic, Note/Preference, StudyPlan/Task, Quiz/Question/Attempt, FlashcardDeck/Flashcard, GamificationProfile, and UserAchievement. Parent and optional foreign references are checked against the same owner. Gamification changes use NO_ACCESS Admin SDK operations; a server adapter accepts a verified Firebase context and derives the UID itself, while user-context calls are denied. The five billing/accounting/catalog models remain read-only in the connector and still need populated access checks plus server-only transactional mutation design. The Subjects, Notes, Topics, Quizzes (GET), Reviews (GET/POST), Flashcards (GET/POST/DELETE), and Study Tasks (GET) route groups and Subjects, Notes, Quizzes, and Flashcards server-page reads have default-off SQL Connect branches; Prisma remains the active runtime default.
- [Certain] Exact files in the local SQL Connect slice are `dataconnect/default/operations.gql`, `lib/firebase/data-connect.ts`, `tests/firebase/dataconnect-emulator.test.ts`, `package.json`, and `FIREBASE-MIGRATION-PLAN.md`. Data migration scaffolding files are `lib/firebase/data-migration.ts`, `scripts/export-supabase-data.ts`, `scripts/partition-supabase-data.ts`, `tests/firebase/data-migration.test.ts`, `package.json`, and `FIREBASE-MIGRATION-PLAN.md`. SQL Connect SDK generation wrote:
  - `dataconnect-generated/admin/index.cjs.js`, `dataconnect-generated/admin/index.d.ts`, `dataconnect-generated/admin/package.json`, `dataconnect-generated/admin/esm/index.esm.js`, `dataconnect-generated/admin/esm/package.json`
  - `dataconnect-generated/client/index.cjs.js`, `dataconnect-generated/client/index.d.ts`, `dataconnect-generated/client/package.json`, `dataconnect-generated/client/README.md`, `dataconnect-generated/client/.guides/config.json`, `dataconnect-generated/client/.guides/setup.md`, `dataconnect-generated/client/.guides/usage.md`, `dataconnect-generated/client/esm/index.esm.js`, `dataconnect-generated/client/esm/package.json`, `dataconnect-generated/client/react/index.cjs.js`, `dataconnect-generated/client/react/index.d.ts`, `dataconnect-generated/client/react/package.json`, `dataconnect-generated/client/react/README.md`, `dataconnect-generated/client/react/esm/index.esm.js`, `dataconnect-generated/client/react/esm/package.json`
- [Certain] Moved 42 production page/API imports to `lib/firebase/auth-helper.ts`; the dual-auth bridge remains for transition.
- [Certain] The path-only import edits are limited to these production files:

  ```text
  app/(app)/billing/page.tsx
  app/(app)/dashboard/page.tsx
  app/(app)/flashcards/page.tsx
  app/(app)/focus/page.tsx
  app/(app)/notes/page.tsx
  app/(app)/plan/page.tsx
  app/(app)/pricing/page.tsx
  app/(app)/progress/page.tsx
  app/(app)/quizzes/page.tsx
  app/(app)/settings/ai-usage/page.tsx
  app/(app)/subjects/[id]/page.tsx
  app/(app)/subjects/page.tsx
  app/(app)/tutor/page.tsx
  app/api/ai/generate-plan/route.ts
  app/api/ai/models/route.ts
  app/api/ai/summarize-note/route.ts
  app/api/ai/tutor/route.ts
  app/api/analytics/route.ts
  app/api/auth/session/route.ts
  app/api/billing/create-order/route.ts
  app/api/billing/history/route.ts
  app/api/billing/usage/route.ts
  app/api/billing/verify-payment/route.ts
  app/api/flashcards/generate/route.ts
  app/api/flashcards/review/route.ts
  app/api/flashcards/route.ts
  app/api/gamification/route.ts
  app/api/notes/[id]/route.ts
  app/api/notes/route.ts
  app/api/onboarding/route.ts
  app/api/quizzes/[id]/attempt/route.ts
  app/api/quizzes/generate/route.ts
  app/api/quizzes/route.ts
  app/api/reviews/route.ts
  app/api/schedule/route.ts
  app/api/subjects/[id]/route.ts
  app/api/subjects/route.ts
  app/api/tasks/reschedule/route.ts
  app/api/tasks/route.ts
  app/api/tasks/session/route.ts
  app/api/topics/route.ts
  app/api/user/subscription/route.ts
  ```
- [Certain] Added Firebase middleware that skips Supabase session lookup when a Firebase session cookie is present, while retaining legacy Supabase session support when no Firebase cookie is present.
- [Certain] Added local emulator checks for password reset with preserved UID, profile owner access, cross-user denial, and middleware behavior.
- [Certain] Added a database inspector that forces `SET TRANSACTION READ ONLY`; it can report catalog metadata, exact row counts, UUID-shape/owner-ID aggregates, and validated constraints without printing row values or database credentials.
- [Certain] Added a paginated Supabase Auth aggregate inspector that prints account/provider/UID-shape counts only. It was not able to run because the local environment contains no server-only service-role key; no Auth accounts were listed or exported.
- [Certain] Updated all 168 SQL Connect scalar-column mappings to preserve live quoted column names and aligned local index declarations with the source catalog; no production schema was deployed.
- [Certain] No Supabase package, credential, database, or production user was removed or changed.

## Default-off Subjects API adapter

- [Certain] Added a server-side SQL Connect adapter for Subjects GET/POST/PATCH/DELETE and the Subjects list/detail page reads. It verifies Firebase identity and passes impersonated claims to owner-scoped operations; when the flag is absent or false, the existing Prisma/Supabase-compatible path remains the default.
- [Certain] Preserved the current API response shape, including hyphenated record and relationship UUIDs. The Firebase UID userId is deliberately left unchanged.
- [Certain] FIREBASE_SQL_CONNECT_SUBJECTS_ENABLED is false in the example configuration. Do not enable it until the non-production data import, timestamp interpretation, and endpoint parity gates pass.
- [Certain] The adapter was validated with local unit and Data Connect emulator tests only; it has not accessed or changed production data.
## Default-off Notes API adapter

- [Certain] Added owner-scoped SQL Connect branches for Notes list/filter, create, read, patch, and delete plus the Notes and Subjects page reads, while retaining Prisma as the default backend.
- [Certain] Preserved nullable subject/topic IDs and the current response shape; UUID fields are formatted for the existing API and Firebase user IDs remain unchanged.
- [Certain] FIREBASE_SQL_CONNECT_NOTES_ENABLED is false in the example configuration. Enable it only after non-production data import and Notes endpoint parity checks pass.
- [Certain] Local unit and emulator checks cover the adapter; no production database or user data was accessed or modified.
## Default-off Topics API adapter

- [Certain] Added Topics create/update/delete SQL Connect branches in `app/api/topics/route.ts`, using the same default-off `FIREBASE_SQL_CONNECT_SUBJECTS_ENABLED` gate as Subjects. The adapter preserves the existing UUID format and topic status behavior; delete first looks up the topic under the authenticated owner, then invokes the protected delete operation. A foreign user's topic returns not-found without reaching mutation.
- [Certain] `tests/firebase/dataconnect-emulator.test.ts` exercises the Topics API adapter including cross-owner denial; typecheck, targeted ESLint, and the Auth/Data Connect emulator script pass. The emulator emitted ECONNRESET messages only while shutting down after the script reported success.
## Latest local validation (2026-10-16)

- [Certain] `npm run dataconnect:sdk:generate` completed successfully after adding the StudyPlan/Task, Quiz, Flashcard, and server-only Gamification operations; generation remained local with no deployment.
- [Certain] `npx tsc --noEmit --incremental false` exited successfully.
- [Certain] Targeted ESLint on `tests/firebase/dataconnect-emulator.test.ts` and `lib/firebase/gamification-data.ts` exited successfully.
- [Certain] `npm run test:dataconnect-schema` passed after the user-data mutation slices: 19 models, seven enums, 168 exact column mappings, 54 index definitions, and owner-read authorization checks.
- [Certain] `npm run test:dataconnect:emulator` exited with code 0 after seeding two real Auth Emulator accounts. Populated checks cover all 14 user-data models; both users can read/change only their own data, foreign references are rejected, gamification Admin operations require trusted server context, and direct user-context calls are denied. Five remaining model reads still use empty test data. Emulator shutdown printed `ECONNRESET` after the script succeeded.
- [Certain] Optional task subject/topic references were changed from nullable primary-key lookups to owner-checked list queries; this fixed an initial emulator failure for unlinked tasks. The rerun passed.
## Stage 2a: Default-off Quiz list route

- [Certain] Added lib/firebase/quiz-data.ts and a Firebase SQL Connect branch in app/api/quizzes/route.ts for GET only. The branch is controlled by FIREBASE_SQL_CONNECT_QUIZZES_ENABLED, set to false in .env.example; Prisma remains the default and the UI is unchanged.
- [Certain] The adapter pages through 100 quizzes at a time because SQL Connect defaults list results to 100, while the existing Prisma endpoint returns the complete list. It converts compact SQL Connect UUIDs to the existing hyphenated API format and preserves the quiz, question, and latest-attempt response fields.
- [Certain] Added a mapper/default-off-gate test and populated two-user Auth/Data Connect emulator assertions. Each user's adapter result contains only that user's quiz and attempt; the emulator query uses auth.uid ownership filtering.
- [Certain] npx --no-install tsx tests/firebase/quiz-data.test.ts, npx tsc --noEmit --incremental false, targeted ESLint on the route/adapter/tests, and npm run test:dataconnect:emulator all passed. The emulator script exited 0; it printed URL parser deprecation warnings during startup and ECONNRESET while shutting down after the success message.
- [Certain] Exact Stage 2a files: .env.example, app/api/quizzes/route.ts, lib/firebase/quiz-data.ts, tests/firebase/quiz-data.test.ts, tests/firebase/dataconnect-emulator.test.ts, and this plan.
- [Certain] Quiz generation and quiz-attempt POST remain on Prisma. Generation spends AI credits, and attempt completion also updates XP; those coupled flows stay together until their accounting and gamification parity is designed and tested.
- [Certain] No route flag was enabled; no production service, Supabase database, or production data was accessed or changed.

## Stage 2b: Default-off Reviews API

- [Certain] Added owner-scoped SQL Connect review-topic reads with stable 100-row pagination and an owner-checked topic update mutation. The adapter preserves the existing review list response, date calculations, topic response fields, and terminal rule where stage 5 clears nextReviewAt.
- [Certain] Added GET and POST branches to app/api/reviews/route.ts behind FIREBASE_SQL_CONNECT_REVIEWS_ENABLED=false in .env.example. Prisma remains the default; UI behavior is unchanged.
- [Certain] Two populated Auth Emulator users each created and updated their own review topics. Tests verified that each user sees only their own review record, foreign updates return not-found, stages advance, and stage 5 stores a null nextReviewAt.
- [Certain] Local SDK generation, review-gate test, typecheck, targeted ESLint, Data Connect schema validation, and Auth/Data Connect emulator tests passed. Emulator test exited 0; startup emitted a URL parser deprecation warning and shutdown printed ECONNRESET after the success result.
- [Certain] Exact Stage 2b files: .env.example, app/api/reviews/route.ts, dataconnect/default/operations.gql, dataconnect-generated/admin and client SDK outputs, lib/firebase/review-data.ts, tests/firebase/review-data.test.ts, tests/firebase/dataconnect-emulator.test.ts, and this plan.
- [Certain] No route flag was enabled; no deployment, production service, Supabase database, or production data was touched.

## Stage 2c: Default-off Flashcards API adapter

- [Certain] Added `lib/firebase/flashcard-data.ts` with owner-scoped deck/card reads (paginated at 100 rows per batch) and create/update/delete operations. The adapter normalizes compact/hyphenated UUIDs, preserves all card and deck response fields, and ensures non-owner requests return null/false without mutation.
- [Certain] Added default-off Firebase SQL Connect branches to `app/api/flashcards/route.ts` (GET, POST, DELETE) and `app/(app)/flashcards/page.tsx`, gated by `FIREBASE_SQL_CONNECT_FLASHCARDS_ENABLED=false` in `.env.example`. Prisma remains the runtime default; existing UI behavior is unchanged.
- [Certain] Flashcard generation and SM-2 review rating routes remain on Prisma because they are coupled with AI credit engine transactions and gamification XP awards.
- [Certain] Two populated Auth Emulator users verified flashcards isolation: each user sees only their own decks and cards, single deck lookup by foreign users returns null, and cross-user deck/card updates and deletions are safely rejected. Owner CRUD updates and deletes passed.
- [Certain] `npm run test:firebase-flashcard-data` (unit gate/UUID mapping), `npm run test:dataconnect-schema` (schema contract), `npx tsc --noEmit --incremental false` (0 errors), targeted ESLint, and `npm run test:dataconnect:emulator` (two-user emulator test) all passed with code 0.
- [Certain] Exact Stage 2c files: `.env.example`, `package.json`, `app/api/flashcards/route.ts`, `app/(app)/flashcards/page.tsx`, `lib/firebase/flashcard-data.ts`, `tests/firebase/flashcard-data.test.ts`, `tests/firebase/dataconnect-emulator.test.ts`, and this plan.
- [Certain] No route flag was enabled; no production service, database, or data was touched.

## Stage 2e: Default-off Quizzes server page read

- [Certain] Extended `lib/firebase/quiz-data.ts` with `QuizApiBackend` and `resolveQuizApiBackend(request?: Request)` matching the established pattern from `subject-data.ts`, `note-data.ts`, and `flashcard-data.ts`.
- [Certain] Added a default-off Firebase SQL Connect read branch to `app/(app)/quizzes/page.tsx` and unified `app/api/quizzes/route.ts` through `resolveQuizApiBackend`. Both are controlled by `FIREBASE_SQL_CONNECT_QUIZZES_ENABLED=false` in `.env.example`. Prisma remains the runtime default; UI structure, sorting (descending by quiz `createdAt`, latest attempt per quiz), data shape, and 100-batch pagination loop remain identical.
- [Certain] Quiz generation (`/api/quizzes/generate`) and attempt submission (`/api/quizzes/[id]/attempt`) remain on Prisma because they are coupled with AI credit engine transactions and gamification XP awards.
- [Certain] `tests/firebase/quiz-data.test.ts` was updated to test `resolveQuizApiBackend()` across both default/Prisma and Firebase unauthorized paths, plus UUID response mapping.
- [Certain] Exact Stage 2e files: `package.json`, `app/(app)/quizzes/page.tsx`, `app/api/quizzes/route.ts`, `lib/firebase/quiz-data.ts`, `tests/firebase/quiz-data.test.ts`, and this plan.
- [Certain] No route flag was enabled; no production service, database, or data was touched.

## Stage 2d: Default-off Study Tasks API adapter

- [Certain] Implemented `lib/firebase/task-data.ts` exposing:
  - `isFirebaseSqlConnectTasksEnabled()` checking `FIREBASE_SQL_CONNECT_TASKS_ENABLED === "true"`.
  - `resolveTaskApiBackend(request?: Request)` returning `{ kind: "firebase" | "prisma" | "unauthorized" }`.
  - `mapStudyTaskDataConnectToApi()` mapping compact Data Connect UUIDs to canonical hyphenated UUIDs and handling nullable relationships.
  - `getFirebaseTasksForApi(context, targetDate)` querying `GetMyActiveStudyPlanTasks` with day boundaries (`startOfDay`, `endOfDay`) and returning `{ tasks, plan }` sorted by `completed: ASC, createdAt: ASC`.
  - Safe CRUD mutations: `createFirebaseStudyPlanForApi`, `createFirebaseStudyTaskForApi`, `deleteFirebaseStudyTaskForApi` with strict owner-scoped checks.
- [Certain] Integrated `resolveTaskApiBackend` and `getFirebaseTasksForApi` into `app/api/tasks/route.ts` for `GET`. Prisma remains the active runtime default. Request/response contracts, date validation, and sorting remain completely identical.
- [Certain] Explicit migration boundary preserved: `PATCH /api/tasks` remains strictly on Prisma. Task completion updates `Topic.status`, invokes spaced repetition review scheduling (`triggerSpacedRepetitionOnCompletion`), and awards gamification XP (`addXpAndCheckAchievements`). Because these coupled side effects lack multi-table transactional parity in SQL Connect, they are NOT migrated partially.
- [Certain] Added `FIREBASE_SQL_CONNECT_TASKS_ENABLED="false"` to `.env.example`.
- [Certain] Registered `"test:firebase-task-data"` in `package.json` and created `tests/firebase/task-data.test.ts` covering flag toggling, unauthorized resolution for Prisma and Firebase, UUID mapping, and route error contracts.
- [Certain] Extended `tests/firebase/dataconnect-emulator.test.ts` with populated two-user study plan and study task isolation, cross-user write denial, cross-user delete denial, owner deletion, and post-deletion 0-task verification.
- [Certain] Exact Stage 2d files: `.env.example`, `package.json`, `app/api/tasks/route.ts`, `lib/firebase/task-data.ts`, `tests/firebase/task-data.test.ts`, `tests/firebase/dataconnect-emulator.test.ts`, and this plan.
- [Certain] No flag was enabled; no production service, database, or data was touched.

## Stage 2f: Default-off Plan Page read branch

- [Certain] Completed scope and parity check for `app/(app)/plan/page.tsx`:
  - Required fields: `activePlan` (`id`, `version`, `summary`, `createdAt`, `tasks` sorted by `date ASC` with `YYYY-MM-DD` strings, `priority`, `durationMinutes`, `completed`, `reason`, `subjectName`, `topicId`, `subjectId`), `subjects` (`id`, `name`, `examDate` ISO string, `topics` sorted by `createdAt ASC` with `confidence`, `status`), `weekdayMinutes` and `weekendMinutes` preferences (defaulting to 60/120 if unset).
  - Parity: Data Connect queries `GetMyStudyPlans`, `GetMySubjects`, and `GetMyStudyPreference` provide exact equivalent data scoped to `auth.uid` with identical ordering.
  - Split-Brain Risk: AI plan generation (`/api/ai/generate-plan`, `lib/ai/plan-persistence.ts`), task completion toggles (`PATCH /api/tasks`), and rescheduling (`PATCH /api/tasks/reschedule`) still persist to Prisma. If `FIREBASE_SQL_CONNECT_PLAN_PAGE_ENABLED` were enabled prematurely, newly created plans and task updates would not appear in Firebase. Thus, the flag must remain `false`.
  - Independent Flag: `FIREBASE_SQL_CONNECT_PLAN_PAGE_ENABLED="false"` was added to `.env.example` and operates independently of `FIREBASE_SQL_CONNECT_TASKS_ENABLED`.
- [Certain] Implemented `lib/firebase/plan-data.ts` exposing:
  - `isFirebaseSqlConnectPlanPageEnabled()` checking `FIREBASE_SQL_CONNECT_PLAN_PAGE_ENABLED === "true"`.
  - `resolvePlanPageBackend()` returning `{ kind: "firebase" | "prisma" | "unauthorized" }`.
  - `mapStudyPlanTaskDataConnectToPage()`, `mapStudyPlanDataConnectToPage()`, and `mapSubjectDataConnectToPage()` ensuring compact Data Connect UUIDs are converted to canonical 36-char hyphenated UUIDs, ISO dates formatted to `YYYY-MM-DD`, and priority levels mapped to `"HIGH" | "MEDIUM" | "REVIEW"`.
  - `getFirebasePlanPageData(context)` executing parallel queries for active plan, subjects with topics, and study preferences.
- [Certain] Integrated `resolvePlanPageBackend` and `getFirebasePlanPageData` into `app/(app)/plan/page.tsx`. Prisma remains the active runtime default. Props passed to `<PlanClient />`, UI behavior, and empty states remain completely unchanged.
- [Certain] Added `FIREBASE_SQL_CONNECT_PLAN_PAGE_ENABLED="false"` to `.env.example`.
- [Certain] Registered `"test:firebase-plan-data"` in `package.json` and created `tests/firebase/plan-data.test.ts` covering flag toggling, unauthorized resolution for Prisma and Firebase, UUID mapping, and topic/subject mapping.
- [Certain] Extended `tests/firebase/dataconnect-emulator.test.ts` with populated two-user Plan page isolation, subject/topic isolation, custom vs default preferences, and empty state verification after deletion.
- [Certain] Exact Stage 2f files: `.env.example`, `package.json`, `app/(app)/plan/page.tsx`, `lib/firebase/plan-data.ts`, `tests/firebase/plan-data.test.ts`, `tests/firebase/dataconnect-emulator.test.ts`, and this plan.
- [Certain] No flag was enabled; no production service, database, or data was touched.

## Stage 2g: Default-off Schedule Preferences Adapter

- [Certain] Completed scope, parity, and consistency check for study schedule preferences across `GET /api/schedule`, `PATCH /api/schedule`, `POST /api/ai/generate-plan`, `app/(app)/plan/page.tsx`, and `app/api/onboarding/route.ts`:
  - Required fields & contracts: `weekdayMinutes` (int, default 60), `weekendMinutes` (int, default 120), `preferredPeriod` (`"MORNING" | "AFTERNOON" | "EVENING" | "NIGHT" | "FLEXIBLE"`, default `"FLEXIBLE"`).
  - Validation: `weekdayMinutes` between 15 and 720, `weekendMinutes` between 15 and 720, and `preferredPeriod` in valid enum values.
  - Data Connect operations: `GetMyStudyPreference`, `CreateMyStudyPreference`, and `UpdateMyStudyPreference`.
  - Idempotent Upsert: `UpdateMyStudyPreference` updates an existing record and returns `null` if no record exists. `updateFirebaseStudyPreferenceForApi` checks for `null` and calls `createMyStudyPreference` to ensure exact semantic parity with Prisma's `prisma.studyPreference.upsert`.
  - Cross-domain alignment:
    - `GET /api/schedule` and `PATCH /api/schedule`: Read and mutate study preferences through `resolveScheduleApiBackend(request)`. Prisma remains active runtime default.
    - `POST /api/ai/generate-plan`: Aligned to read schedule context from Data Connect via `getFirebaseStudyPreferenceForApi` when `isFirebaseSqlConnectScheduleEnabled()` is true; falls back to Prisma when false.
    - `app/(app)/plan/page.tsx`: Aligned preference display (`weekdayMinutes`, `weekendMinutes`) with `isFirebaseSqlConnectScheduleEnabled()`.
    - `app/api/onboarding/route.ts`: `GET /api/onboarding` reads preference from Firebase when the schedule flag is true; `POST /api/onboarding` synchronizes the chosen schedule via idempotent `updateFirebaseStudyPreferenceForApi` when the schedule flag is true so that onboarding cannot create a preference invisible to the selected backend.
  - Independent Flag: `FIREBASE_SQL_CONNECT_SCHEDULE_ENABLED="false"` was added to `.env.example`.
- [Certain] Implemented `lib/firebase/schedule-data.ts` exposing:
  - `isFirebaseSqlConnectScheduleEnabled()` checking `FIREBASE_SQL_CONNECT_SCHEDULE_ENABLED === "true"`.
  - `resolveScheduleApiBackend()` returning `{ kind: "firebase" | "prisma" | "unauthorized" }`.
  - `mapStudyPreferenceDataConnectToApi()` ensuring Data Connect preference types match the Next.js API shape.
  - `getFirebaseStudyPreferenceForApi(context)` and `updateFirebaseStudyPreferenceForApi(context, input)` providing owner-scoped reads and idempotent upserts.
  - `DEFAULT_STUDY_PREFERENCE` constant `{ weekdayMinutes: 60, weekendMinutes: 120, preferredPeriod: "FLEXIBLE" }`.
- [Certain] Registered `"test:firebase-schedule-data"` in `package.json` and created `tests/firebase/schedule-data.test.ts` covering flag toggling, unauthorized resolution for Prisma and Firebase, Data Connect mapping, and route error/validation contracts.
- [Certain] Extended `tests/firebase/dataconnect-emulator.test.ts` with populated two-user schedule preference isolation, missing-row null returns, update-or-create upsert semantics, and cross-user isolation.
- [Certain] Exact Stage 2g files: `.env.example`, `package.json`, `app/api/schedule/route.ts`, `app/api/ai/generate-plan/route.ts`, `app/(app)/plan/page.tsx`, `app/api/onboarding/route.ts`, `lib/firebase/schedule-data.ts`, `tests/firebase/schedule-data.test.ts`, `tests/firebase/dataconnect-emulator.test.ts`, and this plan.
- [Certain] No flag was enabled; no production service, database, or data was touched.

## Verification status: executed tests vs unverified items

### Executed and Verified Tests (All Pass with Exit Code 0)
1. **Schedule Preferences Unit & Route Suite** (`npm run test:firebase-schedule-data`): Validated that `FIREBASE_SQL_CONNECT_SCHEDULE_ENABLED` is false by default, requires exact string `"true"` to enable, correctly maps Data Connect preference shapes to API responses, handles missing rows by returning `null`, and enforces 401 unauthorized checks.
2. **Plan Page Unit & Mapping Suite** (`npm run test:firebase-plan-data`): Validated that `FIREBASE_SQL_CONNECT_PLAN_PAGE_ENABLED` is false by default, requires exact string `"true"` to enable, correctly converts compact UUIDs to canonical hyphenated format across tasks, plans, and subjects, maps `date` to `YYYY-MM-DD`, and handles unauthorized states cleanly.
3. **Study Tasks Unit & Route Suite** (`npm run test:firebase-task-data`): Validated that `FIREBASE_SQL_CONNECT_TASKS_ENABLED` is false by default, requires exact string `"true"` to enable, correctly converts compact UUIDs to canonical hyphenated format across tasks and plans, handles null relationships cleanly, and enforces 401 unauthorized checks.
4. **Flashcard Unit & Mapping Suite** (`npm run test:firebase-flashcard-data`): Validated that `FIREBASE_SQL_CONNECT_FLASHCARDS_ENABLED` is false by default, requires exact string `"true"` to enable, correctly converts compact UUIDs to standard hyphenated format across decks and cards, and handles null subject/topic/review relationships cleanly.
5. **Data Connect Schema Contract Suite** (`npm run test:dataconnect-schema`): Validated 19 models, 7 enums, 168 exact column mappings, 54 index definitions, and owner-scoped read access rules against the source PostgreSQL contract.
6. **TypeScript Compilation Check** (`npx tsc --noEmit --incremental false`): Clean 0 exit with zero type errors across root web and server modules.
7. **Targeted ESLint**: Clean 0 exit across all newly added and modified adapter, route, page, and test files.
8. **Auth & Data Connect Emulator Suite** (`npm run test:dataconnect:emulator`): Exercised with two real seeded Auth emulator accounts:
   - Full 14 user-data models isolation and access control.
   - Plan page populated isolation (User 1 sees only User 1's active plan, tasks, subjects, and custom preferences 90/150; User 2 sees only User 2's plan, tasks, and default preferences 60/120).
   - Plan page empty state post-deletion (`activePlan: null`).
   - Study preferences isolation, missing-row null returns, and update/create upsert semantics.
   - Study plans & tasks populated isolation (User 1 sees only User 1's active plan/tasks; User 2 sees only User 2's).
   - Foreign task creation on another user's plan is denied (returns null).
   - Foreign task deletion is denied (returns false); owner task deletion succeeds.
   - Flashcard decks & cards populated isolation (User 1 sees only User 1's decks/cards; User 2 sees only User 2's).
   - Single-deck foreign lookup returns `null`.
   - Adapter mutations (`createFirebaseFlashcardDeckForApi`, `createFirebaseFlashcardForApi`, `updateFirebaseFlashcardDeckForApi`, `updateFirebaseFlashcardForApi`, `deleteFirebaseFlashcardForApi`, `deleteFirebaseFlashcardDeckForApi`) pass for owner and return `null`/`false` on foreign user attempts.
9. **Previous Unit Suites**:
   - `npm run test:firebase-data-migration`: 7 partition tests passing (exact manifest validation, UID matching, non-UUID owner holds, orphan checks).
   - `npm run test:firebase-subject-data`: Subject API UUID compatibility and default-off gate.
   - `npm run test:firebase-note-data`: Notes API migration gate, UUID formatting, and nullable relationship mapping.
   - `npx tsx tests/firebase/quiz-data.test.ts`: Quiz route gate and response mapping.
   - `npx tsx tests/firebase/review-data.test.ts`: Reviews API flag and stage mapping.
   - `npm run test:firebase-middleware`: Firebase session-cookie bypass and missing auth redirection.

### Unverified and Pending Items (Strictly Guarded / Do Not Run)
1. **Live Supabase Auth Inspection & Export**: `scripts/inspect-supabase-auth-users.ts` and `scripts/export-supabase-auth-users.ts` have not run because no `SUPABASE_SERVICE_ROLE_KEY` is configured locally. The live user account and provider distribution remains uninspected.
2. **Live Database Data Export & Partitioning**: `scripts/export-supabase-data.ts` and `scripts/partition-supabase-data.ts` have not run against live production data. No export data files or owner mapping files exist.
3. **Timestamp Timezone Semantics**: Supabase source uses `timestamp without time zone` while SQL Connect uses `timestamptz`. Lossless conversion on historical production records remains unproven on live fixtures.
4. **Remote Cloud Resources**: No remote Cloud SQL instance or Firebase Data Connect service has been provisioned in `asia-southeast1`. All testing has occurred on the local loopback emulator (`127.0.0.1`).
5. **Direct Remote Database Write Tests**: Explicitly prohibited against the remote AWS pooler `DATABASE_URL`.
6. **Billing, Payment & AI Credit Concurrency**: Serializable credit reservation/settlement and webhook entitlement idempotency have not been ported or tested in SQL Connect; they remain strictly on Prisma.

## Remaining Prisma-backed features inventory

The following files across API routes, server pages, and library services remain actively backed by Prisma (with SQL Connect flags either off or unported):

1. **Study Plan & Task Execution**:
   - `app/api/tasks/route.ts`: List (has default-off SQL Connect branch; Prisma is runtime default); PATCH (task completion with coupled spaced repetition and gamification XP stays on Prisma).
   - `app/api/tasks/reschedule/route.ts`: Reschedule overdue study tasks.
   - `app/api/tasks/session/route.ts`: Log study task session duration.
   - `app/api/schedule/route.ts`: Fetch date-scoped study tasks for schedule views (has default-off SQL Connect branch for study preferences; task reads/writes and Prisma preference fallback remain runtime default).
   - `app/(app)/plan/page.tsx`: Server page loading active study plan and task backlog (has default-off SQL Connect read branch; Prisma is runtime default).
   - `app/(app)/focus/page.tsx`: Server page loading today's study tasks.
   - `lib/ai/plan-persistence.ts`: Transactional persistence for study plans and study tasks.

2. **AI Generation & Model Registry**:
   - `app/api/ai/generate-plan/route.ts`: Generates study plans via AI and persists them with credit deduction.
   - `app/api/ai/summarize-note/route.ts`: Note summarization with credit deduction.
   - `app/api/ai/tutor/route.ts`: AI tutor interactive chat with credit deduction.
   - `app/api/ai/models/route.ts`: Dynamic model registry and tier availability.
   - `app/(app)/tutor/page.tsx`: Server page for AI tutor workspace.
   - `lib/ai/credit-engine.ts`: Credit reservation, settlement, and release engine.
   - `lib/ai/model-registry.ts`: Model definitions and pricing queries.

3. **Billing, Subscriptions & Payment Transactions**:
   - `app/api/billing/create-order/route.ts`: Creates payment gateway orders.
   - `app/api/billing/verify-payment/route.ts`: Verifies payment signatures and updates subscription status.
   - `app/api/billing/history/route.ts`: Payment history listing.
   - `app/api/billing/usage/route.ts`: Current billing cycle usage and credit balances.
   - `app/api/billing/webhook/route.ts`: Webhook handler for external payment provider events.
   - `app/api/user/subscription/route.ts`: Current user subscription status and tier.
   - `app/(app)/billing/page.tsx`: Billing and subscription dashboard.
   - `app/(app)/pricing/page.tsx`: Subscription plans and pricing page.
   - `app/(app)/settings/ai-usage/page.tsx`: Detailed AI token/credit consumption logs.
   - `lib/billing/payment-service.ts`: Payment record creation and fulfillment logic.

4. **Coupled Content Operations**:
   - `app/api/quizzes/generate/route.ts`: Generates AI quizzes with credit reservation and question batch persistence.
   - `app/api/quizzes/[id]/attempt/route.ts`: Records quiz attempts and increments gamification XP.
   - `app/api/flashcards/generate/route.ts`: Generates AI flashcards with credit reservation and deck/card creation.
   - `app/api/flashcards/review/route.ts`: Records SM-2 flashcard reviews and awards gamification XP.
   - `app/(app)/quizzes/page.tsx`: Server-rendered quizzes list (has default-off SQL Connect read branch; Prisma is runtime default).

5. **Onboarding, Analytics & Gamification Services**:
   - `app/api/onboarding/route.ts`: Multi-table atomic transaction replacing Profile, Subjects, Topics, and StudyPreference.
   - `app/api/gamification/route.ts`: Fetches gamification profile, streaks, and user achievements.
   - `app/api/analytics/route.ts`: Aggregates study time, subject distribution, and completion metrics.
   - `app/(app)/progress/page.tsx`: Progress and performance dashboard.
   - `app/(app)/dashboard/page.tsx`: Main dashboard overview aggregating tasks, streaks, and subject summaries.
   - `lib/services/analytics-engine.ts`: Study metrics aggregation.
   - `lib/services/daily-metrics.ts`: Daily study streak and session aggregations.
   - `lib/services/gamification.ts`: XP, level calculation, and badge criteria evaluation.
   - `lib/services/smart-recommendations.ts`: Topic weakness heuristics.
   - `lib/services/spaced-repetition.ts`: SM-2 interval calculations.

## Billing and credit test safety gate

- [Certain] The local .env and .env.local DATABASE_URL values point to aws-0-ap-southeast-1.pooler.supabase.com:6543 with database name postgres. Credentials were not displayed.
- [Certain] No Prisma write test was run against the configured Supabase URL because it is remote and unverified as isolated. The credit-accounting test was attempted with DATABASE_URL and DIRECT_URL overridden to 127.0.0.1 on a fresh SQL Connect emulator; it stopped during its first setup because Prisma expected PostgreSQL enum public.SubscriptionTier but the emulator schema defines subscription_tier. Cleanup lost its database connection as the emulator shut down; emulator data was reset and no Supabase data was touched.
- [Certain] Billing/credit migration and validation remain pending. Next, design server-only SQL Connect mutations and emulator fixtures for concurrent reservations, settlement/release idempotency, pending-credit reconciliation, subscription entitlements, payment verification, and rollback behavior. Do not point write tests at the current DATABASE_URL.
- [Certain] A read-only Prisma db pull --print completed against the same loopback emulator and exposed its PostgreSQL enum naming, confirming the local endpoint without changing the Prisma schema. The billing-atomic and subscription security suites remain unrun; the existing Prisma test suite is not interchangeable with the SQL Connect emulator schema.

