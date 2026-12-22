"use client";

const MAX_IMAGE_DIMENSION = 1600;
const COMPRESSION_QUALITY = 0.82;

/**
 * Compresses image files client-side via HTML <canvas> (longest edge capped at 1600px,
 * JPEG/WebP encoded at 0.82 quality) so phone camera photos upload quickly and stay
 * safely inside the 3.5 MB combined payload cap. Non-images are returned untouched.
 */
export async function compressImageForUpload(file: File): Promise<File> {
  if (
    typeof window === "undefined" ||
    typeof document === "undefined" ||
    !file.type.startsWith("image/") ||
    !(file.type === "image/jpeg" || file.type === "image/png" || file.type === "image/webp")
  ) {
    return file;
  }

  let objectUrl = "";
  try {
    objectUrl = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Image decode failed"));
      el.src = objectUrl;
    });

    const origW = img.naturalWidth || img.width;
    const origH = img.naturalHeight || img.height;
    if (!origW || !origH) return file;

    const longest = Math.max(origW, origH);
    const scale = longest > MAX_IMAGE_DIMENSION ? MAX_IMAGE_DIMENSION / longest : 1;
    const targetW = Math.max(1, Math.round(origW * scale));
    const targetH = Math.max(1, Math.round(origH * scale));

    // Skip canvas re-encode if already small dimensions and compact size (< 350 KB)
    if (scale === 1 && file.size < 350 * 1024) {
      return file;
    }

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;

    const targetMime = file.type === "image/webp" ? "image/webp" : "image/jpeg";
    if (targetMime === "image/jpeg") {
      // Fill white background so transparent PNGs converted to JPEG stay legible
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, targetW, targetH);
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, targetMime, COMPRESSION_QUALITY)
    );
    if (!blob || blob.size === 0) return file;

    // Keep original if compression did not shrink and dimensions were already within limits
    if (scale === 1 && blob.size >= file.size) {
      return file;
    }

    const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
    const ext = targetMime === "image/webp" ? ".webp" : ".jpg";
    return new File([blob], `${baseName}${ext}`, {
      type: targetMime,
      lastModified: Date.now(),
    });
  } catch {
    return file;
  } finally {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
  }
}
