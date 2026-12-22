export const MAX_TUTOR_ATTACHMENTS = 3;
export const MAX_TUTOR_ATTACHMENTS_BYTES = Math.floor(3.5 * 1024 * 1024); // 3.5 MB (under Vercel 4.5 MB limit)
export const MAX_ATTACHMENT_TEXT_CHARS = 24_000;

export const DEFAULT_ATTACHMENT_PROMPT =
  "Analyze the attached study material and explain or help solve it clearly.";

export const ALLOWED_ATTACHMENT_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
  "text/markdown",
] as const;

export const ATTACHMENT_ACCEPT_ATTR =
  "image/jpeg,image/png,image/webp,application/pdf,.docx,.txt,.md";

export type TutorAttachmentKind = "image" | "pdf" | "docx" | "text";

export interface TutorAttachmentMeta {
  name: string;
  mimeType: string;
  kind: TutorAttachmentKind;
  size?: number;
}

const ATTACHMENT_MARKER_PREFIX = "[[ATTACHMENTS:";
const ATTACHMENT_MARKER_SUFFIX = "]]";

export function sanitizeAttachmentFilename(raw: string): string {
  const base = (raw || "attachment")
    .split(/[\\/]/)
    .pop() || "attachment";
  const cleaned = base
    .replace(/[\u0000-\u001f\u007f"<>[\]\r\n]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return (cleaned || "attachment").slice(0, 120);
}

export function getAttachmentKind(mimeType: string): TutorAttachmentKind {
  if (mimeType.startsWith("image/")) return "image";
  if (mimeType === "application/pdf") return "pdf";
  if (
    mimeType ===
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    return "docx";
  }
  return "text";
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function isSupportedClientExtensionOrMime(
  fileName: string,
  mimeType: string
): boolean {
  const lowerMime = (mimeType || "").toLowerCase();
  if (
    ALLOWED_ATTACHMENT_MIME_TYPES.includes(
      lowerMime as (typeof ALLOWED_ATTACHMENT_MIME_TYPES)[number]
    )
  ) {
    return true;
  }
  const lowerName = (fileName || "").toLowerCase();
  return (
    lowerName.endsWith(".jpg") ||
    lowerName.endsWith(".jpeg") ||
    lowerName.endsWith(".png") ||
    lowerName.endsWith(".webp") ||
    lowerName.endsWith(".pdf") ||
    lowerName.endsWith(".docx") ||
    lowerName.endsWith(".txt") ||
    lowerName.endsWith(".md")
  );
}

export function inferClientAttachmentKind(
  fileName: string,
  mimeType: string
): TutorAttachmentKind {
  const lowerMime = (mimeType || "").toLowerCase();
  if (lowerMime.startsWith("image/")) return "image";
  if (lowerMime === "application/pdf") return "pdf";
  if (lowerMime.includes("wordprocessingml")) return "docx";
  const lowerName = (fileName || "").toLowerCase();
  if (/\.(png|jpe?g|webp)$/.test(lowerName)) return "image";
  if (lowerName.endsWith(".pdf")) return "pdf";
  if (lowerName.endsWith(".docx")) return "docx";
  return "text";
}

/**
 * Encodes lightweight attachment metadata (name, mimeType, kind, size — NEVER binary/base64)
 * into a leading line on TutorMessage.content so saved history renders attachment chips
 * without requiring Prisma schema changes.
 */
export function serializeAttachmentMarkers(meta: TutorAttachmentMeta[]): string {
  if (!meta.length) return "";
  const safeList = meta.slice(0, MAX_TUTOR_ATTACHMENTS).map((m) => ({
    name: sanitizeAttachmentFilename(m.name),
    mimeType: m.mimeType,
    kind: m.kind,
    ...(typeof m.size === "number" && Number.isFinite(m.size) && m.size > 0
      ? { size: Math.round(m.size) }
      : {}),
  }));
  return `${ATTACHMENT_MARKER_PREFIX}${JSON.stringify(safeList)}${ATTACHMENT_MARKER_SUFFIX}`;
}

export function parseMessageWithAttachments(content: string): {
  text: string;
  attachments: TutorAttachmentMeta[];
} {
  if (!content || !content.startsWith(ATTACHMENT_MARKER_PREFIX)) {
    return { text: content || "", attachments: [] };
  }

  const newlineIdx = content.indexOf("\n");
  const firstLine = (newlineIdx === -1 ? content : content.slice(0, newlineIdx)).replace(/\r$/, "");
  if (!firstLine.endsWith(ATTACHMENT_MARKER_SUFFIX)) {
    return { text: content, attachments: [] };
  }

  const jsonSlice = firstLine.slice(
    ATTACHMENT_MARKER_PREFIX.length,
    firstLine.length - ATTACHMENT_MARKER_SUFFIX.length
  );
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonSlice);
  } catch {
    return { text: content, attachments: [] };
  }

  if (!Array.isArray(parsed)) {
    return { text: content, attachments: [] };
  }

  const attachments: TutorAttachmentMeta[] = [];
  for (const item of parsed.slice(0, MAX_TUTOR_ATTACHMENTS)) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    if (typeof rec.name !== "string" || typeof rec.mimeType !== "string") continue;
    const kind: TutorAttachmentKind =
      rec.kind === "image" ||
      rec.kind === "pdf" ||
      rec.kind === "docx" ||
      rec.kind === "text"
        ? rec.kind
        : getAttachmentKind(rec.mimeType);
    attachments.push({
      name: sanitizeAttachmentFilename(rec.name),
      mimeType: rec.mimeType,
      kind,
      ...(typeof rec.size === "number" && Number.isFinite(rec.size) && rec.size > 0
        ? { size: rec.size }
        : {}),
    });
  }

  const rest = newlineIdx === -1 ? "" : content.slice(newlineIdx + 1);
  return { text: rest, attachments };
}
