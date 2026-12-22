import mammoth from "mammoth";
import {
  MAX_ATTACHMENT_TEXT_CHARS,
  MAX_TUTOR_ATTACHMENTS,
  MAX_TUTOR_ATTACHMENTS_BYTES,
  getAttachmentKind,
  sanitizeAttachmentFilename,
  type TutorAttachmentMeta,
} from "./attachment-markers";
import type { TutorAttachmentInput } from "./providers/types";

export {
  ALLOWED_ATTACHMENT_MIME_TYPES,
  ATTACHMENT_ACCEPT_ATTR,
  DEFAULT_ATTACHMENT_PROMPT,
  MAX_ATTACHMENT_TEXT_CHARS,
  MAX_TUTOR_ATTACHMENTS,
  MAX_TUTOR_ATTACHMENTS_BYTES,
  formatFileSize,
  getAttachmentKind,
  parseMessageWithAttachments,
  sanitizeAttachmentFilename,
  serializeAttachmentMarkers,
  type TutorAttachmentKind,
  type TutorAttachmentMeta,
} from "./attachment-markers";

export class AttachmentValidationError extends Error {
  constructor(
    message: string,
    public readonly status: 400 | 413 = 400,
    public readonly code = "INVALID_ATTACHMENT"
  ) {
    super(message);
    this.name = "AttachmentValidationError";
  }
}

export interface IncomingAttachmentFile {
  name: string;
  type?: string;
  buffer: Buffer;
}

export interface ProcessedAttachmentsResult {
  attachments: TutorAttachmentInput[];
  meta: TutorAttachmentMeta[];
  hasBinaryAttachments: boolean;
  totalBytes: number;
}

function isJpeg(buf: Buffer): boolean {
  return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
}

function isPng(buf: Buffer): boolean {
  return (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  );
}

function isWebp(buf: Buffer): boolean {
  return (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  );
}

function isPdf(buf: Buffer): boolean {
  return buf.length >= 5 && buf.subarray(0, 5).toString("ascii") === "%PDF-";
}

function isZipHeader(buf: Buffer): boolean {
  return (
    buf.length >= 4 &&
    buf[0] === 0x50 &&
    buf[1] === 0x4b &&
    (buf[2] === 0x03 || buf[2] === 0x05) &&
    (buf[3] === 0x04 || buf[3] === 0x06)
  );
}

function looksLikeDocxZip(buf: Buffer): boolean {
  if (!isZipHeader(buf)) return false;
  // OOXML .docx archives contain [Content_Types].xml and word/ entries in central/local headers
  const hasContentTypes = buf.includes(Buffer.from("[Content_Types].xml", "ascii"));
  const hasWordDir = buf.includes(Buffer.from("word/", "ascii"));
  return hasContentTypes && hasWordDir;
}

function isSafeUtf8Text(buf: Buffer): boolean {
  if (buf.length === 0) return false;
  // Reject binary files carrying NUL bytes
  if (buf.includes(0x00)) return false;
  // Reject executable / archive / media magic bytes disguised as .txt/.md
  if (isJpeg(buf) || isPng(buf) || isWebp(buf) || isPdf(buf) || isZipHeader(buf)) {
    return false;
  }
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(buf);
    return true;
  } catch {
    return false;
  }
}

/**
 * Verifies file content using strict magic-byte signatures rather than trusting
 * client-supplied MIME types or file extensions alone.
 */
export function detectMimeTypeFromBytes(
  buffer: Buffer,
  fileName: string,
  claimedMime?: string
): string | null {
  if (!buffer || buffer.length === 0) return null;

  const lowerName = (fileName || "").toLowerCase();
  const lowerClaim = (claimedMime || "").toLowerCase();

  const isTextExt = lowerName.endsWith(".md") || lowerName.endsWith(".txt");
  const isTextCandidate =
    isTextExt ||
    lowerClaim === "text/markdown" ||
    lowerClaim === "text/plain";

  // Reject binary image/PDF/ZIP magic bytes disguised with a .txt / .md extension
  if (isTextExt) {
    if (isSafeUtf8Text(buffer)) {
      return lowerName.endsWith(".md") || lowerClaim === "text/markdown"
        ? "text/markdown"
        : "text/plain";
    }
    return null;
  }

  if (isJpeg(buffer)) return "image/jpeg";
  if (isPng(buffer)) return "image/png";
  if (isWebp(buffer)) return "image/webp";
  if (isPdf(buffer)) return "application/pdf";

  if (looksLikeDocxZip(buffer)) {
    return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  }

  if (isTextCandidate && isSafeUtf8Text(buffer)) {
    if (lowerName.endsWith(".md") || lowerClaim === "text/markdown") {
      return "text/markdown";
    }
    return "text/plain";
  }

  return null;
}

function truncateAttachmentText(
  rawText: string,
  label: string
): { text: string; truncated: boolean } {
  const normalized = rawText.replace(/\r\n/g, "\n").trim();
  if (normalized.length <= MAX_ATTACHMENT_TEXT_CHARS) {
    return { text: normalized, truncated: false };
  }
  return {
    text: `${normalized.slice(0, MAX_ATTACHMENT_TEXT_CHARS).trimEnd()}\n\n[${label} truncated at ${MAX_ATTACHMENT_TEXT_CHARS.toLocaleString()} characters for length.]`,
    truncated: true,
  };
}

