export interface Dimensions {
  width: number;
  height: number;
}

const DEFAULT_MAX_SIDE = 1280;
const DEFAULT_JPEG_QUALITY = 0.8;

/**
 * Scales (width, height) proportionally so the longest side is at most `maxSide`.
 * Images already within `maxSide` are returned unchanged (never upscaled).
 */
export function fitWithin(width: number, height: number, maxSide: number): Dimensions {
  if (width <= 0 || height <= 0 || maxSide <= 0) {
    throw new RangeError("width, height, and maxSide must be positive numbers");
  }

  const longest = Math.max(width, height);
  if (longest <= maxSide) {
    return { width: Math.round(width), height: Math.round(height) };
  }

  const scale = maxSide / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/**
 * Resizes an image file/blob so its longest side is at most `maxSide` pixels
 * and re-encodes it as a JPEG Blob (default quality 0.8).
 */
export async function compressImage(
  file: File | Blob,
  maxSide = DEFAULT_MAX_SIDE,
  quality = DEFAULT_JPEG_QUALITY,
): Promise<Blob> {
  const bitmap = await createImageBitmap(file);

  try {
    const { width, height } = fitWithin(bitmap.width, bitmap.height, maxSide);

    if (typeof OffscreenCanvas !== "undefined") {
      const canvas = new OffscreenCanvas(width, height);
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("Could not acquire 2D context for image compression");
      }
      ctx.drawImage(bitmap, 0, 0, width, height);
      return await canvas.convertToBlob({ type: "image/jpeg", quality });
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Could not acquire 2D context for image compression");
    }
    ctx.drawImage(bitmap, 0, 0, width, height);

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(blob);
          } else {
            reject(new Error("Failed to encode compressed image"));
          }
        },
        "image/jpeg",
        quality,
      );
    });
  } finally {
    bitmap.close();
  }
}
