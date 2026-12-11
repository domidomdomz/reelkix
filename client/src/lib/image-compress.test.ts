import { describe, expect, it, vi } from "vitest";
import { compressImage, fitWithin } from "./image-compress";

describe("fitWithin", () => {
  it("scales down landscape dimensions proportionally to fit maxSide", () => {
    expect(fitWithin(4000, 3000, 1280)).toEqual({ width: 1280, height: 960 });
  });

  it("scales down portrait dimensions proportionally to fit maxSide", () => {
    expect(fitWithin(3000, 4000, 1280)).toEqual({ width: 960, height: 1280 });
  });

  it("scales down square dimensions to maxSide", () => {
    expect(fitWithin(2000, 2000, 1280)).toEqual({ width: 1280, height: 1280 });
  });

  it("does not upscale images already smaller than maxSide", () => {
    expect(fitWithin(800, 600, 1280)).toEqual({ width: 800, height: 600 });
  });

  it("keeps dimensions unchanged when longest side equals maxSide", () => {
    expect(fitWithin(1280, 720, 1280)).toEqual({ width: 1280, height: 720 });
  });

  it("throws on non-positive dimensions or maxSide", () => {
    expect(() => fitWithin(0, 100, 1280)).toThrow(RangeError);
    expect(() => fitWithin(100, -1, 1280)).toThrow(RangeError);
    expect(() => fitWithin(100, 100, 0)).toThrow(RangeError);
  });
});

describe("compressImage", () => {
  it("resizes and encodes as JPEG using OffscreenCanvas when available", async () => {
    const close = vi.fn();
    const drawImage = vi.fn();
    const expectedBlob = new Blob(["compressed"], { type: "image/jpeg" });
    const convertToBlob = vi.fn().mockResolvedValue(expectedBlob);

    const mockBitmap = { width: 4000, height: 3000, close } as unknown as ImageBitmap;
    vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue(mockBitmap));

    const offscreenInstances: Array<{ width: number; height: number }> = [];
    class MockOffscreenCanvas {
      width: number;
      height: number;
      constructor(width: number, height: number) {
        this.width = width;
        this.height = height;
        offscreenInstances.push({ width, height });
      }
      getContext() {
        return { drawImage };
      }
      convertToBlob = convertToBlob;
    }
    vi.stubGlobal("OffscreenCanvas", MockOffscreenCanvas);

    try {
      const input = new Blob(["raw"], { type: "image/png" });
      const result = await compressImage(input, 1280);

      expect(result).toBe(expectedBlob);
      expect(offscreenInstances).toEqual([{ width: 1280, height: 960 }]);
      expect(drawImage).toHaveBeenCalledWith(mockBitmap, 0, 0, 1280, 960);
      expect(convertToBlob).toHaveBeenCalledWith({ type: "image/jpeg", quality: 0.8 });
      expect(close).toHaveBeenCalledOnce();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
