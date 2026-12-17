# Phase 10E.3.1.2 - Architecture Reconciliation Before Implementation

**Date**: 2026-11-11
**Reviewer**: Claude (independent reconciliation against current source)
**Scope**: Read-only audit. No files modified. No packages installed. No database mutations. No git operations.

---

## Note on Prior Reports

The `phase10e3_1_implementation_preparation.md` file referenced by the task does NOT exist in the repository. Only `phase10e3_1_1_claude_architecture_review.md` exists (3 lines, truncated draft due to tooling failure). This reconciliation therefore re-verifies all 10 Antigravity claims directly against current source code and records the ground truth.

---

## 1. Verified Facts

### 1.1 Does GET /api/subjects/[id] actually exist?

**NO.** The file `app/api/subjects/[id]/route.ts` exists and exports only **PATCH** (line 9) and **DELETE** (line 72). There is no `GET` export. Any `GET /api/subjects/<uuid>` request returns Next.js's default 405 Method Not Allowed.

- File: `app/api/subjects/[id]/route.ts`
- Exports: `PATCH` (line 9), `DELETE` (line 72)
- Missing: `GET`

The web app's subject detail page (`app/(app)/subjects/[id]/page.tsx`) does NOT call this API endpoint. It is a React Server Component that queries Prisma/Firebase directly on the server (lines 40-54). This is a critical distinction: the web app works without `GET /api/subjects/[id]`, but the mobile app cannot — it must use the HTTP API.

### 1.2 Does the mobile subject-detail route exist?

**NO.** There is no file at `apps/mobile/app/subjects/[id].tsx` or any variant. The glob `apps/mobile/app/**/*[id]*` returns zero subject-related matches. The only mobile subjects file is the placeholder `apps/mobile/app/(tabs)/subjects.tsx` (a static "Phase 10E.2 Planned" screen).

- Searched: `apps/mobile/app/**/*` (13 files total)
- Subject-detail route: **absent**

### 1.3 Does that route currently call the missing endpoint?

**N/A.** The mobile route does not exist, so it makes no calls. However, the web client `app/(app)/subjects/[id]/subject-detail-client.tsx` calls topic endpoints via relative `fetch()`:
- `POST /api/topics` (line 62)
- `PATCH /api/topics` (lines 88, 124)
- `DELETE /api/topics?id=<id>` (line 146)
- `DELETE /api/subjects/<id>` (line 164)

None of these call `GET /api/subjects/[id]` — the web uses server-side data fetching instead.

### 1.4 What exact response structure does each backend return?

**Prisma path** (`GET /api/subjects`, line 21-26):
```json
[{
  "id": "uuid",
  "userId": "string",
  "name": "string",
  "examDate": "2026-12-01T00:00:00.000Z",
  "createdAt": "...",
  "updatedAt": "...",
  "topics": [{
    "id": "uuid",
    "subjectId": "uuid",
    "name": "string",
    "confidence": 3,
    "status": "PENDING|WEAK|COMPLETED",
    "reviewStage": 0,
    "lastReviewedAt": null,
    "nextReviewAt": null,
    "createdAt": "...",
    "updatedAt": "..."
  }]
}]
```

**Firebase Data Connect path** (via `getFirebaseSubjectsForApi` -> `mapSubjectDataConnectToApi`):
```json
[{
  "id": "hyphenated-uuid",
  "name": "string",
  "examDate": "string",
  "topics": [{
    "id": "hyphenated-uuid",
    "subjectId": "hyphenated-uuid",
    "name": "string",
    "confidence": 3,
    "status": "PENDING|WEAK|COMPLETED"
  }]
}]
```

Key difference: Prisma includes `userId`, `createdAt`, `updatedAt`, `reviewStage`, `lastReviewedAt`, `nextReviewAt` on topics. Firebase path does not (depends on Data Connect schema fields exposed by `getMySubjects` query).

Mobile type `SubjectItem` (in `apps/mobile/types/index.ts` lines 33-47) expects: `id`, `name`, `examDate`, optional `color`, optional `topicsCount`, optional `topics[]` with `id`, `name`, `confidence`, `status`, optional `reviewStage`, optional `nextReviewAt`. This is compatible with both backends.

### 1.5 Are Firebase Data Connect and Prisma implementations both properly scoped?

**YES**, both paths enforce user ownership:

- **Prisma**: `prisma.subject.findMany({ where: { userId: backend.userId } })` (subjects/route.ts:21). Topic ops verify via `existing.subject.userId !== backend.userId` (topics/route.ts:76, 122).
- **Firebase**: `getFirebaseDataConnectContext` impersonates the authenticated user via `authClaims.sub = user.id` (data-connect.ts:28-29) and passes `userOptions` with `{ impersonate: { authClaims } }` to all operations. Data Connect authorization rules enforce per-user scoping.
- **Auth resolution**: `resolveSubjectApiBackend` (subject-data.ts:56-70) calls either `getFirebaseDataConnectContext(request)` (if `FIREBASE_SQL_CONNECT_SUBJECTS_ENABLED=true`) or `getAuthenticatedUser(request)`. Both verify the token cryptographically before extracting the user ID.

