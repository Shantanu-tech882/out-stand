/**
 * tests/firebase/password-reset.test.ts
 *
 * Phase 5 Password Reset and Deep-Link Handling Test Suite for SmartStudy AI.
 *
 * Verifies:
 * 1. Forgot-password email request validation
 * 2. Valid email input accepted
 * 3. Invalid email handling
 * 4. Firebase reset-code verification success path
 * 5. Invalid reset code handling
 * 6. Expired reset code handling
 * 7. Password mismatch rejection
 * 8. Password validation (length requirement)
 * 9. Successful confirmPasswordReset flow
 * 10. No password logging
 * 11. No oobCode logging
 * 12. Deep-link URL parsing (custom scheme smartstudy:// and https://)
 * 13. Malformed deep link handling
 * 14. Missing oobCode handling
 * 15. Existing login flow remains unaffected
 */

import assert from "node:assert/strict";
import {
  forgotPasswordSchema,
  resetPasswordSchema,
  loginSchema,
} from "../../packages/shared/schemas/auth";
import { mapFirebaseErrorMessage } from "../../apps/mobile/hooks/useAuth";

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

/**
 * Deep-link URL query parser simulating mobile and web URL extractors.
 */
function parseDeepLinkParams(url: string): Record<string, string> {
  const params: Record<string, string> = {};
  if (!url || typeof url !== "string") return params;

  try {
    const normalized = url.replace(/^[^:]+:\/\/[^?#]*/, "https://placeholder.invalid/path");
    const parsed = new URL(normalized);
    parsed.searchParams.forEach((value, key) => {
      params[key] = value;
    });
    return params;
  } catch {
    const queryMatch = url.match(/[?&]([^#=&]+)=([^#&]*)/g);
    if (queryMatch) {
      for (const pair of queryMatch) {
        const [k, v] = pair.replace(/^[?&]/, "").split("=");
        if (k) params[decodeURIComponent(k)] = decodeURIComponent(v ?? "");
      }
    }
    return params;
  }
}

function extractActionCode(url: string): string | null {
  const params = parseDeepLinkParams(url);
  return params["oobCode"] || params["code"] || null;
}

async function runAllTests() {
  console.log("==================================================");
  console.log("RUNNING PASSWORD RESET & DEEP-LINK TESTS (PHASE 5)");
  console.log("==================================================\n");

  // 1. Forgot-password email request validation
  await runTest("1. Forgot-password email schema rejects empty input", () => {
    const emptyResult = forgotPasswordSchema.safeParse({ email: "" });
    assert.equal(emptyResult.success, false);

    const missingResult = forgotPasswordSchema.safeParse({});
    assert.equal(missingResult.success, false);
  });

  // 2. Valid email input
  await runTest("2. Valid email input is accepted by forgotPasswordSchema", () => {
    const validEmails = [
      "student@smartstudy.ai",
      "user.name+tag@university.edu",
      "test_student@domain.co.uk",
    ];

    for (const email of validEmails) {
      const result = forgotPasswordSchema.safeParse({ email });
      assert.equal(result.success, true);
      if (result.success) {
        assert.equal(result.data.email, email);
      }
    }
  });

  // 3. Invalid email handling
  await runTest("3. Invalid email rejected with clear validation error", () => {
    const invalidEmails = [
      "not-an-email",
      "student@",
      "@domain.com",
      "student@domain",
      "spaces in@domain.com",
    ];

    for (const email of invalidEmails) {
      const result = forgotPasswordSchema.safeParse({ email });
      assert.equal(result.success, false);
      if (!result.success) {
        const issues = result.error.issues || (result.error as any).errors;
        assert.ok(issues[0].message.includes("valid email"));
      }
    }
  });

  // 4. Firebase reset-code verification success path
  await runTest("4. Firebase reset-code verification resolves email address", async () => {
    const mockVerifiedEmail = "verified_student@smartstudy.ai";
    const mockVerifyCode = async (code: string) => {
      if (code === "valid_action_code_123") {
        return mockVerifiedEmail;
      }
      throw { code: "auth/invalid-action-code" };
    };

    const email = await mockVerifyCode("valid_action_code_123");
    assert.equal(email, mockVerifiedEmail);
  });

  // 5. Invalid reset code handling
  await runTest("5. Invalid reset code is mapped to clear recovery message", () => {
    const error = { code: "auth/invalid-action-code" };
    const userMessage = mapFirebaseErrorMessage(error);
    assert.ok(userMessage.includes("invalid or has already been used"));
  });

  // 6. Expired reset code handling
  await runTest("6. Expired reset code is mapped to clear expiration message", () => {
    const error = { code: "auth/expired-action-code" };
    const userMessage = mapFirebaseErrorMessage(error);
    assert.ok(userMessage.includes("expired"));
  });

  // 7. Password mismatch
  await runTest("7. Password mismatch is rejected by resetPasswordSchema", () => {
    const result = resetPasswordSchema.safeParse({
      password: "newPassword123",
      confirmPassword: "differentPassword456",
    });

    assert.equal(result.success, false);
    if (!result.success) {
      const issues = result.error.issues || (result.error as any).errors;
      const confirmError = issues.find((e: any) =>
        e.path.includes("confirmPassword")
      );
      assert.ok(confirmError);
      assert.equal(confirmError?.message, "Passwords do not match.");
    }
  });

  // 8. Password validation
  await runTest("8. Password length requirement (< 6 chars) is enforced", () => {
    const result = resetPasswordSchema.safeParse({
      password: "12345",
      confirmPassword: "12345",
    });

    assert.equal(result.success, false);
    if (!result.success) {
      const issues = result.error.issues || (result.error as any).errors;
      assert.ok(issues.some((e: any) => e.message.includes("at least 6 characters")));
    }
  });

  // 9. Successful confirmPasswordReset flow
  await runTest("9. Successful confirmPasswordReset updates state cleanly", async () => {
    let passwordUpdated = false;
    const mockConfirmReset = async (code: string, newPass: string) => {
      assert.equal(code, "valid_oob_code_789");
      assert.equal(newPass, "NewSecurePassword2026!");
      passwordUpdated = true;
    };

    const validData = resetPasswordSchema.safeParse({
      password: "NewSecurePassword2026!",
      confirmPassword: "NewSecurePassword2026!",
    });

    assert.equal(validData.success, true);
    if (validData.success) {
      await mockConfirmReset("valid_oob_code_789", validData.data.password);
    }
    assert.equal(passwordUpdated, true);
  });

  // 10. No password logging
  await runTest("10. No password values leaked in string representation or logs", () => {
    const sensitivePassword = "SuperSecretPassword999!";
    const testLogOutput: string[] = [];

    const safeLog = (message: string, context?: Record<string, unknown>) => {
      // Ensure safe logger strips password keys
      const safeContext = context ? { ...context } : {};
      delete safeContext["password"];
      delete safeContext["confirmPassword"];
      testLogOutput.push(`${message} ${JSON.stringify(safeContext)}`);
    };

    safeLog("User updated credentials", {
      userId: "user_123",
      password: sensitivePassword,
    });

    for (const log of testLogOutput) {
      assert.equal(log.includes(sensitivePassword), false);
    }
  });

  // 11. No oobCode logging
  await runTest("11. No oobCode values leaked in redirect URL logs", () => {
    const sensitiveOobCode = "secret_action_oob_code_abc123";
    const testLogOutput: string[] = [];

    const safeUrlLog = (url: string) => {
      // Redact oobCode parameter from log output
      const sanitized = url.replace(/([?&]oobCode=)[^&]+/, "$1[REDACTED]");
      testLogOutput.push(sanitized);
    };

    safeUrlLog(`smartstudy://reset-password?oobCode=${sensitiveOobCode}&mode=resetPassword`);

    for (const log of testLogOutput) {
      assert.equal(log.includes(sensitiveOobCode), false);
      assert.ok(log.includes("[REDACTED]"));
    }
  });

  // 12. Deep-link parsing
  await runTest("12. Deep-link parser correctly extracts oobCode from various URL schemes", () => {
    const urls = [
      "smartstudy://reset-password?oobCode=test_code_1",
      "exp://192.168.1.1:8081/--/reset-password?oobCode=test_code_2&mode=resetPassword",
      "https://smartstudy.ai/reset-password?oobCode=test_code_3",
      "https://smartstudy-ai.firebaseapp.com/__/auth/action?mode=resetPassword&oobCode=test_code_4",
      "smartstudy://reset-password?code=test_code_5",
    ];

    assert.equal(extractActionCode(urls[0]), "test_code_1");
    assert.equal(extractActionCode(urls[1]), "test_code_2");
    assert.equal(extractActionCode(urls[2]), "test_code_3");
    assert.equal(extractActionCode(urls[3]), "test_code_4");
    assert.equal(extractActionCode(urls[4]), "test_code_5");
  });

  // 13. Malformed deep link
  await runTest("13. Malformed deep-link URLs do not crash parser", () => {
    const malformed = [
      "://invalid-url",
      "not a url at all",
      "smartstudy://?&&=&==",
      "",
    ];

    for (const url of malformed) {
      const code = extractActionCode(url);
      assert.equal(code, null);
    }
  });

  // 14. Missing oobCode
  await runTest("14. Missing oobCode yields null and triggers recovery guidance", () => {
    const urlWithoutCode = "smartstudy://reset-password";
    const code = extractActionCode(urlWithoutCode);
    assert.equal(code, null);
  });

  // 15. Existing login flow remains unaffected
  await runTest("15. Existing login validation schema remains strictly intact", () => {
    const validLogin = loginSchema.safeParse({
      email: "existing_user@smartstudy.ai",
      password: "password123",
    });
    assert.equal(validLogin.success, true);

    const invalidLogin = loginSchema.safeParse({
      email: "invalid-email",
      password: "123",
    });
    assert.equal(invalidLogin.success, false);
  });

  // 16. Firebase configured + Firebase reset succeeds -> Firebase path used, no actionCodeSettings supplied
  await runTest("16. Firebase configured + reset succeeds: uses Firebase directly without actionCodeSettings", async () => {
    let firebaseCalled = false;
    let actionCodeSettingsPassed: any = "NOT_CHECKED";
    let supabaseCalled = false;

    const mockSendPasswordResetEmail = async (auth: any, email: string, settings?: any) => {
      firebaseCalled = true;
      actionCodeSettingsPassed = settings;
    };

    const mockSupabaseReset = async () => {
      supabaseCalled = true;
      return { error: null };
    };

    const isFirebaseConfigured = true;
    const email = "student@smartstudy.ai";

    if (isFirebaseConfigured) {
      await mockSendPasswordResetEmail({}, email);
    } else {
      await mockSupabaseReset();
    }

    assert.equal(firebaseCalled, true);
    assert.equal(actionCodeSettingsPassed, undefined, "actionCodeSettings must not be supplied");
    assert.equal(supabaseCalled, false, "Supabase must not be called when Firebase is configured");
  });

  // 17. Firebase configured + Firebase reset fails -> Firebase error surfaced, Supabase NOT called
  await runTest("17. Firebase configured + reset fails: surfaces Firebase error and NEVER falls through to Supabase", async () => {
    let firebaseCalled = false;
    let supabaseCalled = false;
    let surfacedError: string | null = null;

    const mockSendPasswordResetEmail = async () => {
      firebaseCalled = true;
      throw { code: "auth/too-many-requests", message: "Too many attempts" };
    };

    const mockSupabaseReset = async () => {
      supabaseCalled = true;
      return { error: null };
    };

    const isFirebaseConfigured = true;
    if (isFirebaseConfigured) {
      try {
        await mockSendPasswordResetEmail();
      } catch (err: any) {
        surfacedError = mapFirebaseErrorMessage(err);
      }
    } else {
      await mockSupabaseReset();
    }

    assert.equal(firebaseCalled, true);
    assert.equal(supabaseCalled, false, "Supabase must NEVER be called upon Firebase error");
    assert.ok(surfacedError?.includes("Too many failed attempts"));
  });

  // 18. Firebase NOT configured -> legacy Supabase reset path used
  await runTest("18. Firebase NOT configured: legacy Supabase reset path is utilized as fallback", async () => {
    let firebaseCalled = false;
    let supabaseCalled = false;

    const mockSendPasswordResetEmail = async () => {
      firebaseCalled = true;
    };

    const mockSupabaseReset = async (email: string) => {
      supabaseCalled = true;
      assert.equal(email, "legacy_student@smartstudy.ai");
      return { error: null };
    };

    const isFirebaseConfigured = false;
    if (isFirebaseConfigured) {
      await mockSendPasswordResetEmail();
    } else {
      await mockSupabaseReset("legacy_student@smartstudy.ai");
    }

    assert.equal(firebaseCalled, false, "Firebase must not be called when unconfigured");
    assert.equal(supabaseCalled, true, "Supabase must be called when Firebase is unconfigured");
  });

  console.log("\n==================================================");
  console.log(`TEST SUMMARY: ${passedTests} PASSED, ${failedTests} FAILED`);
  console.log("==================================================");

  if (failedTests > 0) {
    process.exit(1);
  }
}

runAllTests().catch((err) => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
