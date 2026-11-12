/**
 * tests/mobile/navigation.test.ts
 *
 * Phase 10E.1 & 10E.2 Navigation and Mobile Foundation Test Suite for SmartStudy AI Mobile.
 *
 * Verifies:
 * 1. File inventory: all expected screens, layouts, and route definitions exist
 * 2. Route tree: Expo Router recognizes root, (tabs), and (auth) groups
 * 3. Tabs layout: (tabs)/_layout.tsx configures all 5 required tabs with dynamic insets (useSafeAreaInsets)
 * 4. Tab theme tokens: Tab bar uses Obsidian Deep theme colors and safe styling
 * 5. Root Stack layout: app/_layout.tsx wraps root with SafeAreaProvider and registers index, (tabs), (auth)
 * 6. Auth route guard: preserves unauthenticated redirect to login
 * 7. Auth route guard: redirects authenticated users on auth screens to /(tabs)
 * 8. Auth route guard: preserves password-recovery session exemption
 * 9. Root redirect: app/index.tsx preserves root entry point redirect to /(tabs)
 * 10. Dashboard modular component inventory: all 6 modular components exist
 * 11. Dashboard coordinator: (tabs)/index.tsx integrates all modular components, services, and hooks
 * 12. Dashboard independent error states: separates tasks, subjects, analytics, gamification failures
 * 13. State separation contract: TodayTasksSection & SubjectProgressSection suppress empty state on error
 * 14. Responsive theme tokens: constants/theme.ts exports layout tokens
 * 15. Five-tab consistency: all 5 tabs use useSafeAreaInsets and layout.screenPadding
 * 16. Profile screen: includes user identity display and functional sign-out action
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

const MOBILE_APP_DIR = path.resolve(process.cwd(), "apps/mobile/app");
const MOBILE_SRC_DIR = path.resolve(process.cwd(), "apps/mobile");

async function runAllTests() {
  console.log("==================================================");
  console.log("RUNNING MOBILE NAVIGATION & FOUNDATION TESTS (PHASE 10E.2)");
  console.log("==================================================\n");

  // TEST 1: File inventory
  await runTest("1. All required navigation files, tabs, and placeholder screens exist", () => {
    const expectedFiles = [
      "_layout.tsx",
      "index.tsx",
      "(tabs)/_layout.tsx",
      "(tabs)/index.tsx",
      "(tabs)/subjects.tsx",
      "(tabs)/plan.tsx",
      "(tabs)/more.tsx",
      "(tabs)/tools.tsx",
      "(tabs)/profile.tsx",
      "(auth)/_layout.tsx",
      "(auth)/login.tsx",
      "(auth)/signup.tsx",
      "(auth)/forgot-password.tsx",
      "(auth)/reset-password.tsx",
    ];

    for (const file of expectedFiles) {
      const fullPath = path.join(MOBILE_APP_DIR, file);
      assert.strictEqual(
        fs.existsSync(fullPath),
        true,
        `Expected file "${file}" must exist at ${fullPath}`
      );
    }
  });

  // TEST 2: Expo Router Route Generation
  await runTest("2. Expo Router getRoutes produces the required (tabs) and (auth) route tree", () => {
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
    assert.strictEqual(routes.type, "layout");

    const childrenNames = routes.children.map((c: { route: string }) => c.route);
    assert.ok(childrenNames.includes("index"), "Root routes must include 'index'");
    assert.ok(childrenNames.includes("(tabs)"), "Root routes must include '(tabs)'");
    assert.ok(childrenNames.includes("(auth)"), "Root routes must include '(auth)'");

    const tabsNode = routes.children.find((c: { route: string }) => c.route === "(tabs)");
    assert.ok(tabsNode, "(tabs) layout node must be present");
    assert.strictEqual(tabsNode.type, "layout");

    const tabScreens = tabsNode.children.map((c: { route: string }) => c.route);
    assert.ok(tabScreens.includes("index"), "Tabs must include 'index' (Home)");
    assert.ok(tabScreens.includes("subjects"), "Tabs must include 'subjects'");
    assert.ok(tabScreens.includes("plan"), "Tabs must include 'plan'");
    assert.ok(tabScreens.includes("more"), "Tabs must include 'more'");
    assert.ok(tabScreens.includes("tools"), "Tabs must include 'tools'");
    assert.ok(tabScreens.includes("profile"), "Tabs must include 'profile'");
  });

  // TEST 3: Tabs layout configuration & Safe Area Insets
  await runTest("3. (tabs)/_layout.tsx configures 4 primary destinations (Home, Subjects, Plan, More) and dynamic insets", () => {
    const layoutContent = fs.readFileSync(path.join(MOBILE_APP_DIR, "(tabs)/_layout.tsx"), "utf8");

    // Must use js-tabs import
    assert.ok(
      layoutContent.includes('from "expo-router/js-tabs"') ||
      layoutContent.includes("from 'expo-router/js-tabs'"),
      "(tabs)/_layout.tsx must import Tabs from 'expo-router/js-tabs'"
    );

    // Must use safe area insets
    assert.ok(
      layoutContent.includes("useSafeAreaInsets"),
      "(tabs)/_layout.tsx must use useSafeAreaInsets for dynamic Android safe area insets"
    );

    // Must configure primary 4 tabs
    assert.ok(layoutContent.includes('name="index"'), "Must configure screen 'index'");
    assert.ok(layoutContent.includes('name="subjects"'), "Must configure screen 'subjects'");
    assert.ok(layoutContent.includes('name="plan"'), "Must configure screen 'plan'");
    assert.ok(layoutContent.includes('name="more"'), "Must configure screen 'more'");

    // Must configure hidden secondary screens with href: null
    assert.ok(layoutContent.includes('name="tools"'), "Must configure screen 'tools'");
    assert.ok(layoutContent.includes('name="profile"'), "Must configure screen 'profile'");
    assert.ok(layoutContent.includes("href: null"), "Tools and Profile must be excluded from bottom bar via href: null");

    // Must set 4 primary tab labels
    assert.ok(layoutContent.includes('tabBarLabel: "Home"'), "Home tab must have tabBarLabel: 'Home'");
    assert.ok(layoutContent.includes('tabBarLabel: "Subjects"'), "Subjects tab must have tabBarLabel: 'Subjects'");
    assert.ok(layoutContent.includes('tabBarLabel: "Plan"'), "Plan tab must have tabBarLabel: 'Plan'");
    assert.ok(layoutContent.includes('tabBarLabel: "More"'), "More tab must have tabBarLabel: 'More'");
  });

  // TEST 4: Tab styling theme tokens
  await runTest("4. (tabs)/_layout.tsx enforces Obsidian Deep theme tokens on the tab bar", () => {
    const layoutContent = fs.readFileSync(path.join(MOBILE_APP_DIR, "(tabs)/_layout.tsx"), "utf8");

    assert.ok(layoutContent.includes("colors.surface"), "Tab bar must use colors.surface");
    assert.ok(layoutContent.includes("colors.border"), "Tab bar must use colors.border");
    assert.ok(layoutContent.includes("colors.primary"), "Tab bar active tint must use colors.primary");
    assert.ok(layoutContent.includes("colors.textMuted"), "Tab bar inactive tint must use colors.textMuted");
  });

  // TEST 5: Root Stack layout configuration with SafeAreaProvider
  await runTest("5. app/_layout.tsx wraps root in SafeAreaProvider and registers stack screens", () => {
    const rootLayoutContent = fs.readFileSync(path.join(MOBILE_APP_DIR, "_layout.tsx"), "utf8");

    assert.ok(rootLayoutContent.includes("SafeAreaProvider"), "Root layout must be wrapped in SafeAreaProvider");
    assert.ok(rootLayoutContent.includes('name="index"'), "Root stack must register 'index'");
    assert.ok(rootLayoutContent.includes('name="(tabs)"'), "Root stack must register '(tabs)'");
    assert.ok(rootLayoutContent.includes('name="(auth)"'), "Root stack must register '(auth)'");
    assert.ok(rootLayoutContent.includes("AuthProvider"), "Root stack must be wrapped in AuthProvider");
    assert.ok(rootLayoutContent.includes("AuthRouteGuard"), "Root stack must include AuthRouteGuard");
  });

  // TEST 6: AuthRouteGuard behavior logic
  await runTest("6. AuthRouteGuard redirect rules: redirects unauth to login, auth to tabs, protects recovery", () => {
    const rootLayoutContent = fs.readFileSync(path.join(MOBILE_APP_DIR, "_layout.tsx"), "utf8");

    assert.ok(
      rootLayoutContent.includes("if (isPasswordRecovery) return"),
      "Password recovery state must block redirects"
    );
    assert.ok(
      rootLayoutContent.includes('router.replace("/(auth)/login")'),
      "Unauthenticated users must be redirected to /(auth)/login"
    );
    assert.ok(
      rootLayoutContent.includes('router.replace("/(tabs)")'),
      "Authenticated users in auth group must be redirected to /(tabs)"
    );
  });

  // TEST 7: Root index redirect
  await runTest("7. app/index.tsx provides root '/' redirect to /(tabs) for backward compatibility", () => {
    const indexContent = fs.readFileSync(path.join(MOBILE_APP_DIR, "index.tsx"), "utf8");

    assert.ok(indexContent.includes('from "expo-router"'), "Must import from expo-router");
    assert.ok(indexContent.includes("Redirect"), "Must import Redirect");
    assert.ok(indexContent.includes('href="/(tabs)"'), "Must redirect to /(tabs)");
  });

  // TEST 8: Dashboard modular component inventory
  await runTest("8. All 6 modular dashboard presentation components exist in components/dashboard/", () => {
    const componentsDir = path.join(MOBILE_SRC_DIR, "components/dashboard");
    const requiredComponents = [
      "DashboardHeader.tsx",
      "GamificationStats.tsx",
      "TodayTasksSection.tsx",
      "ProgressOverview.tsx",
      "SubjectProgressSection.tsx",
      "SectionErrorCard.tsx",
    ];

    for (const comp of requiredComponents) {
      const compPath = path.join(componentsDir, comp);
      assert.strictEqual(
        fs.existsSync(compPath),
        true,
        `Dashboard component "${comp}" must exist at ${compPath}`
      );
      const content = fs.readFileSync(compPath, "utf8");
      assert.ok(
        content.includes("export function") || content.includes("export const"),
        `Component "${comp}" must have a named export`
      );
    }
  });

  // TEST 9: Dashboard coordinator integration
  await runTest("9. (tabs)/index.tsx integrates extracted components, services, and dynamic insets", () => {
    const tabsIndexContent = fs.readFileSync(path.join(MOBILE_APP_DIR, "(tabs)/index.tsx"), "utf8");

    // Component imports
    assert.ok(tabsIndexContent.includes("DashboardHeader"), "Must import DashboardHeader");
    assert.ok(tabsIndexContent.includes("GamificationStats"), "Must import GamificationStats");
    assert.ok(tabsIndexContent.includes("TodayTasksSection"), "Must import TodayTasksSection");
    assert.ok(tabsIndexContent.includes("ProgressOverview"), "Must import ProgressOverview");
    assert.ok(tabsIndexContent.includes("SubjectProgressSection"), "Must import SubjectProgressSection");
    assert.ok(tabsIndexContent.includes("SectionErrorCard"), "Must import SectionErrorCard");

    // Service imports
    assert.ok(tabsIndexContent.includes("subjectService"), "Must import subjectService");
    assert.ok(tabsIndexContent.includes("taskService"), "Must import taskService");
    assert.ok(tabsIndexContent.includes("analyticsService"), "Must import analyticsService");
    assert.ok(tabsIndexContent.includes("gamificationService"), "Must import gamificationService");
    assert.ok(tabsIndexContent.includes("useAuth"), "Must import useAuth");

    // Core handlers
    assert.ok(tabsIndexContent.includes("loadDashboard"), "Must preserve loadDashboard");
    assert.ok(tabsIndexContent.includes("handleTaskToggle"), "Must preserve handleTaskToggle");
    assert.ok(tabsIndexContent.includes("handleRefresh"), "Must preserve handleRefresh");
    assert.ok(tabsIndexContent.includes("useSafeAreaInsets"), "Must use useSafeAreaInsets");
  });

  // TEST 10: Independent error state management
  await runTest("10. (tabs)/index.tsx manages independent per-section error states", () => {
    const tabsIndexContent = fs.readFileSync(path.join(MOBILE_APP_DIR, "(tabs)/index.tsx"), "utf8");

    assert.ok(tabsIndexContent.includes("tasksError"), "Must track tasksError independently");
    assert.ok(tabsIndexContent.includes("subjectsError"), "Must track subjectsError independently");
    assert.ok(tabsIndexContent.includes("analyticsError"), "Must track analyticsError independently");
    assert.ok(tabsIndexContent.includes("gamificationError"), "Must track gamificationError independently");
    assert.ok(tabsIndexContent.includes("fetchTasks"), "Must provide fetchTasks retry handler");
    assert.ok(tabsIndexContent.includes("fetchSubjects"), "Must provide fetchSubjects retry handler");
  });

  // TEST 11: Error vs Empty state separation contract
  await runTest("11. TodayTasksSection and SubjectProgressSection suppress empty state when error is present", () => {
    const tasksCompContent = fs.readFileSync(
      path.join(MOBILE_SRC_DIR, "components/dashboard/TodayTasksSection.tsx"),
      "utf8"
    );
    const subjectCompContent = fs.readFileSync(
      path.join(MOBILE_SRC_DIR, "components/dashboard/SubjectProgressSection.tsx"),
      "utf8"
    );

    // TodayTasksSection: empty state must guard with !error and render SectionErrorCard
    assert.ok(
      tasksCompContent.includes("!error") && tasksCompContent.includes("tasks.length === 0"),
      "TodayTasksSection must only show empty state when there is NO error"
    );
    assert.ok(
      tasksCompContent.includes("SectionErrorCard"),
      "TodayTasksSection must render SectionErrorCard when error is present"
    );

    // SubjectProgressSection: empty state must guard with !error and render SectionErrorCard
    assert.ok(
      subjectCompContent.includes("!error") && subjectCompContent.includes("subjects.length === 0"),
      "SubjectProgressSection must only show empty state when there is NO error"
    );
    assert.ok(
      subjectCompContent.includes("SectionErrorCard"),
      "SubjectProgressSection must render SectionErrorCard when error is present"
    );
  });

  // TEST 12: Screen safe area and responsive layout consistency
  await runTest("12. All screens in (tabs) use useSafeAreaInsets and layout.screenPadding for consistent layout", () => {
    const screens = ["index.tsx", "subjects.tsx", "plan.tsx", "more.tsx", "tools.tsx", "profile.tsx"];
    for (const screen of screens) {
      const content = fs.readFileSync(path.join(MOBILE_APP_DIR, "(tabs)", screen), "utf8");
      assert.ok(
        content.includes("useSafeAreaInsets"),
        `${screen} must use useSafeAreaInsets for dynamic Android insets`
      );
      assert.ok(
        content.includes("layout.screenPadding"),
        `${screen} must use layout.screenPadding for responsive width`
      );
    }
  });

  // TEST 13: Responsive design tokens in theme.ts
  await runTest("13. constants/theme.ts exports layout design tokens for responsive mobile cards", () => {
    const themeContent = fs.readFileSync(path.join(MOBILE_SRC_DIR, "constants/theme.ts"), "utf8");

    assert.ok(themeContent.includes("export const layout"), "Must export layout object");
    assert.ok(themeContent.includes("screenPadding"), "layout must define screenPadding");
    assert.ok(themeContent.includes("cardPadding"), "layout must define cardPadding");
    assert.ok(themeContent.includes("cardMarginBottom"), "layout must define cardMarginBottom");
  });

  // TEST 14: Profile screen identity and action
  await runTest("14. Profile screen includes user details and signOut action", () => {
    const profileContent = fs.readFileSync(path.join(MOBILE_APP_DIR, "(tabs)/profile.tsx"), "utf8");

    assert.ok(profileContent.includes("useAuth"), "Profile must use useAuth hook");
    assert.ok(profileContent.includes("signOut"), "Profile must include signOut handler");
    assert.ok(profileContent.includes("displayName"), "Profile must display user name");
    assert.ok(profileContent.includes("emailText"), "Profile must display user email");
    assert.ok(profileContent.includes("signOutButton"), "Profile must render sign-out button");
  });

  // TEST 15: Navigation transparency - Dynamic app version resolution without hardcoded v1.0.0
  await runTest("15. Profile and More screens read app version dynamically and omit hardcoded 'v1.0.0'", () => {
    const profileContent = fs.readFileSync(path.join(MOBILE_APP_DIR, "(tabs)/profile.tsx"), "utf8");
    const moreContent = fs.readFileSync(path.join(MOBILE_APP_DIR, "(tabs)/more.tsx"), "utf8");
    const appJsonContent = fs.readFileSync(path.join(MOBILE_SRC_DIR, "app.json"), "utf8");
    const appJson = JSON.parse(appJsonContent);

    assert.strictEqual(appJson.expo?.version, "0.1.0", "app.json must declare expo version 0.1.0");

    assert.ok(profileContent.includes("Constants.expoConfig?.version"), "Profile must read version from Constants.expoConfig");
    assert.ok(!profileContent.includes("v1.0.0"), "Profile must not contain hardcoded 'v1.0.0'");

    assert.ok(moreContent.includes("Constants.expoConfig?.version"), "More must read version from Constants.expoConfig");
    assert.ok(!moreContent.includes("v1.0.0"), "More must not contain hardcoded 'v1.0.0'");
  });

  // TEST 16: Navigation transparency - Elimination of hardcoded 'Student Free Tier'
  await runTest("16. Profile and More screens omit simulated 'Student Free Tier' labels", () => {
    const profileContent = fs.readFileSync(path.join(MOBILE_APP_DIR, "(tabs)/profile.tsx"), "utf8");
    const moreContent = fs.readFileSync(path.join(MOBILE_APP_DIR, "(tabs)/more.tsx"), "utf8");

    assert.ok(
      !profileContent.includes("Student Free Tier"),
      "Profile must not contain hardcoded 'Student Free Tier'"
    );
    assert.ok(
      !moreContent.includes("Student Free Tier"),
      "More must not contain hardcoded 'Student Free Tier'"
    );
  });

  // TEST 17: Navigation transparency - Feature availability categorization
  await runTest("17. More and Tools feature items distinguish 'Available on mobile', 'Coming soon on mobile', and 'Available on web only'", () => {
    const moreContent = fs.readFileSync(path.join(MOBILE_APP_DIR, "(tabs)/more.tsx"), "utf8");
    const toolsContent = fs.readFileSync(path.join(MOBILE_APP_DIR, "(tabs)/tools.tsx"), "utf8");

    const requiredTags = ["Available on mobile", "Coming soon on mobile", "Available on web only"];

    for (const tag of requiredTags) {
      assert.ok(moreContent.includes(tag), `More screen must distinguish '${tag}'`);
      assert.ok(toolsContent.includes(tag) || tag === "Available on mobile", `Tools screen must distinguish '${tag}'`);
    }

    assert.ok(toolsContent.includes("Coming soon on mobile"), "Tools must contain 'Coming soon on mobile'");
    assert.ok(toolsContent.includes("Available on web only"), "Tools must contain 'Available on web only'");
  });

  // TEST 18: Navigation transparency - Removal of technical API inspection modals
  await runTest("18. Informational API endpoint inspection boxes removed from student-facing UI in More and Tools", () => {
    const moreContent = fs.readFileSync(path.join(MOBILE_APP_DIR, "(tabs)/more.tsx"), "utf8");
    const toolsContent = fs.readFileSync(path.join(MOBILE_APP_DIR, "(tabs)/tools.tsx"), "utf8");

    assert.ok(!moreContent.includes("Web Endpoint Parity"), "More must not contain developer 'Web Endpoint Parity' box");
    assert.ok(!moreContent.includes("apiEndpoints"), "More must not expose 'apiEndpoints'");
    assert.ok(!moreContent.includes("GET /api/flashcards"), "More must not display raw API routes to students");

    assert.ok(!toolsContent.includes("Web & API Parity"), "Tools must not contain developer 'Web & API Parity' box");
    assert.ok(!toolsContent.includes("Web API Ready"), "Tools must not expose developer 'Web API Ready' strings");
    assert.ok(!toolsContent.includes("GET/POST /api/"), "Tools must not display raw GET/POST route signatures");

    assert.ok(moreContent.includes("availabilityNotice"), "More must provide student-facing availabilityNotice");
    assert.ok(toolsContent.includes("availabilityNotice"), "Tools must provide student-facing availabilityNotice");
  });

  console.log("\n==================================================");
  console.log(`PHASE 10E.2 TEST SUMMARY: ${passedTests} PASSED, ${failedTests} FAILED`);
  console.log("==================================================");

  if (failedTests > 0) {
    process.exit(1);
  }
}

runAllTests().catch((err) => {
  console.error("Fatal test runner error:", err);
  process.exit(1);
});
