# Phase 10E.3.1.1 — Independent Architecture Review

**Date**: 2026-11-11
**Reviewer**: Claude (independent verification against current source)
**Scope**: Read-only audit. No files modified. No packages installed. No database mutations. No git operations.

---

## Area A: Backend / API Correctness

### Subjects API

| Endpoint | File | Exports | Status |
|---|---|---|---|
| `GET /api/subjects` | `app/api/subjects/route.ts` (line 9) | ✅ Exists | Lists all subjects for authenticated user with topics included |
| `POST /api/subjects` | `app/api/subjects/route.ts` (line 37) | ✅ Exists | Creates subject; validates `name` (string, non-empty) and `examDate` (required) |
| `GET /api/subjects/[id]` | `app/api/subjects/[id]/route.ts` | ❌ **MISSING** | No GET export. Only PATCH and DELETE exist. |
| `PATCH /api/subjects/[id]` | `app/api/subjects/[id]/route.ts` (line 9) | ✅ Exists | Updates subject; verifies ownership via `findFirst({ where: { id, userId } })` |
| `DELETE /api/subjects/[id]` | `app/api/subjects/[id]/route.ts` (line 72) | ✅ Exists | Deletes subject; same ownership check. Cascade deletes topics via Prisma schema. |

### Topics API

| Endpoint | File | Exports | Status |
|---|---|---|---|
| `POST /api/topics` | `app/api/topics/route.ts` (line 10) | ✅ Exists | Creates topic under subject; validates subject ownership |
| `PATCH /api/topics` | `app/api/topics/route.ts` (line 53) | ✅ Exists | Updates confidence/status; auto-calculates status from confidence |
| `DELETE /api/topics` | `app/api/topics/route.ts` (line 97) | ✅ Exists | Deletes by `?id=` query param; verifies ownership through subject relation |
| `GET /api/topics/[id]` | — | ❌ Does not exist | No single-topic route file exists |

### Auth Scoping Verification

All existing endpoints use `resolveSubjectApiBackend(request)` which resolves to one of:
- `"firebase"` — Firebase Data Connect with user impersonation (`authClaims.sub = user.id`)
- `"prisma"` — Prisma queries scoped by `userId: backend.userId`
- `"unauthorized"` — returns 401

**Finding**: Every mutation (POST/PATCH/DELETE) verifies ownership before acting. No cross-user data access is possible. Auth scoping is **CORRECT** across both backends.

### Dual-Backend Response Shape Differences

| Field | Prisma Backend | Firebase Backend | Mobile Type (`SubjectItem`) |
|---|---|---|---|
| `id` | UUID (Prisma format) | Hyphenated UUID (via `toApiUuid()`) | `string` ✅ |
| `userId` | Included | Not included | Not expected ✅ |
| `name` | Included | Included | `string` ✅ |
| `examDate` | ISO datetime string | String | `string` ✅ |
| `topics[].confidence` | `number` | `number` | `number` ✅ |
| `topics[].status` | `"PENDING"\|"WEAK"\|"COMPLETED"` | Same | Same ✅ |
| `topics[].reviewStage` | Included | Not included | `optional` ✅ |
| `topics[].nextReviewAt` | Included | Not included | `optional` ✅ |
| `createdAt`, `updatedAt` | Included | Not included | Not expected ✅ |

**Finding**: Mobile `SubjectItem` type uses optional fields for backend-specific extras. Both backends produce compatible responses. **NO MISMATCH**.

### Critical Missing Endpoint

`GET /api/subjects/[id]` does not exist as an API route. The web app works around this because `app/(app)/subjects/[id]/page.tsx` is a React Server Component that queries Prisma/Firebase directly (lines 40-54, server-side only). The mobile app cannot do this — it must call HTTP API endpoints via `ApiClient`. This is the **primary blocker** for mobile subject detail.

---

## Area B: Mobile Implementation Architecture

### Route Structure (Verified)

```
apps/mobile/app/
├── _layout.tsx          — Root Stack (SafeAreaProvider, AuthProvider, AuthRouteGuard)
├── index.tsx            — Redirect to /(tabs)
├── (tabs)/
│   ├── _layout.tsx      — 5-tab layout (expo-router/js-tabs, useSafeAreaInsets)
│   ├── index.tsx        — Dashboard coordinator (6 modular components)
│   ├── subjects.tsx     — PLACEHOLDER ("Phase 10E.2 Planned")
│   ├── plan.tsx         — PLACEHOLDER ("Phase 10E.3 Planned")
│   ├── tools.tsx        — PLACEHOLDER
│   └── profile.tsx      — User identity + sign-out
└── (auth)/
    ├── _layout.tsx      — Auth group layout
    ├── login.tsx         — Login screen
    ├── signup.tsx        — Signup screen
    ├── forgot-password.tsx  — Password reset request
    └── reset-password.tsx   — Password reset form
```