No cross-user data exposure is possible through either path.

### 1.6 Which subject/topic operations already exist vs missing?

| Operation | Backend API | Mobile Service | Web Client |
|---|---|---|---|
| List subjects | `GET /api/subjects` | `subjectService.getSubjects()` | `SubjectsClient` (server fetch) |
| Get single subject | **MISSING** | **MISSING** | Server Component direct query |
| Create subject | `POST /api/subjects` | **MISSING** | `AddSubjectModal` |
| Update subject | `PATCH /api/subjects/[id]` | **MISSING** | `EditSubjectModal` |
| Delete subject | `DELETE /api/subjects/[id]` | **MISSING** | `ConfirmDeleteModal` |
| Create topic | `POST /api/topics` | **MISSING** | `subject-detail-client.tsx` |
| Update topic | `PATCH /api/topics` | **MISSING** | `subject-detail-client.tsx` |
| Delete topic | `DELETE /api/topics?id=` | **MISSING** | `subject-detail-client.tsx` |

### 1.7 Does the mobile service layer follow existing API client conventions?

**YES.** The pattern is consistent across all 4 existing services:
- `subject-service.ts`: `apiClient.get<T>("/api/...")`
- `task-service.ts`: `apiClient.get<T>()`, `apiClient.patch<T>()`
- `analytics-service.ts`: `apiClient.get<T>()`
- `gamification-service.ts`: `apiClient.get<T>()`

All use the singleton `apiClient` from `lib/api/client.ts`, which handles Firebase ID token injection, retry on 401, and typed error mapping. New services should follow the same pattern.

### 1.8 Are there additional issues that could break existing functionality?

**NO breaking issues found.** Dashboard, study plan, analytics, and auth all function independently of the missing subject-detail endpoint. The dashboard's `SubjectProgressSection` fetches via `subjectService.getSubjects()` (list endpoint), which exists and works. The `(tabs)/subjects.tsx` screen is a static placeholder and makes no API calls.

---

## 2. Discrepancy Table

| # | Antigravity Claim | Claude Review Finding | Actual Source Truth | Severity |
|---|---|---|---|---|
| 1 | GET/POST `/api/subjects` exists | Verified | **CONFIRMED**: `app/api/subjects/route.ts` exports GET (line 9) and POST (line 37) | -- |
| 2 | PATCH/DELETE `/api/subjects/[id]` exists | Verified | **CONFIRMED**: `app/api/subjects/[id]/route.ts` exports PATCH (line 9) and DELETE (line 72) | -- |
| 3 | GET `/api/subjects/[id]` is missing | Confirmed as CRITICAL | **CONFIRMED MISSING**: No GET export in `app/api/subjects/[id]/route.ts`. Web bypasses this via Server Component. Mobile will need it. | HIGH |
| 4 | POST/PATCH/DELETE `/api/topics` exists | Verified | **CONFIRMED**: `app/api/topics/route.ts` exports POST (line 10), PATCH (line 53), DELETE (line 97) | -- |
| 5 | Mobile `subject-service.ts` needs CRUD methods | Confirmed | **CONFIRMED**: Only `getSubjects()` exists (1 method). Missing: create, get, update, delete. | MEDIUM |
| 6 | A new mobile `topic-service.ts` is needed | Confirmed | **CONFIRMED**: No `topic-service.ts` file exists under `apps/mobile/services/`. | MEDIUM |
| 7 | Subject detail at `apps/mobile/app/subjects/[id].tsx` | Confirmed needed | **CONFIRMED MISSING**: No subject detail route in mobile app. Note: route should be `apps/mobile/app/subjects/[id].tsx` (top-level, NOT inside `(tabs)/`) so it renders as a stack screen pushed from subjects tab. | MEDIUM |
| 8 | EAS preview profile supports APK generation | Verified | **CONFIRMED**: `apps/mobile/eas.json` preview profile has `"buildType": "apk"` (line 16) | -- |
| 9 | Production APK requires public HTTPS API URL | Verified | **CONFIRMED**: `.env` has `http://192.168.29.217:3000` (LAN only). No `.env.production` exists. Default fallback is `http://localhost:3000`. | HIGH |
| 10 | `/download` page proposed | Not in source | **CONFIRMED ABSENT**: No `/download` route exists. No APK download infrastructure. | LOW |

---

## 3. Confirmed Implementation Requirements

### Phase 10E.3.2 Scope (ordered by dependency)

**Step 1: Add GET handler to `app/api/subjects/[id]/route.ts`**
- Add `export async function GET(request, { params })` to existing file
- Reuse `resolveSubjectApiBackend(request)` + ownership check
- Prisma: `prisma.subject.findFirst({ where: { id, userId }, include: { topics: { orderBy: { createdAt: 'asc' } } } })`
- Firebase: `getFirebaseSubjectForApi(context, id)`
- Return 404 if not found, 401 if unauthorized
- Response shape: `{ id, name, examDate, topics: [{ id, name, confidence, status, ... }] }`

