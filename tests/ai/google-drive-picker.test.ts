/**
 * tests/ai/google-drive-picker.test.ts
 *
 * Standalone unit tests for the Google Drive Picker helper:
 * 1. isGoogleDrivePickerConfigured() requires all 3 NEXT_PUBLIC_GOOGLE_DRIVE_* vars.
 * 2. Filename normalization & Workspace export MIME mappings:
 *    - Google Docs -> .docx
 *    - Google Slides -> .pdf (with automatic text/plain .txt fallback when > 3.5 MB or exportSizeLimitExceeded)
 *    - Google Sheets -> .txt (exported as text/csv)
 * 3. Binary file size pre-check rejects oversized PDFs (> 3.5 MB) BEFORE calling fetch,
 *    while allowing raw images up to 12 MB for client-side compression.
 * 4. Standard binary download & expired token (401) signaling.
 * 5. CSP header in next.config.mjs permits required Google Picker/GIS origins.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  DOCX_MIME,
  GOOGLE_DOCS_MIME,
  GOOGLE_DRIVE_MAX_RAW_IMAGE_BYTES,
  GOOGLE_DRIVE_SCOPE,
  GOOGLE_SHEETS_MIME,
  GOOGLE_SLIDES_MIME,
  downloadDriveFile,
  isGoogleDrivePickerConfigured,
  normalizeDriveFilename,
  pickAndDownloadFromGoogleDrive,
  resolveDriveDownloadPlan,
} from "../../lib/ai/google-drive-picker";
import { MAX_TUTOR_ATTACHMENTS_BYTES } from "../../lib/ai/attachment-markers";

const originalEnv = { ...process.env };
let passed = 0;
let failed = 0;

function resetDriveEnv() {
  delete process.env.NEXT_PUBLIC_GOOGLE_DRIVE_CLIENT_ID;
  delete process.env.NEXT_PUBLIC_GOOGLE_DRIVE_API_KEY;
  delete process.env.NEXT_PUBLIC_GOOGLE_DRIVE_APP_ID;
}

async function runTest(name: string, fn: () => void | Promise<void>) {
  resetDriveEnv();
  try {
    await fn();
    console.log(`  PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`  FAIL: ${name}`);
    console.error(err);
    failed++;
  } finally {
    process.env = { ...originalEnv };
  }
}

async function runAll() {
  console.log("==================================================");
  console.log("RUNNING GOOGLE DRIVE PICKER UNIT TESTS");
  console.log("==================================================\n");

  await runTest("1. isGoogleDrivePickerConfigured() requires all 3 public env vars", () => {
    assert.equal(GOOGLE_DRIVE_SCOPE, "https://www.googleapis.com/auth/drive.file");
    assert.equal(isGoogleDrivePickerConfigured(), false);

    process.env.NEXT_PUBLIC_GOOGLE_DRIVE_CLIENT_ID = "client.apps.googleusercontent.com";
    assert.equal(isGoogleDrivePickerConfigured(), false);

    process.env.NEXT_PUBLIC_GOOGLE_DRIVE_API_KEY = "AIzaFakeKey";
    assert.equal(isGoogleDrivePickerConfigured(), false);

    process.env.NEXT_PUBLIC_GOOGLE_DRIVE_APP_ID = "123456789";
    assert.equal(isGoogleDrivePickerConfigured(), true);
  });

  await runTest("2. Filename normalization & Workspace MIME mappings (Docs, Slides, Sheets)", () => {
    assert.equal(normalizeDriveFilename("Lecture 1 Notes", ".docx"), "Lecture 1 Notes.docx");
    assert.equal(normalizeDriveFilename("Already.docx", ".docx"), "Already.docx");
    assert.equal(normalizeDriveFilename("Budget.xlsx", ".txt"), "Budget.txt");
    assert.equal(normalizeDriveFilename("../bad:name?.gdoc", ".docx"), "bad:name?.docx");

    const docsPlan = resolveDriveDownloadPlan({
      id: "doc1",
      name: "Organic Chemistry Summary",
      mimeType: GOOGLE_DOCS_MIME,
    });
    assert.ok(docsPlan);
    assert.equal(docsPlan.mode, "export");
    assert.equal(docsPlan.mimeType, DOCX_MIME);
    assert.equal(docsPlan.fileName, "Organic Chemistry Summary.docx");

    const slidesPlan = resolveDriveDownloadPlan({
      id: "slide1",
      name: "Midterm Review Deck",
      mimeType: GOOGLE_SLIDES_MIME,
    });
    assert.ok(slidesPlan);
    assert.equal(slidesPlan.mode, "export");
    assert.equal(slidesPlan.mimeType, "application/pdf");
    assert.equal(slidesPlan.fileName, "Midterm Review Deck.pdf");
    assert.equal(slidesPlan.fallbackExport?.mimeType, "text/plain");
    assert.equal(slidesPlan.fallbackExport?.fileName, "Midterm Review Deck.txt");

    const sheetsPlan = resolveDriveDownloadPlan({
      id: "sheet1",
      name: "Lab Measurements",
      mimeType: GOOGLE_SHEETS_MIME,
    });
    assert.ok(sheetsPlan);
    assert.equal(sheetsPlan.mode, "export");
    assert.equal(sheetsPlan.mimeType, "text/csv");
    assert.equal(sheetsPlan.outputMimeType, "text/plain");
    assert.equal(sheetsPlan.fileName, "Lab Measurements.txt");

    assert.equal(
      resolveDriveDownloadPlan({ id: "zip1", name: "archive.zip", mimeType: "application/zip" }),
      null
    );
  });

  await runTest("3. Google Docs exports as .docx and Google Sheets exports CSV wrapped as .txt", async () => {
    const calledUrls: string[] = [];
    const mockFetch = (async (url: any, init: any) => {
      calledUrls.push(String(url));
      assert.equal(init?.headers?.Authorization, "Bearer fake-token");
      if (String(url).includes(encodeURIComponent(DOCX_MIME))) {
        return new Response(new Uint8Array([0x50, 0x4b, 0x03, 0x04]), {
          status: 200,
          headers: { "Content-Type": DOCX_MIME },
        });
      }
      return new Response("x,y\n1,2\n", {
        status: 200,
        headers: { "Content-Type": "text/csv" },
      });
    }) as typeof fetch;

    const docRes = await downloadDriveFile({
      file: { id: "d1", name: "Essay Draft", mimeType: GOOGLE_DOCS_MIME },
      accessToken: "fake-token",
      fetchImpl: mockFetch,
    });
    assert.ok(docRes.file);
    assert.equal(docRes.file.name, "Essay Draft.docx");
    assert.equal(docRes.file.type, DOCX_MIME);

    const sheetRes = await downloadDriveFile({
      file: { id: "s1", name: "Data Table", mimeType: GOOGLE_SHEETS_MIME },
      accessToken: "fake-token",
      fetchImpl: mockFetch,
    });
    assert.ok(sheetRes.file);
    assert.equal(sheetRes.file.name, "Data Table.txt");
    assert.equal(sheetRes.file.type, "text/plain");
    assert.equal(await sheetRes.file.text(), "x,y\n1,2\n");
    assert.equal(calledUrls.length, 2);
  });

  await runTest("4. Google Slides PDF export > 3.5 MB or exportSizeLimitExceeded falls back to .txt", async () => {
    // Case A: oversized PDF blob triggers automatic text/plain export fallback
    const oversizedPdf = new Uint8Array(MAX_TUTOR_ATTACHMENTS_BYTES + 1024);
    const urlsA: string[] = [];
    const resA = await downloadDriveFile({
      file: { id: "sl1", name: "Big Deck", mimeType: GOOGLE_SLIDES_MIME },
      accessToken: "fake-token",
      fetchImpl: (async (url: any) => {
        urlsA.push(String(url));
        if (String(url).includes("application%2Fpdf")) {
          return new Response(oversizedPdf, { status: 200 });
        }
        return new Response("Slide 1: Key definitions", { status: 200 });
      }) as typeof fetch,
    });
    assert.equal(urlsA.length, 2);
    assert.ok(resA.file);
    assert.equal(resA.file.name, "Big Deck.txt");
    assert.equal(resA.file.type, "text/plain");
    assert.ok(resA.warning?.includes("as text"));

    // Case B: Drive returns exportSizeLimitExceeded on PDF export -> falls back cleanly
    const resB = await downloadDriveFile({
      file: { id: "sl2", name: "Huge Lecture", mimeType: GOOGLE_SLIDES_MIME },
      accessToken: "fake-token",
      fetchImpl: (async (url: any) => {
        if (String(url).includes("application%2Fpdf")) {
          return new Response(
            JSON.stringify({ error: { errors: [{ reason: "exportSizeLimitExceeded" }] } }),
            { status: 403 }
          );
        }
        return new Response("Slide 1: Summary text", { status: 200 });
      }) as typeof fetch,
    });
    assert.ok(resB.file);
    assert.equal(resB.file.name, "Huge Lecture.txt");
    assert.ok(resB.warning?.includes("Huge Lecture"));
  });

  await runTest("5. Binary size pre-check rejects oversized PDF before fetch, allows raw image up to 12 MB", async () => {
    let fetchCalled = false;
    const mockFetch = (async () => {
      fetchCalled = true;
      return new Response(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]), { status: 200 });
    }) as typeof fetch;

    const hugePdf = await downloadDriveFile({
      file: {
        id: "p1",
        name: "Textbook.pdf",
        mimeType: "application/pdf",
        sizeBytes: MAX_TUTOR_ATTACHMENTS_BYTES + 500,
      },
      accessToken: "fake-token",
      fetchImpl: mockFetch,
    });
    assert.equal(fetchCalled, false, "Oversized non-image PDF must be rejected before fetching");
    assert.ok(hugePdf.error?.includes("3.5 MB"));

    const hugeImage = await downloadDriveFile({
      file: {
        id: "img_huge",
        name: "RawScan.jpg",
        mimeType: "image/jpeg",
        sizeBytes: GOOGLE_DRIVE_MAX_RAW_IMAGE_BYTES + 1,
      },
      accessToken: "fake-token",
      fetchImpl: mockFetch,
    });
    assert.equal(fetchCalled, false, "Raw image > 12 MB must be rejected before fetching");
    assert.ok(hugeImage.error?.includes("12 MB"));

    const compressibleImage = await downloadDriveFile({
      file: {
        id: "img_ok",
        name: "PhonePhoto.jpg",
        mimeType: "image/jpeg",
        sizeBytes: 5 * 1024 * 1024, // 5 MB raw image allowed pre-compression
      },
      accessToken: "fake-token",
      fetchImpl: mockFetch,
    });
    assert.equal(fetchCalled, true);
    assert.ok(compressibleImage.file);
    assert.equal(compressibleImage.file.name, "PhonePhoto.jpg");
  });

  await runTest("6. Expired token (401) signals unauthorized; missing config returns graceful error", async () => {
    const expired = await downloadDriveFile({
      file: { id: "t1", name: "notes.txt", mimeType: "text/plain" },
      accessToken: "stale-token",
      fetchImpl: (async () => new Response("Unauthorized", { status: 401 })) as typeof fetch,
    });
    assert.equal(expired.unauthorized, true);
    assert.equal(expired.file, undefined);

    const unconfigured = await pickAndDownloadFromGoogleDrive(3);
    assert.equal(unconfigured.files.length, 0);
    assert.ok(unconfigured.errors[0]?.includes("not configured"));
  });

  await runTest("7. next.config.mjs CSP allows required Google GIS & Picker origins", () => {
    const nextCfg = fs.readFileSync(path.resolve("next.config.mjs"), "utf8");
    assert.ok(nextCfg.includes("https://apis.google.com"));
    assert.ok(nextCfg.includes("https://accounts.google.com"));
    assert.ok(nextCfg.includes("https://docs.google.com"));
    assert.ok(nextCfg.includes("https://drive.google.com"));
    assert.ok(nextCfg.includes("https://www.googleapis.com"));
  });

  console.log("\n==================================================");
  console.log(`GOOGLE DRIVE PICKER SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log("==================================================");
  if (failed > 0) process.exit(1);
}

runAll().catch((err) => {
  console.error("Fatal test runner error:", err);
  process.exit(1);
});
