import type { PutObjectCommand } from "@aws-sdk/client-s3";
import { describe, expect, it, vi } from "vitest";
import { LocalDiskStorage } from "./local-disk.storage.js";
import {
  S3CompatibleStorage,
  type S3ClientLike,
} from "./s3-compatible.storage.js";
import { createStorageAdapter } from "./storage.factory.js";
import {
  UnsupportedMimeTypeError,
  type SupportedImageMimeType,
} from "./storage.interface.js";

describe("S3CompatibleStorage", () => {
  it("uploads image via PutObjectCommand and returns key and public URL", async () => {
    const sent: PutObjectCommand[] = [];
    const client: S3ClientLike = {
      send: vi.fn(async (command: PutObjectCommand) => {
        sent.push(command);
        return {};
      }),
    };

    const storage = new S3CompatibleStorage({
      client,
      bucket: "reelkix-images",
      publicBaseUrl: "https://cdn.reelkix.example/",
    });
    const bytes = Buffer.from([0x52, 0x49, 0x46, 0x46]);

    const result = await storage.uploadImage({
      buffer: bytes,
      mimeType: "image/webp",
      prefix: "products",
    });

    expect(result.key).toMatch(/^products\/[0-9a-f-]+\.webp$/);
    expect(result.url).toBe(`https://cdn.reelkix.example/${result.key}`);
    expect(sent).toHaveLength(1);
    expect(sent[0]?.input).toEqual({
      Bucket: "reelkix-images",
      Key: result.key,
      Body: bytes,
      ContentType: "image/webp",
    });
  });

  it("throws UnsupportedMimeTypeError without calling S3 client", async () => {
    const send = vi.fn();
    const storage = new S3CompatibleStorage({
      client: { send },
      bucket: "reelkix-images",
      publicBaseUrl: "https://cdn.reelkix.example",
    });

    await expect(
      storage.uploadImage({
        buffer: Buffer.from("not-an-image"),
        mimeType: "application/pdf" as unknown as SupportedImageMimeType,
        prefix: "products",
      }),
    ).rejects.toThrow(UnsupportedMimeTypeError);
    expect(send).not.toHaveBeenCalled();
  });
});

describe("createStorageAdapter", () => {
  it("returns LocalDiskStorage when STORAGE_DRIVER is local", () => {
    const adapter = createStorageAdapter({
      STORAGE_DRIVER: "local",
      STORAGE_PUBLIC_BASE_URL: "http://localhost:3000/uploads",
    });
    expect(adapter).toBeInstanceOf(LocalDiskStorage);
  });

  it("returns S3CompatibleStorage when STORAGE_DRIVER is r2 with credentials", () => {
    const adapter = createStorageAdapter({
      STORAGE_DRIVER: "r2",
      STORAGE_PUBLIC_BASE_URL: "https://cdn.reelkix.example",
      R2_ENDPOINT: "https://account.r2.cloudflarestorage.com",
      R2_ACCESS_KEY_ID: "test-key",
      R2_SECRET_ACCESS_KEY: "test-secret",
      R2_BUCKET: "reelkix-images",
    });
    expect(adapter).toBeInstanceOf(S3CompatibleStorage);
  });

  it("throws when STORAGE_DRIVER is r2 and credentials are missing", () => {
    expect(() =>
      createStorageAdapter({
        STORAGE_DRIVER: "r2",
        STORAGE_PUBLIC_BASE_URL: "https://cdn.reelkix.example",
      }),
    ).toThrow(/R2 storage driver requires/);
  });
});
