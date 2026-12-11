import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../../app.js";
import { LocalDiskStorage } from "./local-disk.storage.js";
import {
  UnsupportedMimeTypeError,
  type SupportedImageMimeType,
} from "./storage.interface.js";

describe("LocalDiskStorage", () => {
  let tempRoot: string;
  let uploadsDir: string;

  beforeAll(async () => {
    tempRoot = await mkdtemp(path.join(os.tmpdir(), "reelkix-storage-"));
    uploadsDir = path.join(tempRoot, "uploads");
  });

  afterAll(async () => {
    await rm(tempRoot, { recursive: true, force: true });
  });

  it("writes image to disk and returns key and public URL", async () => {
    const storage = new LocalDiskStorage({
      rootDir: uploadsDir,
      publicBaseUrl: "http://localhost:3000/uploads/",
    });
    const bytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);

    const result = await storage.uploadImage({
      buffer: bytes,
      mimeType: "image/jpeg",
      prefix: "scans",
    });

    expect(result.key).toMatch(/^scans\/[0-9a-f-]+\.jpg$/);
    expect(result.url).toBe(`http://localhost:3000/uploads/${result.key}`);

    const saved = await readFile(path.join(uploadsDir, ...result.key.split("/")));
    expect(saved.equals(bytes)).toBe(true);
  });

  it("throws UnsupportedMimeTypeError for unsupported MIME types", async () => {
    const storage = new LocalDiskStorage({
      rootDir: uploadsDir,
      publicBaseUrl: "http://localhost:3000/uploads",
    });

    await expect(
      storage.uploadImage({
        buffer: Buffer.from("hello"),
        mimeType: "text/plain" as unknown as SupportedImageMimeType,
        prefix: "scans",
      }),
    ).rejects.toThrow(UnsupportedMimeTypeError);
  });

  it("rejects path traversal in prefix", async () => {
    const storage = new LocalDiskStorage({
      rootDir: uploadsDir,
      publicBaseUrl: "http://localhost:3000/uploads",
    });

    await expect(
      storage.uploadImage({
        buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47]),
        mimeType: "image/png",
        prefix: "../outside",
      }),
    ).rejects.toThrow(/Invalid storage key prefix/);
  });

  it("serves uploaded files at GET /uploads/<key> and blocks path traversal", async () => {
    const storage = new LocalDiskStorage({
      rootDir: uploadsDir,
      publicBaseUrl: "http://localhost:3000/uploads",
    });
    const imageBytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x01, 0x02]);
    const { key } = await storage.uploadImage({
      buffer: imageBytes,
      mimeType: "image/jpeg",
      prefix: "scans",
    });

    // Place a secret file outside uploadsDir to verify traversal is blocked
    await writeFile(path.join(tempRoot, "secret.txt"), "top-secret");

    const app = buildApp({
      corsOrigin: "http://localhost:5173",
      localUploadsDir: uploadsDir,
    });

    try {
      const okRes = await app.inject({
        method: "GET",
        url: `/uploads/${key}`,
      });
      expect(okRes.statusCode).toBe(200);
      expect(okRes.headers["content-type"]).toContain("image/jpeg");
      expect(okRes.rawPayload.equals(imageBytes)).toBe(true);

      const traversalRes = await app.inject({
        method: "GET",
        url: "/uploads/../secret.txt",
      });
      expect(traversalRes.statusCode).toBe(404);

      const encodedTraversalRes = await app.inject({
        method: "GET",
        url: "/uploads/%2e%2e/secret.txt",
      });
      expect(encodedTraversalRes.statusCode).toBe(404);
    } finally {
      await app.close();
    }
  });
});
