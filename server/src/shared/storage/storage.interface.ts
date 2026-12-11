export type SupportedImageMimeType = "image/jpeg" | "image/png" | "image/webp";

const MIME_TO_EXTENSION: Record<SupportedImageMimeType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export class UnsupportedMimeTypeError extends Error {
  constructor(mimeType: string) {
    super(`Unsupported image MIME type: ${mimeType}`);
    this.name = "UnsupportedMimeTypeError";
  }
}

export function extensionForMimeType(mimeType: string): string {
  if (mimeType in MIME_TO_EXTENSION) {
    return MIME_TO_EXTENSION[mimeType as SupportedImageMimeType];
  }
  throw new UnsupportedMimeTypeError(mimeType);
}

export function sanitizePrefix(prefix: string): string {
  const segments = prefix
    .split(/[/\\]+/)
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 0);

  for (const segment of segments) {
    if (segment === "." || segment === "..") {
      throw new Error(`Invalid storage key prefix: ${prefix}`);
    }
  }

  return segments.join("/");
}

export interface UploadImageInput {
  buffer: Buffer;
  mimeType: SupportedImageMimeType;
  prefix: string;
}

export interface UploadImageResult {
  key: string;
  url: string;
}

export interface StorageAdapter {
  uploadImage(input: UploadImageInput): Promise<UploadImageResult>;
}
