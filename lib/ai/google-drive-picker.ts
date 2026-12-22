"use client";

import {
  ALLOWED_ATTACHMENT_MIME_TYPES,
  MAX_TUTOR_ATTACHMENTS,
  MAX_TUTOR_ATTACHMENTS_BYTES,
  sanitizeAttachmentFilename,
} from "./attachment-markers";

export const GOOGLE_DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
export const GOOGLE_DRIVE_MAX_RAW_IMAGE_BYTES = 12 * 1024 * 1024; // 12 MB pre-compression cap

export const GOOGLE_DOCS_MIME = "application/vnd.google-apps.document";
export const GOOGLE_SLIDES_MIME = "application/vnd.google-apps.presentation";
export const GOOGLE_SHEETS_MIME = "application/vnd.google-apps.spreadsheet";
export const DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export const GOOGLE_DRIVE_PICKER_MIME_TYPES = [
  ...ALLOWED_ATTACHMENT_MIME_TYPES,
  GOOGLE_DOCS_MIME,
  GOOGLE_SLIDES_MIME,
  GOOGLE_SHEETS_MIME,
] as const;

const GIS_SCRIPT_SRC = "https://accounts.google.com/gsi/client";
const GAPI_SCRIPT_SRC = "https://apis.google.com/js/api.js";

export interface GoogleDrivePickerConfig {
  clientId: string;
  apiKey: string;
  appId: string;
}

export interface DrivePickedFileMeta {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes?: number;
}

export interface DriveDownloadPlan {
  mode: "export" | "media";
  mimeType: string;
  outputMimeType: string;
  fileName: string;
  maxBytes: number;
  fallbackExport?: {
    mimeType: string;
    outputMimeType: string;
    fileName: string;
    reason: string;
  };
}

export interface DriveImportResult {
  cancelled: boolean;
  files: File[];
  warnings: string[];
  errors: string[];
}

export interface DownloadDriveFileResult {
  file?: File;
  warning?: string;
  error?: string;
  unauthorized?: boolean;
}

// Strictly in-memory OAuth access token (NEVER persisted to localStorage or sent to our server)
let cachedToken: { value: string; expiresAt: number } | null = null;
const scriptPromises = new Map<string, Promise<void>>();
let pickerLoadedPromise: Promise<void> | null = null;

/**
 * Literal process.env reads ensure Next.js/Turbopack statically inlines public vars into client bundles.
 */
export function getGoogleDrivePickerConfig(): GoogleDrivePickerConfig {
  return {
    clientId: (process.env.NEXT_PUBLIC_GOOGLE_DRIVE_CLIENT_ID || "").trim(),
    apiKey: (process.env.NEXT_PUBLIC_GOOGLE_DRIVE_API_KEY || "").trim(),
    appId: (process.env.NEXT_PUBLIC_GOOGLE_DRIVE_APP_ID || "").trim(),
  };
}

export function isGoogleDrivePickerConfigured(): boolean {
  const cfg = getGoogleDrivePickerConfig();
  return Boolean(cfg.clientId && cfg.apiKey && cfg.appId);
}

export function clearCachedGoogleDriveToken(): void {
  cachedToken = null;
}

export function normalizeDriveFilename(rawName: string, targetExt?: string): string {
  const cleaned = sanitizeAttachmentFilename(rawName || "drive-file");
  if (!targetExt) return cleaned;
  const normalizedExt = targetExt.startsWith(".") ? targetExt : `.${targetExt}`;
  if (cleaned.toLowerCase().endsWith(normalizedExt.toLowerCase())) {
    return cleaned;
  }
  const withoutKnownExt = cleaned.replace(
    /\.(pdf|docx?|pptx?|xlsx?|csv|txt|md|png|jpe?g|webp|gdoc|gslides|gsheet)$/i,
    ""
  );
  const base = (withoutKnownExt || cleaned).trim() || "drive-file";
  return sanitizeAttachmentFilename(`${base}${normalizedExt}`);
}