### Missing Route: Subject Detail

No `apps/mobile/app/subjects/[id].tsx` exists. For proper navigation architecture, this should be a **top-level stack screen** (not inside `(tabs)/`) so it pushes over the tab bar when navigating from the subjects list. This requires registering a new `<Stack.Screen name="subjects/[id]" />` in `app/_layout.tsx`.

### Service Layer Inventory

| Service | File | Methods | Status |
|---|---|---|---|
| `subjectService` | `services/subject-service.ts` | `getSubjects()` | ⚠️ Incomplete (1 of 5 methods) |
| `taskService` | `services/task-service.ts` | `getTasks()`, `setCompleted()` | ✅ Complete for current needs |
| `analyticsService` | `services/analytics-service.ts` | `getAnalytics()` | ✅ Complete |
| `gamificationService` | `services/gamification-service.ts` | `getGamification()` | ✅ Complete |
| `topicService` | — | — | ❌ Does not exist |

All services use the singleton `apiClient` from `lib/api/client.ts` which:
- Reads `EXPO_PUBLIC_API_URL` (or falls back to `http://localhost:3000`)
- Injects Firebase ID token (priority) or Supabase access token
- Auto-retries on 401 with a forced token refresh
- Returns typed responses via generics

### API Client Auth Flow

```
Request → getFirebaseIdToken() → Bearer header
                ↓ (if null)
        getSupabaseAccessToken() → Bearer header
                ↓ (if null)
        No auth header
                ↓ (on 401 response)
        Retry with getFirebaseIdToken(true) [force refresh]
```

**Finding**: Auth flow is correct and robust. Firebase takes priority, Supabase is fallback. Auto-retry handles token expiry gracefully.

### Dashboard Architecture (Phase 10E.2 — Complete)

The dashboard at `(tabs)/index.tsx` is correctly modularized:
- 6 presentation components in `components/dashboard/`
- 4 independent service calls with per-section error states
- Pull-to-refresh with `handleRefresh`
- Optimistic task toggle with rollback on failure
- `useSafeAreaInsets()` for dynamic Android safe area

---

## Area C: Data Consistency

### Prisma Schema Analysis

**Subject Model** (`prisma/schema.prisma`):
- `id`: UUID primary key
- `userId`: String, indexed (`@@index([userId])`)
- `name`: String
- `examDate`: DateTime
- `topics`: `Topic[]` relation
- `createdAt`, `updatedAt`: auto-managed

**Topic Model**:
- `id`: UUID primary key
- `subjectId`: String, indexed (`@@index([subjectId])`)
- `subject`: `@relation(onDelete: Cascade)` — deleting a subject cascade-deletes all topics
- `name`: String
- `confidence`: Int, `@default(3)`
- `status`: `TopicStatus` enum (`PENDING | WEAK | COMPLETED`), `@default(PENDING)`
- `reviewStage`, `lastReviewedAt`, `nextReviewAt`: spaced repetition fields

**Finding**: Cascade deletion is correctly configured. No orphan topics can exist after subject deletion.

### Status Auto-Calculation

In `app/api/topics/route.ts` PATCH handler:
```
confidence <= 2 → status = "WEAK" (unless explicitly "COMPLETED")
confidence > 2  → status = "PENDING" (unless explicitly "COMPLETED")
```

This matches `lib/services/analytics-engine.ts` weak topic detection: `t.status === "WEAK" || t.confidence <= 2`.

**Finding**: Status calculation is consistent between the API and analytics engine. No data integrity risk.

### Firebase Data Connect Consistency

Firebase operations use `userOptions.impersonate.authClaims.sub = user.id` for all queries and mutations. UUID conversion between Prisma format and Data Connect format is handled by `toApiUuid()` and `toDataConnectUuid()` helper functions in `lib/firebase/subject-data.ts`.

**Finding**: Both backends maintain consistent data semantics despite different storage engines.

---

## Area D: APK Release Readiness

### EAS Configuration (`apps/mobile/eas.json`)

| Profile | Build Type | Distribution | Status |
|---|---|---|---|
| `development` | APK | — | ✅ Dev builds |
| `preview` | APK | `internal` | ✅ Internal testing |
| `production` | `{}` (empty) | — | ⚠️ Defaults to AAB |

### App Configuration (`apps/mobile/app.json`)

