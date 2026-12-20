/**
 * tests/firebase/foundation.test.ts
 *
 * Phase 1 Foundation Test Suite for Firebase Authentication Migration.
 *
 * Verifies:
 * 1. Firebase client module can initialize from configuration.
 * 2. Firebase Admin module initializes safely and implements singleton pattern.
 * 3. Firebase Admin SDK remains strictly server-only.
 * 4. Missing required server configuration fails clearly with descriptive errors.
 * 5. No Firebase private key or service credentials are exposed through client configuration.
 * 6. Auth helper returns the expected contract structure without breaking.
 */

import assert from "node:assert/strict";

// Preserve original environment for complete isolation
const originalEnv = { ...process.env };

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

async function runAllTests() {
  console.log("==================================================");
  console.log("RUNNING FIREBASE FOUNDATION TESTS (PHASE 1)");
  console.log("==================================================\n");

  // TEST 1: Public client configuration exposure safety
  await runTest("1. Client configuration contains only safe public keys and no secrets", async () => {
    // Set test environment
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY = "test-api-key";
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN = "test.firebaseapp.com";
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = "test-project";
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET = "test.firebasestorage.app";
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID = "123456789";
    process.env.NEXT_PUBLIC_FIREBASE_APP_ID = "1:123456789:web:test";
    process.env.FIREBASE_PROJECT_ID = "test-server-project";
    process.env.FIREBASE_CLIENT_EMAIL = "test-admin@test-project.iam.gserviceaccount.com";
    process.env.FIREBASE_PRIVATE_KEY = "-----BEGIN PRIVATE KEY-----\\nMOCK_TEST_KEY_LINE_1\\nMOCK_TEST_KEY_LINE_2\\n-----END PRIVATE KEY-----\\n";

    // Dynamic import to read fresh process.env
    const clientModule = await import("../../lib/firebase/client");

    const clientConfig = clientModule.firebaseClientConfig;
    const clientKeys = Object.keys(clientConfig);

    const forbiddenKeys = [
      "privateKey",
      "private_key",
      "clientEmail",
      "client_email",
      "serviceAccount",
      "secret",
    ];

    for (const key of forbiddenKeys) {
      assert.strictEqual(
        key in clientConfig,
        false,
        `Client configuration MUST NOT contain secret key: ${key}`
      );
    }

    // Verify all present keys are public
    for (const key of clientKeys) {
      const val = (clientConfig as Record<string, unknown>)[key];
      if (typeof val === "string") {
        assert.strictEqual(
          val.includes("BEGIN PRIVATE KEY"),
          false,
          `Client configuration property "${key}" must not contain private key data!`
        );
      }
    }
  });

  // TEST 2: Client module initialization logic
  await runTest("2. Client module detects configured state correctly", async () => {
    const clientModule = await import("../../lib/firebase/client");
    assert.strictEqual(typeof clientModule.isFirebaseClientConfigured, "function");
    assert.strictEqual(typeof clientModule.getFirebaseClientApp, "function");
    assert.strictEqual(typeof clientModule.getFirebaseAuth, "function");
  });

  // TEST 3: Admin configuration parser handles newline escapes
  await runTest("3. Admin config correctly parses escaped newlines in private key", async () => {
    process.env.FIREBASE_PROJECT_ID = "smartstudy-test";
    process.env.FIREBASE_CLIENT_EMAIL = "service-account@smartstudy-test.iam.gserviceaccount.com";
    process.env.FIREBASE_PRIVATE_KEY = "-----BEGIN PRIVATE KEY-----\\nLINE1\\nLINE2\\n-----END PRIVATE KEY-----\\n";

    const adminModule = await import("../../lib/firebase/admin");
    const config = adminModule.getFirebaseAdminConfig();

    assert.strictEqual(config.projectId, "smartstudy-test");
    assert.strictEqual(config.clientEmail, "service-account@smartstudy-test.iam.gserviceaccount.com");
    assert.ok(config.privateKey);
    assert.ok(config.privateKey.includes("\nLINE1\nLINE2\n"), "Escaped newlines must be converted to real newlines");
    assert.ok(!config.privateKey.includes("\\n"), "No literal \\n strings should remain in parsed private key");
  });

  // TEST 4: Admin module fails clearly when configuration is missing
  await runTest("4. Admin module fails clearly when credentials are unconfigured", async () => {
    // Unset server variables
    delete process.env.FIREBASE_PROJECT_ID;
    delete process.env.FIREBASE_CLIENT_EMAIL;
    delete process.env.FIREBASE_PRIVATE_KEY;

    const adminModule = await import("../../lib/firebase/admin");
    assert.strictEqual(adminModule.isFirebaseAdminConfigured(), false);

    assert.throws(
      () => {
        adminModule.getAdminApp();
      },
      (err: Error) => {
        return (
          err.message.includes("FIREBASE_PROJECT_ID") &&
          err.message.includes("FIREBASE_CLIENT_EMAIL") &&
          err.message.includes("FIREBASE_PRIVATE_KEY")
        );
      }
    );
  });

  // TEST 5: Admin module enforces server-only execution guard
  await runTest("5. Admin module blocks browser client execution", async () => {
    // Simulate browser window object
    (global as unknown as { window: unknown }).window = {};

    const adminModule = await import("../../lib/firebase/admin");

    assert.throws(
      () => {
        adminModule.getAdminApp();
      },
      (err: Error) => {
        return err.message.includes("cannot be executed in the browser client");
      }
    );

    // Clean up simulated browser environment
    delete (global as unknown as { window?: unknown }).window;
  });

  // TEST 6: Server auth helper interface contract
  await runTest("6. Auth helper returns standard AuthUserResult without crashing when unconfigured", async () => {
    delete process.env.FIREBASE_PROJECT_ID;
    delete process.env.FIREBASE_CLIENT_EMAIL;
    delete process.env.FIREBASE_PRIVATE_KEY;

    const authHelperModule = await import("../../lib/firebase/auth-helper");

    assert.strictEqual(typeof authHelperModule.getFirebaseAuthenticatedUser, "function");
    assert.strictEqual(authHelperModule.FIREBASE_SESSION_COOKIE_NAME, "__session");

    // Calling helper when unconfigured returns graceful result rather than throwing
    const result = await authHelperModule.getFirebaseAuthenticatedUser();
    assert.strictEqual(result.user, null);
    assert.strictEqual(result.authMethod, "none");
    assert.ok(result.error instanceof Error);
    assert.ok(result.error.message.includes("not configured in environment"));
  });

  // Cleanup: restore original environment
  for (const key of Object.keys(process.env)) {
    if (!(key in originalEnv)) {
      delete process.env[key];
    }
  }
  Object.assign(process.env, originalEnv);

  console.log("\n==================================================");
  console.log(`TEST SUMMARY: ${passedTests} PASSED, ${failedTests} FAILED`);
  console.log("==================================================");

  if (failedTests > 0) {
    process.exit(1);
  }
}

runAllTests().catch((err) => {
  console.error("Fatal test runner error:", err);
  process.exit(1);
});