export function resolveDriveDownloadPlan(
  file: DrivePickedFileMeta
): DriveDownloadPlan | null {
  const mime = (file.mimeType || "").toLowerCase();

  if (mime === GOOGLE_DOCS_MIME) {
    return {
      mode: "export",
      mimeType: DOCX_MIME,
      outputMimeType: DOCX_MIME,
      fileName: normalizeDriveFilename(file.name, ".docx"),
      maxBytes: MAX_TUTOR_ATTACHMENTS_BYTES,
    };
  }

  if (mime === GOOGLE_SLIDES_MIME) {
    return {
      mode: "export",
      mimeType: "application/pdf",
      outputMimeType: "application/pdf",
      fileName: normalizeDriveFilename(file.name, ".pdf"),
      maxBytes: MAX_TUTOR_ATTACHMENTS_BYTES,
      fallbackExport: {
        mimeType: "text/plain",
        outputMimeType: "text/plain",
        fileName: normalizeDriveFilename(file.name, ".txt"),
        reason: "PDF exceeded 3.5 MB",
      },
    };
  }

  if (mime === GOOGLE_SHEETS_MIME) {
    return {
      mode: "export",
      mimeType: "text/csv",
      outputMimeType: "text/plain",
      fileName: normalizeDriveFilename(file.name, ".txt"),
      maxBytes: MAX_TUTOR_ATTACHMENTS_BYTES,
    };
  }

  if (
    ALLOWED_ATTACHMENT_MIME_TYPES.includes(
      mime as (typeof ALLOWED_ATTACHMENT_MIME_TYPES)[number]
    )
  ) {
    const isImage = mime.startsWith("image/");
    const fallbackExt =
      mime === "image/jpeg"
        ? ".jpg"
        : mime === "image/png"
          ? ".png"
          : mime === "image/webp"
            ? ".webp"
            : mime === "application/pdf"
              ? ".pdf"
              : mime === "text/markdown"
                ? ".md"
                : mime === "text/plain"
                  ? ".txt"
                  : ".docx";
    const hasExtension = /\.[a-z0-9]{2,5}$/i.test(file.name || "");
    return {
      mode: "media",
      mimeType: mime,
      outputMimeType: mime,
      fileName: hasExtension
        ? sanitizeAttachmentFilename(file.name)
        : normalizeDriveFilename(file.name, fallbackExt),
      maxBytes: isImage
        ? GOOGLE_DRIVE_MAX_RAW_IMAGE_BYTES
        : MAX_TUTOR_ATTACHMENTS_BYTES,
    };
  }

  return null;
}

/**
 * Downloads or exports a single picked Google Drive file directly in the browser
 * using the short-lived in-memory OAuth access token.
 */
