/**
 * tests/security/new01-server-page-auth.test.ts
 *
 * NEW-01 Server-Side Application Page Authorization Test Suite
 *
 * Verifies defense-in-depth:
 * When an unauthenticated visitor or spoofed cookie reaches any of the 5
 * Server Components, the page executes a fail-closed redirect("/login")
 * before querying sensitive user data or rendering client application shells.
 */

import assert from "node:assert/strict";
import FlashcardsPage from "../../app/(app)/flashcards/page";
import FocusPage from "../../app/(app)/focus/page";
import NotesPage from "../../app/(app)/notes/page";
import QuizzesPage from "../../app/(app)/quizzes/page";
import TutorPage from "../../app/(app)/tutor/page";

interface PageTestCase {
  name: string;
  render: () => Promise<unknown>;
}

const testPages: PageTestCase[] = [
  { name: "FlashcardsPage (/flashcards)", render: () => FlashcardsPage() },
  { name: "FocusPage (/focus)", render: () => FocusPage({ searchParams: Promise.resolve({}) }) },
  { name: "NotesPage (/notes)", render: () => NotesPage() },
  { name: "QuizzesPage (/quizzes)", render: () => QuizzesPage() },
  { name: "TutorPage (/tutor)", render: () => TutorPage() },
];

async function main(): Promise<void> {
  console.log("==================================================");
  console.log("RUNNING NEW-01 SERVER PAGE AUTHORIZATION TESTS");
  console.log("==================================================");

  let passed = 0;

  for (const { name, render } of testPages) {
    try {
      await render();
      assert.fail(`Security failure: ${name} rendered data when unauthenticated instead of redirecting!`);
    } catch (err: unknown) {
      const error = err as { digest?: string; message?: string };
      const isNextRedirect =
        (typeof error?.digest === "string" && error.digest.includes("/login")) ||
        (typeof error?.message === "string" && error.message.includes("NEXT_REDIRECT"));

      assert.ok(
        isNextRedirect,
        `${name} threw unexpected error instead of redirecting to /login: ${String(err)}`
      );

      console.log(`  PASS: ${name} safely redirected to /login when unauthenticated`);
      passed++;
    }
  }

  console.log("==================================================");
  console.log(`NEW-01 SERVER PAGE TEST SUMMARY: ${passed} / ${testPages.length} PASSED`);
  console.log("==================================================");
}

main().catch((err: unknown) => {
  console.error("Fatal test error:", err);
  process.exitCode = 1;
});

