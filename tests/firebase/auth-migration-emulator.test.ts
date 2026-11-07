import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { deleteApp as deleteClientApp, initializeApp as initializeClientApp } from "firebase/app";
import {
  confirmPasswordReset,
  connectAuthEmulator,
  getAuth as getClientAuth,
  signInWithEmailAndPassword,
  verifyPasswordResetCode,
} from "firebase/auth";
import { deleteApp as deleteAdminApp, initializeApp as initializeAdminApp } from "firebase-admin/app";
import { getAuth as getAdminAuth } from "firebase-admin/auth";

async function main(): Promise<void> {
  const emulatorHost = process.env.FIREBASE_AUTH_EMULATOR_HOST || "127.0.0.1:9099";
  process.env.FIREBASE_AUTH_EMULATOR_HOST = emulatorHost;

  const projectId = "demo-smartstudy";
  const runId = randomUUID();
  const adminApp = initializeAdminApp({ projectId }, "auth-import-admin-" + runId);
  const clientApp = initializeClientApp(
    {
      apiKey: "demo-api-key",
      authDomain: "localhost",
      projectId,
      appId: "demo-app-id",
    },
    "auth-import-client-" + runId
  );
  const clientAuth = getClientAuth(clientApp);
  connectAuthEmulator(clientAuth, `http://${emulatorHost}`, { disableWarnings: true });

  try {
    const adminAuth = getAdminAuth(adminApp);
    const uid = randomUUID();
    const email = `migration-${runId}@example.test`;
    const importResult = await adminAuth.importUsers([
      { uid, email, emailVerified: false },
    ]);

    assert.equal(importResult.successCount, 1);
    assert.equal(importResult.failureCount, 0);
    assert.equal((await adminAuth.getUser(uid)).uid, uid);

    const resetLink = await adminAuth.generatePasswordResetLink(email);
    const actionCode = new URL(resetLink).searchParams.get("oobCode");
    assert.ok(actionCode, "Firebase must return a usable reset action code.");

    assert.equal(await verifyPasswordResetCode(clientAuth, actionCode), email);
    const newPassword = "Safe-Test-Password-123!";
    await confirmPasswordReset(clientAuth, actionCode, newPassword);
    const signedIn = await signInWithEmailAndPassword(clientAuth, email, newPassword);
    assert.equal(signedIn.user.uid, uid);

    console.log("PASS: imported passwordless accounts can complete a Firebase reset and keep the legacy UID.");
  } finally {
    await Promise.all([deleteClientApp(clientApp), deleteAdminApp(adminApp)]);
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Auth emulator migration test failed.";
  console.error(message);
  process.exitCode = 1;
});