export async function downloadDriveFile(params: {
  file: DrivePickedFileMeta;
  accessToken: string;
  fetchImpl?: typeof fetch;
}): Promise<DownloadDriveFileResult> {
  const { file, accessToken } = params;
  const fetchFn = params.fetchImpl ?? globalThis.fetch;
  const plan = resolveDriveDownloadPlan(file);
  const displayName = sanitizeAttachmentFilename(file.name);

  if (!plan) {
    return {
      error: `Unsupported Google Drive file type for "${displayName}". Choose PDF, images, Word (.docx), text, Docs, Slides, or Sheets.`,
    };
  }

  // Upfront binary size pre-check BEFORE downloading large files
  if (
    plan.mode === "media" &&
    typeof file.sizeBytes === "number" &&
    Number.isFinite(file.sizeBytes) &&
    file.sizeBytes > plan.maxBytes
  ) {
    const isImage = plan.mimeType.startsWith("image/");
    return {
      error: isImage
        ? `"${displayName}" exceeds the 12 MB raw image limit.`
        : `"${displayName}" exceeds the 3.5 MB upload limit.`,
    };
  }

  const encodedId = encodeURIComponent(file.id);
  const authHeaders = { Authorization: `Bearer ${accessToken}` };

  const attemptExport = async (mimeType: string) =>
    fetchFn(
      `https://www.googleapis.com/drive/v3/files/${encodedId}/export?mimeType=${encodeURIComponent(mimeType)}`,
      { method: "GET", headers: authHeaders }
    );

  const fetchTextFallback = async (
    fallback: NonNullable<DriveDownloadPlan["fallbackExport"]>
  ): Promise<DownloadDriveFileResult> => {
    const fbRes = await attemptExport(fallback.mimeType);
    if (fbRes.status === 401) {
      return { unauthorized: true, error: "Google Drive authorization expired. Please retry." };
    }
    if (!fbRes.ok) {
      return {
        error: `Could not import "${displayName}" from Google Drive (HTTP ${fbRes.status}).`,
      };
    }
    const fbBlob = await fbRes.blob();
    if (!fbBlob || fbBlob.size === 0) {
      return { error: `"${displayName}" exported empty content.` };
    }
    if (fbBlob.size > MAX_TUTOR_ATTACHMENTS_BYTES) {
      return { error: `"${fallback.fileName}" exceeds the 3.5 MB upload limit.` };
    }
    return {
      file: new File([fbBlob], fallback.fileName, {
        type: fallback.outputMimeType,
        lastModified: Date.now(),
      }),
      warning: `Imported "${displayName}" as text because the ${fallback.reason}.`,
    };
  };

  try {
    const res =
      plan.mode === "export"
        ? await attemptExport(plan.mimeType)
        : await fetchFn(
            `https://www.googleapis.com/drive/v3/files/${encodedId}?alt=media`,
            { method: "GET", headers: authHeaders }
          );

    if (res.status === 401) {
      return {
        unauthorized: true,
        error: "Google Drive authorization expired. Please retry.",
      };
    }

    if (!res.ok) {
      const errText = (await res.text().catch(() => "")).toLowerCase();
      if (
        plan.fallbackExport &&
        (errText.includes("exportsizelimitexceeded") ||
          errText.includes("too large") ||
          res.status === 403 ||
          res.status === 400)
      ) {
        return await fetchTextFallback(plan.fallbackExport);
      }
      return {
        error: `Could not import "${displayName}" from Google Drive (HTTP ${res.status}).`,
      };
    }

    const blob = await res.blob();
    if (!blob || blob.size === 0) {
      return { error: `"${displayName}" is empty or could not be exported.` };
    }

    if (blob.size > plan.maxBytes) {
      if (plan.fallbackExport) {
        return await fetchTextFallback(plan.fallbackExport);
      }
      const isImage = plan.outputMimeType.startsWith("image/");
      return {
        error: isImage
          ? `"${displayName}" exceeds the 12 MB raw image limit.`
          : `"${plan.fileName}" exceeds the 3.5 MB upload limit.`,
      };
    }

    return {
      file: new File([blob], plan.fileName, {
        type: plan.outputMimeType,
        lastModified: Date.now(),
      }),
    };
  } catch {
    return {
      error: `Network error while importing "${displayName}" from Google Drive.`,
    };
  }
}

function loadScriptOnce(src: string): Promise<void> {
  const existing = scriptPromises.get(src);
  if (existing) return existing;

  const promise = new Promise<void>((resolve, reject) => {
    const existingEl = document.querySelector<HTMLScriptElement>(
      `script[src="${src}"]`
    );
    if (existingEl && existingEl.dataset.loaded === "true") {
      resolve();
      return;
    }

    const script = existingEl || document.createElement("script");
    script.src = src;
    script.async = true;
    script.defer = true;

    const onLoad = () => {
      script.dataset.loaded = "true";
      resolve();
    };
    const onError = () => {
      scriptPromises.delete(src);
      reject(new Error(`Failed to load Google script: ${src}`));
    };

    script.addEventListener("load", onLoad, { once: true });
    script.addEventListener("error", onError, { once: true });
    if (!existingEl) {
      document.head.appendChild(script);
    }
  });

  scriptPromises.set(src, promise);
  return promise;
}

interface GoogleGlobal {
  accounts?: {
    oauth2?: {
      initTokenClient: (cfg: {
        client_id: string;
        scope: string;
        callback: (resp: {
          access_token?: string;
          expires_in?: number | string;
          error?: string;
          error_description?: string;
        }) => void;
        error_callback?: (err: { type?: string }) => void;
      }) => {
        requestAccessToken: (opts?: { prompt?: string }) => void;
      };
    };
  };
  picker?: {
    Action: { PICKED: string; CANCEL: string };
    Feature: { MULTISELECT_ENABLED: string };
    ViewId: { DOCS: string };
    Document: {
      ID: string;
      NAME: string;
      MIME_TYPE: string;
      SIZE_BYTES: string;
    };
    Response: { ACTION: string; DOCUMENTS: string };
    DocsView: new (viewId: string) => {
      setIncludeFolders: (val: boolean) => unknown;
      setSelectFolderEnabled: (val: boolean) => unknown;
      setMimeTypes: (mimes: string) => unknown;
    };
    PickerBuilder: new () => {
      setTitle: (title: string) => any;
      setAppId: (appId: string) => any;
      setOAuthToken: (token: string) => any;
      setDeveloperKey: (key: string) => any;
      addView: (view: unknown) => any;
      enableFeature: (feature: string) => any;
      setMaxItems: (max: number) => any;
      setCallback: (cb: (data: any) => void) => any;
      build: () => { setVisible: (visible: boolean) => void };
    };
  };
}

