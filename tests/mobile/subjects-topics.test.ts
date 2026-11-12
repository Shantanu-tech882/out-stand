/**
 * tests/mobile/subjects-topics.test.ts
 *
 * Phase 10E.3 Subjects & Topics Implementation Test Suite for SmartStudy Mobile.
 *
 * Verifies:
 * 1. Backend Route: GET /api/subjects/[id] exists and enforces auth & ownership
 * 2. Mobile Service: subjectService implements full CRUD (getSubjects, getSubject, createSubject, updateSubject, deleteSubject)
 * 3. Mobile Service: topicService implements full CRUD (createTopic, updateTopic, deleteTopic)
 * 4. Topic Status Rules: Topic service preserves confidence and status contracts
 * 5. Route Tree: Expo Router recognizes subjects/[id] stack route alongside (tabs) and (auth)
 * 6. Screen Inventory: app/subjects/[id].tsx and app/(tabs)/subjects.tsx exist and export components
 * 7. Components Inventory: SubjectCard, TopicRow, AddSubjectModal, EditSubjectModal, AddTopicModal, EditTopicModal, ConfirmDeleteModal
 * 8. Safe Area & Theme: Subject screens utilize useSafeAreaInsets and layout tokens
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

let passedTests = 0;
let failedTests = 0;

function runTest(name: string, fn: () => void | Promise<void>) {
  return Promise.resolve()
    .then(fn)
    .then(() => {
      console.log(`  PASS: ${name}`);
      passedTests++;
    })
    .catch((err) => {
      console.error(`  FAIL: ${name}`);
      console.error(err);
      failedTests++;
    });
}

const ROOT_DIR = process.cwd();
const MOBILE_DIR = path.resolve(ROOT_DIR, "apps/mobile");
const MOBILE_APP_DIR = path.resolve(MOBILE_DIR, "app");

async function runAllTests() {
  console.log("==================================================");
  console.log("RUNNING SUBJECTS & TOPICS MOBILE TESTS (PHASE 10E.3)");
  console.log("==================================================\n");

  // TEST 1: Backend GET /api/subjects/[id] Route Inspection
  await runTest("1. app/api/subjects/[id]/route.ts exports GET, PATCH, and DELETE with auth & ownership guards", () => {
    const routePath = path.resolve(ROOT_DIR, "app/api/subjects/[id]/route.ts");
    assert.ok(fs.existsSync(routePath), "Route file app/api/subjects/[id]/route.ts must exist");

    const content = fs.readFileSync(routePath, "utf8");

    // Must export GET, PATCH, DELETE
    assert.ok(content.includes("export async function GET"), "Must export GET handler");
    assert.ok(content.includes("export async function PATCH"), "Must export PATCH handler");
    assert.ok(content.includes("export async function DELETE"), "Must export DELETE handler");

    // Must check authentication and ownership
    assert.ok(
      content.includes("resolveSubjectApiBackend"),
      "GET must use resolveSubjectApiBackend for dual-auth"
    );
    assert.ok(
      content.includes("backend.kind === \"unauthorized\""),
      "Must reject unauthenticated requests with 401"
    );
    assert.ok(
      content.includes("userId: backend.userId"),
      "Must verify subject ownership against backend.userId"
    );
    assert.ok(
      content.includes("Subject not found"),
      "Must return 404 when subject does not exist or user lacks ownership"
    );
  });

  // TEST 2: Mobile subjectService Contract
  await runTest("2. subject-service.ts implements full CRUD methods using apiClient", () => {
    const servicePath = path.resolve(MOBILE_DIR, "services/subject-service.ts");
    assert.ok(fs.existsSync(servicePath), "subject-service.ts must exist");

    const content = fs.readFileSync(servicePath, "utf8");

    assert.ok(content.includes("getSubjects"), "Must implement getSubjects");
    assert.ok(content.includes("getSubject"), "Must implement getSubject");
    assert.ok(content.includes("createSubject"), "Must implement createSubject");
    assert.ok(content.includes("updateSubject"), "Must implement updateSubject");
    assert.ok(content.includes("deleteSubject"), "Must implement deleteSubject");

    // Verify endpoints used
    assert.ok(content.includes("apiClient.get<SubjectItem[]>(\"/api/subjects\")"), "getSubjects calls /api/subjects");
    assert.ok(content.includes("`/api/subjects/${id}`"), "getSubject calls /api/subjects/${id}");
    assert.ok(content.includes("apiClient.post<SubjectItem>(\"/api/subjects\""), "createSubject calls POST /api/subjects");
    assert.ok(content.includes("apiClient.patch<SubjectItem>"), "updateSubject calls PATCH /api/subjects/${id}");
    assert.ok(content.includes("apiClient.delete<{ success: boolean }>"), "deleteSubject calls DELETE /api/subjects/${id}");
  });

  // TEST 3: Mobile topicService Contract
  await runTest("3. topic-service.ts implements full CRUD methods using apiClient", () => {
    const servicePath = path.resolve(MOBILE_DIR, "services/topic-service.ts");
    assert.ok(fs.existsSync(servicePath), "topic-service.ts must exist");

    const content = fs.readFileSync(servicePath, "utf8");

    assert.ok(content.includes("createTopic"), "Must implement createTopic");
    assert.ok(content.includes("updateTopic"), "Must implement updateTopic");
    assert.ok(content.includes("deleteTopic"), "Must implement deleteTopic");

    assert.ok(content.includes("apiClient.post<TopicItem>(\"/api/topics\""), "createTopic calls POST /api/topics");
    assert.ok(content.includes("apiClient.patch<TopicItem>(\"/api/topics\""), "updateTopic calls PATCH /api/topics");
    assert.ok(content.includes("apiClient.delete<{ success: boolean }>"), "deleteTopic calls DELETE /api/topics?id=...");
    assert.ok(content.includes("/api/topics?id="), "deleteTopic formats query parameter id");
  });

  // TEST 4: Topic Confidence & Status Contract
  await runTest("4. topic-service.ts maintains confidence & status update rules", () => {
    const servicePath = path.resolve(MOBILE_DIR, "services/topic-service.ts");
    const content = fs.readFileSync(servicePath, "utf8");

    // Verify confidence and status payload construction
    assert.ok(content.includes("data.confidence ?? 3"), "Default confidence should be 3 if omitted");
    assert.ok(content.includes("payload.confidence = data.confidence"), "Preserves confidence in payload");
    assert.ok(content.includes("payload.status = data.status"), "Preserves status in payload");
  });

  // TEST 5: Expo Router Route Tree Integration
  await runTest("5. Expo Router recognizes subjects/[id] stack route outside (tabs)", () => {
    const { getRoutes } = require("../../apps/mobile/node_modules/expo-router/build/getRoutesCore");

    function getFiles(dir: string, base = ""): string[] {
      let results: string[] = [];
      const list = fs.readdirSync(dir);
      for (const file of list) {
        const full = path.join(dir, file);
        const rel = base ? `${base}/${file}` : file;
        const stat = fs.statSync(full);
        if (stat.isDirectory()) {
          results = results.concat(getFiles(full, rel));
        } else {
          results.push("./" + rel.replace(/\\/g, "/"));
        }
      }
      return results;
    }

    const appFiles = getFiles(MOBILE_APP_DIR);
    const mockContext = (key: string) => ({ default: () => null });
    mockContext.keys = () => appFiles;
    mockContext.resolve = (key: string) => key;

    const routes = getRoutes(mockContext, { platform: "android" });
    assert.ok(routes, "Root route node must exist");

    const childrenNames = routes.children.map((c: { route: string }) => c.route);
    assert.ok(childrenNames.includes("subjects/[id]"), "Root routes must include 'subjects/[id]'");
    assert.ok(childrenNames.includes("(tabs)"), "Root routes must include '(tabs)'");
    assert.ok(childrenNames.includes("(auth)"), "Root routes must include '(auth)'");
  });

  // TEST 6: Screen Files Inventory
  await runTest("6. Both (tabs)/subjects.tsx and subjects/[id].tsx exist and export default function components", () => {
    const tabsSubjectsPath = path.resolve(MOBILE_APP_DIR, "(tabs)/subjects.tsx");
    const detailSubjectPath = path.resolve(MOBILE_APP_DIR, "subjects/[id].tsx");

    assert.ok(fs.existsSync(tabsSubjectsPath), "(tabs)/subjects.tsx must exist");
    assert.ok(fs.existsSync(detailSubjectPath), "subjects/[id].tsx must exist");

    const tabsContent = fs.readFileSync(tabsSubjectsPath, "utf8");
    const detailContent = fs.readFileSync(detailSubjectPath, "utf8");

    assert.ok(tabsContent.includes("export default function SubjectsScreen"), "(tabs)/subjects must export component");
    assert.ok(detailContent.includes("export default function SubjectDetailScreen"), "subjects/[id] must export component");

    // Verify placeholder was replaced in tabs/subjects
    assert.ok(
      !tabsContent.includes("Phase 10E.2 Planned"),
      "Placeholder banner must be removed from (tabs)/subjects.tsx"
    );
    assert.ok(
      tabsContent.includes("subjectService.getSubjects"),
      "(tabs)/subjects.tsx must fetch real subjects from subjectService"
    );
  });

  // TEST 7: Modular Subject Presentation Components Inventory
  await runTest("7. All 7 subjects presentation components exist with proper exports", () => {
    const components = [
      { file: "components/subjects/SubjectCard.tsx", named: "SubjectCard" },
      { file: "components/subjects/AddSubjectModal.tsx", named: "AddSubjectModal" },
      { file: "components/subjects/EditSubjectModal.tsx", named: "EditSubjectModal" },
      { file: "components/subjects/TopicRow.tsx", named: "TopicRow" },
      { file: "components/subjects/AddTopicModal.tsx", named: "AddTopicModal" },
      { file: "components/subjects/EditTopicModal.tsx", named: "EditTopicModal" },
      { file: "components/common/ConfirmDeleteModal.tsx", named: "ConfirmDeleteModal" },
    ];

    for (const comp of components) {
      const fullPath = path.resolve(MOBILE_DIR, comp.file);
      assert.ok(fs.existsSync(fullPath), `${comp.file} must exist`);

      const content = fs.readFileSync(fullPath, "utf8");
      assert.ok(
        content.includes(`export function ${comp.named}`),
        `${comp.file} must export function ${comp.named}`
      );
    }
  });

  // TEST 8: Safe Area & Theme Compliance
  await runTest("8. Subject screens use useSafeAreaInsets and layout design tokens", () => {
    const tabsSubjects = fs.readFileSync(path.resolve(MOBILE_APP_DIR, "(tabs)/subjects.tsx"), "utf8");
    const detailSubject = fs.readFileSync(path.resolve(MOBILE_APP_DIR, "subjects/[id].tsx"), "utf8");

    assert.ok(tabsSubjects.includes("useSafeAreaInsets"), "(tabs)/subjects must use useSafeAreaInsets");
    assert.ok(tabsSubjects.includes("layout.screenPadding"), "(tabs)/subjects must use layout.screenPadding");

    assert.ok(detailSubject.includes("useSafeAreaInsets"), "subjects/[id] must use useSafeAreaInsets");
    assert.ok(detailSubject.includes("layout.screenPadding"), "subjects/[id] must use layout.screenPadding");
  });

  // TEST 9: Type Safety & Topic Status Documentation in Types Index
  await runTest("9. types/index.ts exports TopicItem and SubjectItem with topic relationships and documented statuses", () => {
    const typesPath = path.resolve(MOBILE_DIR, "types/index.ts");
    const content = fs.readFileSync(typesPath, "utf8");

    assert.ok(content.includes("export interface TopicItem"), "Must export TopicItem");
    assert.ok(content.includes("export interface SubjectItem"), "Must export SubjectItem");
    assert.ok(content.includes("topics?: TopicItem[]"), "SubjectItem must link topics array");
    assert.ok(
      content.includes("PENDING") && content.includes("In Progress"),
      "Must document PENDING -> In Progress status mapping"
    );
    assert.ok(
      content.includes("WEAK") && content.includes("Needs Review"),
      "Must document WEAK -> Needs Review status mapping"
    );
    assert.ok(
      content.includes("COMPLETED") && content.includes("Completed"),
      "Must document COMPLETED -> Completed status mapping"
    );
  });

  // TEST 10: Phase 10E.3.3.1 Audit Corrections Verification
  await runTest("10. EditTopicModal omits topic title text input while preserving confidence & status controls", () => {
    const editModalPath = path.resolve(MOBILE_DIR, "components/subjects/EditTopicModal.tsx");
    const content = fs.readFileSync(editModalPath, "utf8");

    // Must NOT have TextInput for topic renaming
    assert.ok(
      !content.includes("onChangeText={setName}"),
      "EditTopicModal must not have name text input"
    );
    assert.ok(
      !content.includes("<TextInput"),
      "EditTopicModal must omit TextInput component"
    );

    // Must preserve confidence rating selector and status chips
    assert.ok(content.includes("CONFIDENCE_COLORS"), "Must retain confidence rating colors");
    assert.ok(content.includes("setConfidence(lvl)"), "Must retain confidence selector");
    assert.ok(content.includes("setStatus(\"PENDING\")"), "Must retain PENDING status chip");
    assert.ok(content.includes("setStatus(\"WEAK\")"), "Must retain WEAK status chip");
    assert.ok(content.includes("setStatus(\"COMPLETED\")"), "Must retain COMPLETED status chip");

    // Root Stack layout must register subjects/[id]
    const layoutPath = path.resolve(MOBILE_APP_DIR, "_layout.tsx");
    const layoutContent = fs.readFileSync(layoutPath, "utf8");
    assert.ok(
      layoutContent.includes("name=\"subjects/[id]\""),
      "Root _layout.tsx must register subjects/[id] stack screen"
    );
  });

  console.log("\n==================================================");
  console.log(`PHASE 10E.3 TEST SUMMARY: ${passedTests} PASSED, ${failedTests} FAILED`);
  console.log("==================================================");

  if (failedTests > 0) {
    process.exit(1);
  }
}

runAllTests().catch((err) => {
  console.error("Fatal test runner error:", err);
  process.exit(1);
});
