import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  extensionForMimeType,
  sanitizePrefix,
  type StorageAdapter,
  type UploadImageInput,
  type UploadImageResult,
} from "./storage.interface.js";

export interface LocalDiskStorageOptions {
  rootDir: string;
  publicBaseUrl: string;
}

export class LocalDiskStorage implements StorageAdapter {
  private readonly rootDir: string;
  private readonly publicBaseUrl: string;

  constructor(options: LocalDiskStorageOptions) {
    this.rootDir = path.resolve(options.rootDir);
    this.publicBaseUrl = options.publicBaseUrl.replace(/\/+$/, "");
  }

  async uploadImage(input: UploadImageInput): Promise<UploadImageResult> {
    const ext = extensionForMimeType(input.mimeType);
    const prefix = sanitizePrefix(input.prefix);
    const filename = `${randomUUID()}.${ext}`;
    const key = prefix ? `${prefix}/${filename}` : filename;

    const targetPath = path.join(this.rootDir, ...key.split("/"));
    await mkdir(path.dirname(targetPath), { recursive: true });
    await writeFile(targetPath, input.buffer);

    return {
      key,
      url: `${this.publicBaseUrl}/${key}`,
    };
  }
}