interface GapiGlobal {
  load: (
    moduleName: string,
    opts: { callback: () => void; onerror?: () => void }
  ) => void;
}

async function ensureGooglePickerLoaded(): Promise<{
  google: GoogleGlobal;
  gapi: GapiGlobal;
}> {
  await Promise.all([
    loadScriptOnce(GIS_SCRIPT_SRC),
    loadScriptOnce(GAPI_SCRIPT_SRC),
  ]);

  const gapi = (window as unknown as { gapi?: GapiGlobal }).gapi;
  if (!gapi?.load) {
    throw new Error("Google API loader is unavailable.");
  }

  if (!pickerLoadedPromise) {
    pickerLoadedPromise = new Promise<void>((resolve, reject) => {
      gapi.load("picker", {
        callback: () => resolve(),
        onerror: () => {
          pickerLoadedPromise = null;
          reject(new Error("Failed to initialize Google Picker."));
        },
      });
    });
  }
  await pickerLoadedPromise;

  const google = (window as unknown as { google?: GoogleGlobal }).google;
  if (!google?.accounts?.oauth2 || !google?.picker) {
    throw new Error("Google Drive Picker is unavailable.");
  }
  return { google, gapi };
}

function requestDriveAccessToken(
  google: GoogleGlobal,
  clientId: string,
  forcePrompt = false
): Promise<{ token?: string; cancelled?: boolean; error?: string }> {
  if (!forcePrompt && cachedToken && Date.now() < cachedToken.expiresAt - 60_000) {
    return Promise.resolve({ token: cachedToken.value });
  }

  return new Promise((resolve) => {
    const tokenClient = google.accounts!.oauth2!.initTokenClient({
      client_id: clientId,
      scope: GOOGLE_DRIVE_SCOPE,
      callback: (resp) => {
        if (resp.error) {
          if (resp.error === "access_denied" || resp.error === "popup_closed") {
            resolve({ cancelled: true });
            return;
          }
          resolve({
            error: "Google Drive authorization could not be completed. Please try again.",
          });
          return;
        }
        if (!resp.access_token) {
          resolve({ error: "No access token returned from Google Drive." });
          return;
        }
        const expiresInSec = Number(resp.expires_in) || 3500;
        cachedToken = {
          value: resp.access_token,
          expiresAt: Date.now() + expiresInSec * 1000,
        };
        resolve({ token: resp.access_token });
      },
      error_callback: (err) => {
        if (err?.type === "popup_closed") {
          resolve({ cancelled: true });
          return;
        }
        if (err?.type === "popup_failed_to_open") {
          resolve({
            error:
              "Popup was blocked by your browser. Please allow popups for this site and try again.",
          });
          return;
        }
        resolve({
          error: "Google Drive sign-in window could not be opened. Please try again.",
        });
      },
    });

    tokenClient.requestAccessToken({ prompt: forcePrompt ? "consent" : "" });
  });
}

