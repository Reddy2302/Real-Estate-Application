import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { env } from "../config/env.js";

export class UploadValidationError extends Error {}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

type DetectedImage = {
  ext: "png" | "jpg" | "webp";
  mime: "image/png" | "image/jpeg" | "image/webp";
};

export function detectImageSignature(buffer: Buffer): DetectedImage | null {
  if (buffer.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: "png", mime: "image/png" };
  }
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: "jpg", mime: "image/jpeg" };
  }
  // WEBP: RIFF....WEBP
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return { ext: "webp", mime: "image/webp" };
  }
  return null;
}

export async function saveValidatedImage(dataUrlOrBase64: string): Promise<{
  fileName: string;
  url: string;
  relativeUrl: string;
  mimeType: string;
  sizeBytes: number;
}> {
  const trimmed = dataUrlOrBase64.trim();
  const base64Payload = trimmed.startsWith("data:")
    ? trimmed.slice(trimmed.indexOf(",") + 1)
    : trimmed;

  if (!base64Payload) throw new UploadValidationError("Image payload is empty.");

  let buffer: Buffer;
  try {
    buffer = Buffer.from(base64Payload, "base64");
  } catch {
    throw new UploadValidationError("Invalid base64 image encoding.");
  }

  if (buffer.length === 0) throw new UploadValidationError("Image payload is empty.");
  if (buffer.length > MAX_IMAGE_BYTES) {
    throw new UploadValidationError("Image exceeds the 5 MB maximum upload size.");
  }

  const detected = detectImageSignature(buffer);
  if (!detected) {
    throw new UploadValidationError("Unsupported image format. Upload a valid PNG, JPEG, or WebP image.");
  }

  await fs.mkdir(env.uploadsDir, { recursive: true });
  const fileName = `${Date.now()}-${crypto.randomBytes(12).toString("hex")}.${detected.ext}`;
  const fullPath = path.join(env.uploadsDir, fileName);
  await fs.writeFile(fullPath, buffer);

  const relativeUrl = `/uploads/${fileName}`;
  return {
    fileName,
    url: `${env.publicApiUrl}${relativeUrl}`,
    relativeUrl,
    mimeType: detected.mime,
    sizeBytes: buffer.length,
  };
}