**Step 2: Complete `apps/mobile/services/subject-service.ts`**
- Add: `getSubject(id)`, `createSubject({ name, examDate })`, `updateSubject(id, { name?, examDate? })`, `deleteSubject(id)`
- Follow existing `apiClient.get/post/patch/delete` pattern

**Step 3: Create `apps/mobile/services/topic-service.ts`**
- Methods: `createTopic({ subjectId, name, confidence })`, `updateTopic(id, { confidence?, status? })`, `deleteTopic(id)`
- Uses `apiClient.post`, `apiClient.patch`, `apiClient.delete` with query param for delete

**Step 4: Create `apps/mobile/app/subjects/[id].tsx`**
- Stack screen (NOT inside `(tabs)/`) pushed from subjects list
- Fetches subject via `subjectService.getSubject(id)`
- Displays topic list with confidence ratings, status toggles, add/delete
- Matches web `SubjectDetailClient` feature parity
- Uses theme tokens, safe areas, loading/error/empty states

**Step 5: Replace subjects placeholder with functional screen**
- Convert `apps/mobile/app/(tabs)/subjects.tsx` from placeholder to live list
- Fetch via `subjectService.getSubjects()`
- Navigate to `subjects/[id]` on tap
- Add subject creation via modal or form

**Step 6 (deferred): Create `/download` page**
- New route `app/(marketing)/download/page.tsx` or `app/download/page.tsx`
- Static page with APK download link, version info, SHA-256, QR code
- Only after APK build pipeline is established

---

## 4. Risks and Dependencies

| Risk | Impact | Mitigation |
|---|---|---|
| **No production API URL** | APK cannot reach backend from outside LAN | Deploy Next.js app to Vercel (README references Vercel deployment). Set `EXPO_PUBLIC_API_URL` in EAS build env. |
| **No `.env.production` for mobile** | Production build uses LAN IP | Create `apps/mobile/.env.production` with HTTPS API URL. EAS Build supports env file selection via `eas.json` `env` field. |
| **EAS production profile has no `buildType`** | `eas.json` production `{}` defaults to AAB (not APK) | Add `"android": { "buildType": "apk" }` to production profile for direct APK distribution, OR keep AAB for Play Store. |
| **No signing config in source** | EAS manages credentials in cloud | Acceptable for EAS Cloud builds. For local builds, keystore must be configured. |
| **Route placement for subject detail** | If placed inside `(tabs)/`, creates nested tab behavior | Place at `apps/mobile/app/subjects/[id].tsx` (top-level stack) and register in `app/_layout.tsx` Stack. |
| **Web subject detail uses Server Component** | Mobile cannot use Server Components; must use API endpoint | Step 1 (GET handler) resolves this dependency. |
| **Dual-auth bridge complexity** | Mobile sends Firebase token; backend must verify it | Already working: `api/client.ts` sends Firebase ID token; `auth-helper.ts` verifies it server-side. No change needed. |

---

## 5. Recommended Implementation Order

| Order | Task | Dependency | Estimated Effort |
|---|---|---|---|
| 1 | Add GET handler to `app/api/subjects/[id]/route.ts` | None | 15 min |
| 2 | Complete `subject-service.ts` CRUD methods | Step 1 (for getSubject) | 20 min |
| 3 | Create `topic-service.ts` | None | 20 min |
| 4 | Register `subjects/[id]` in root `_layout.tsx` Stack | None | 5 min |
| 5 | Create `apps/mobile/app/subjects/[id].tsx` | Steps 1-3 | 60-90 min |
| 6 | Convert `(tabs)/subjects.tsx` to functional list | Steps 2, 4-5 | 45-60 min |
| 7 | Configure production `EXPO_PUBLIC_API_URL` | Vercel deployment | 10 min |
| 8 | Create `/download` page | APK build artifact URL | 30-45 min |

---

## 6. Confirmation Statement

**No files or configuration were changed during this review.** All findings are based on source code inspection via Read, Glob, Grep, and Bash (ls/grep only). No packages were installed, no database operations were performed, no git operations were executed, no environment variables were modified.

---

## VERDICT

### READY FOR PHASE 10E.3.2

All blockers are implementation tasks, not architectural unknowns. The auth system, API client, service layer pattern, route conventions, and data model are all established and proven. The missing pieces (GET handler, mobile services, subject detail screen) follow existing patterns exactly and introduce no new architectural decisions.

**Pre-conditions before starting Phase 10E.3.2:**
1. User must confirm route placement: `apps/mobile/app/subjects/[id].tsx` (top-level stack, not inside tabs) - RECOMMENDED
2. User must confirm whether to implement `/download` page in this phase or defer
3. No production API URL blocker for Phase 10E.3.2 development work (LAN URL is fine for dev/test; production URL needed only for release APK)