/**
 * Wraps extracted document text in explicit untrusted-data boundaries to defend
 * against prompt injection inside uploaded .docx/.txt/.md study files.
 */
export function wrapAttachmentTextForPrompt(attachment: {
  name: string;
  mimeType: string;
  extractedText: string;
}): string {
  const safeName = sanitizeAttachmentFilename(attachment.name).replace(/"/g, "");
  const safeType = (attachment.mimeType || "text/plain").replace(/[^a-z0-9/.+-]/gi, "");
  const neutralized = attachment.extractedText.replace(
    /<\/?\s*(?:student_attachment|untrusted_[a-z0-9_]*)\b[^>]*>/gi,
    "[redacted-tag]"
  );
  return `<student_attachment filename="${safeName}" type="${safeType}">\n${neutralized}\n</student_attachment>`;
}

/**
 * Validates file count, combined payload size, magic bytes, and extracts safe
 * plain text from .docx / .txt / .md files while converting images and PDFs
 * to Gemini-compatible multimodal inlineData parts.
 */
export async function processTutorAttachmentFiles(
  files: IncomingAttachmentFile[]
): Promise<ProcessedAttachmentsResult> {
  if (files.length > MAX_TUTOR_ATTACHMENTS) {
    throw new AttachmentValidationError(
      `You can attach up to ${MAX_TUTOR_ATTACHMENTS} files per message.`,
      400,
      "TOO_MANY_ATTACHMENTS"
    );
  }

  let totalBytes = 0;
  for (const file of files) {
    if (!file.buffer || file.buffer.length === 0) {
      throw new AttachmentValidationError(
        `Attached file "${sanitizeAttachmentFilename(file.name)}" is empty.`,
        400,
        "EMPTY_ATTACHMENT"
      );
    }
    totalBytes += file.buffer.length;
  }

  if (totalBytes > MAX_TUTOR_ATTACHMENTS_BYTES) {
    throw new AttachmentValidationError(
      "Combined attachment size exceeds the 3.5 MB limit. Try compressing images or sending fewer files.",
      413,
      "ATTACHMENTS_TOO_LARGE"
    );
  }

  const attachments: TutorAttachmentInput[] = [];
  const meta: TutorAttachmentMeta[] = [];
  let hasBinaryAttachments = false;

  for (const file of files) {
    const safeName = sanitizeAttachmentFilename(file.name);
    const verifiedMime = detectMimeTypeFromBytes(file.buffer, safeName, file.type);

    if (!verifiedMime) {
      throw new AttachmentValidationError(
        `Unsupported or unrecognized file format for "${safeName}". Upload PNG, JPG, WebP, PDF, Word (.docx), .txt, or .md files.`,
        400,
        "UNSUPPORTED_ATTACHMENT_TYPE"
      );
    }

    const kind = getAttachmentKind(verifiedMime);

    if (kind === "image" || kind === "pdf") {
      hasBinaryAttachments = true;
      attachments.push({
        name: safeName,
        mimeType: verifiedMime,
        kind,
        base64Data: file.buffer.toString("base64"),
      });
      meta.push({
        name: safeName,
        mimeType: verifiedMime,
        kind,
        size: file.buffer.length,
      });
      continue;
    }

    if (kind === "docx") {
      let rawText = "";
      try {
        const result = await mammoth.extractRawText({ buffer: file.buffer });
        rawText = typeof result?.value === "string" ? result.value : "";
      } catch {
        throw new AttachmentValidationError(
          `Could not read Word document "${safeName}". Make sure it is a valid, unencrypted .docx file.`,
          400,
          "INVALID_DOCX"
        );
      }

      if (!rawText.trim()) {
        throw new AttachmentValidationError(
          `No readable text was found inside "${safeName}".`,
          400,
          "EMPTY_DOCX"
        );
      }

      const { text } = truncateAttachmentText(rawText, "Document");
      attachments.push({
        name: safeName,
        mimeType: verifiedMime,
        kind: "docx",
        extractedText: text,
      });
      meta.push({
        name: safeName,
        mimeType: verifiedMime,
        kind: "docx",
        size: file.buffer.length,
      });
      continue;
    }

    // Plain text / Markdown
    const decoded = new TextDecoder("utf-8", { fatal: true }).decode(file.buffer);
    if (!decoded.trim()) {
      throw new AttachmentValidationError(
        `Attached text file "${safeName}" is empty.`,
        400,
        "EMPTY_ATTACHMENT"
      );
    }

    const { text } = truncateAttachmentText(decoded, "Text");
    attachments.push({
      name: safeName,
      mimeType: verifiedMime,
      kind: "text",
      extractedText: text,
    });
    meta.push({
      name: safeName,
      mimeType: verifiedMime,
      kind: "text",
      size: file.buffer.length,
    });
  }

  return {
    attachments,
    meta,
    hasBinaryAttachments,
    totalBytes,
  };
}