function openPickerModal(params: {
  google: GoogleGlobal;
  config: GoogleDrivePickerConfig;
  accessToken: string;
  maxSelectable: number;
}): Promise<{ cancelled: boolean; docs: DrivePickedFileMeta[] }> {
  const { google, config, accessToken, maxSelectable } = params;
  const pickerApi = google.picker!;

  return new Promise((resolve) => {
    const docsView = new pickerApi.DocsView(pickerApi.ViewId.DOCS);
    docsView.setIncludeFolders(true);
    docsView.setSelectFolderEnabled(false);
    docsView.setMimeTypes(GOOGLE_DRIVE_PICKER_MIME_TYPES.join(","));

    const builder = new pickerApi.PickerBuilder()
      .setTitle("Select study files from Google Drive")
      .setAppId(config.appId)
      .setOAuthToken(accessToken)
      .setDeveloperKey(config.apiKey)
      .addView(docsView)
      .setMaxItems(Math.max(1, maxSelectable))
      .setCallback((data: Record<string, any>) => {
        const action = data?.[pickerApi.Response.ACTION];
        if (action === pickerApi.Action.CANCEL) {
          resolve({ cancelled: true, docs: [] });
          return;
        }
        if (action !== pickerApi.Action.PICKED) {
          return;
        }
        const rawDocs = Array.isArray(data?.[pickerApi.Response.DOCUMENTS])
          ? data[pickerApi.Response.DOCUMENTS]
          : [];
        const docs: DrivePickedFileMeta[] = rawDocs
          .slice(0, maxSelectable)
          .map((doc: Record<string, unknown>) => ({
            id: String(doc[pickerApi.Document.ID] || ""),
            name: String(doc[pickerApi.Document.NAME] || "drive-file"),
            mimeType: String(doc[pickerApi.Document.MIME_TYPE] || ""),
            sizeBytes:
              doc[pickerApi.Document.SIZE_BYTES] !== undefined
                ? Number(doc[pickerApi.Document.SIZE_BYTES])
                : undefined,
          }))
          .filter((doc: DrivePickedFileMeta) => Boolean(doc.id));
        resolve({ cancelled: false, docs });
      });

    if (maxSelectable > 1) {
      builder.enableFeature(pickerApi.Feature.MULTISELECT_ENABLED);
    }

    const picker = builder.build();
    picker.setVisible(true);
  });
}

/**
 * Orchestrates lazy script loading, in-memory OAuth consent (drive.file scope),
 * Google Picker selection, direct browser-to-Drive download/export, and single
 * expired-token retry.
 */
export async function pickAndDownloadFromGoogleDrive(
  maxSelectable: number = MAX_TUTOR_ATTACHMENTS
): Promise<DriveImportResult> {
  const config = getGoogleDrivePickerConfig();
  if (!config.clientId || !config.apiKey || !config.appId) {
    return {
      cancelled: false,
      files: [],
      warnings: [],
      errors: ["Google Drive import is not configured right now."],
    };
  }

  const slotCap = Math.max(0, Math.min(MAX_TUTOR_ATTACHMENTS, maxSelectable));
  if (slotCap === 0) {
    return {
      cancelled: false,
      files: [],
      warnings: [],
      errors: [`You can attach up to ${MAX_TUTOR_ATTACHMENTS} files per message.`],
    };
  }

  let loaded: { google: GoogleGlobal; gapi: GapiGlobal };
  try {
    loaded = await ensureGooglePickerLoaded();
  } catch {
    return {
      cancelled: false,
      files: [],
      warnings: [],
      errors: ["Could not load Google Drive Picker. Please check your connection and try again."],
    };
  }

  let tokenRes = await requestDriveAccessToken(loaded.google, config.clientId, false);
  if (tokenRes.cancelled) {
    return { cancelled: true, files: [], warnings: [], errors: [] };
  }
  if (!tokenRes.token) {
    return {
      cancelled: false,
      files: [],
      warnings: [],
      errors: [tokenRes.error || "Unable to authorize Google Drive."],
    };
  }

  let accessToken = tokenRes.token;
  const pickRes = await openPickerModal({
    google: loaded.google,
    config,
    accessToken,
    maxSelectable: slotCap,
  });

  if (pickRes.cancelled || pickRes.docs.length === 0) {
    return { cancelled: true, files: [], warnings: [], errors: [] };
  }

  const files: File[] = [];
  const warnings: string[] = [];
  const errors: string[] = [];
  let retriedAuth = false;

  for (const doc of pickRes.docs) {
    let dl = await downloadDriveFile({ file: doc, accessToken });
    if (dl.unauthorized && !retriedAuth) {
      retriedAuth = true;
      clearCachedGoogleDriveToken();
      tokenRes = await requestDriveAccessToken(loaded.google, config.clientId, true);
      if (tokenRes.cancelled) {
        return { cancelled: true, files: [], warnings: [], errors: [] };
      }
      if (!tokenRes.token) {
        errors.push(tokenRes.error || "Google Drive session expired. Please try again.");
        break;
      }
      accessToken = tokenRes.token;
      dl = await downloadDriveFile({ file: doc, accessToken });
    }

    if (dl.file) files.push(dl.file);
    if (dl.warning) warnings.push(dl.warning);
    if (dl.error) errors.push(dl.error);
  }

  return { cancelled: false, files, warnings, errors };
}