- Name: "SmartStudy AI"
- Version: `0.1.0`
- Android package: `com.smartstudy.app`
- Scheme: `smartstudy`
- Plugins: `expo-router`, `expo-secure-store`
- Typed routes: enabled
- EAS project ID: `701b967a-920b-48b2-96f1-dc5091bc25df`
- Owner: `shaw6969s-team`

### Blockers for Production APK

1. **API URL**: `.env` contains `EXPO_PUBLIC_API_URL=http://192.168.29.217:3000` (LAN IP only). No `.env.production` exists. The default fallback in `api/client.ts` is `http://localhost:3000`. Neither works for a production APK.

2. **Production EAS profile**: Empty `{}` — defaults to AAB (Android App Bundle) for Play Store distribution, not direct APK. Must add `"android": { "buildType": "apk" }` for direct distribution.

3. **No signing configuration in source**: EAS Cloud manages credentials, which is fine for cloud builds. Local builds would need a keystore.

4. **No production environment file**: EAS Build can inject env vars from `eas.json` `env` field or from EAS Secrets, but neither is configured.

**Finding**: Preview APK builds work for internal testing. Production APK requires: (1) public HTTPS API URL, (2) EAS production profile update, (3) environment variable configuration.

---

## Area E: "Get the App" Architecture

### Current State

- **No `/download` page exists** anywhere in `app/` directory
- **No APK hosting or download infrastructure** is configured
- **No QR code generation** is implemented
- **No version display or SHA-256 verification** mechanism exists

### Web Security Headers (`next.config.mjs`)

The Next.js config sets security headers including `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and others. A `/download` page would inherit these headers, which is appropriate for security.

### Recommendation

A `/download` page should be deferred until:
1. A production APK is built and hosted (e.g., on GitHub Releases, S3, or EAS Update)
2. The API URL is configured for production
3. The page can display: version, download link, QR code, file size, SHA-256 hash

This is a non-blocking item — no existing functionality depends on it.

---

## Area F: Final Verdict and Discrepancy Matrix

### Antigravity Claims vs Source Truth

| # | Claim | Verified? | Notes |
|---|---|---|---|
| 1 | GET/POST `/api/subjects` works | ✅ YES | Both handlers exist and are properly auth-scoped |
| 2 | PATCH/DELETE `/api/subjects/[id]` works | ✅ YES | Both handlers exist with ownership verification |
| 3 | GET `/api/subjects/[id]` is missing | ✅ CONFIRMED | Critical: no GET export in route file |
| 4 | POST/PATCH/DELETE `/api/topics` works | ✅ YES | All three handlers exist with proper auth |
| 5 | Mobile subject-service is incomplete | ✅ CONFIRMED | Only `getSubjects()` exists |
| 6 | Mobile topic-service is missing | ✅ CONFIRMED | File does not exist |
| 7 | Mobile subject detail screen is missing | ✅ CONFIRMED | No route file exists |
| 8 | EAS preview supports APK | ✅ YES | `buildType: "apk"` configured |
| 9 | Production needs public API URL | ✅ CONFIRMED | Only LAN IP configured |
| 10 | `/download` page does not exist | ✅ CONFIRMED | No route exists |

### Risk Assessment

| Risk Level | Items | Count |
|---|---|---|
| **HIGH** | Missing GET endpoint, No production API URL | 2 |
| **MEDIUM** | Incomplete subject-service, Missing topic-service, Missing subject detail route | 3 |
| **LOW** | No `/download` page, Production EAS profile empty | 2 |

### Architectural Soundness

The existing architecture is **sound and well-designed**:
- Dual-backend abstraction (`resolveSubjectApiBackend`) cleanly separates Prisma and Firebase paths
- Auth bridge (`getAuthenticatedUser`) handles Firebase-first with Supabase fallback
- Mobile API client follows consistent patterns across all services
- Dashboard modularization with independent error states is a strong pattern
- Cascade deletion prevents orphan data
- Safe area handling is consistent across all screens

### Implementation Readiness

All missing pieces follow existing, proven patterns:
- The GET handler reuses `resolveSubjectApiBackend` + ownership check (same as PATCH/DELETE)
- New mobile services follow the `apiClient.method<Type>()` pattern (same as existing 4 services)
- The subject detail screen follows Expo Router stack conventions (same as auth screens)

**No new architectural decisions are required.** All work is pattern-following implementation.

---

## Confirmation Statement

**This review was conducted in read-only mode.** No source files were modified. No packages were installed. No configuration was changed. No database operations were performed. No git operations were executed. No environment variables were modified. No secrets were exposed.
