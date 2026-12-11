import path from "node:path";
import { S3Client } from "@aws-sdk/client-s3";
import { LocalDiskStorage } from "./local-disk.storage.js";
import { S3CompatibleStorage } from "./s3-compatible.storage.js";
import type { StorageAdapter } from "./storage.interface.js";

export interface StorageConfig {
  STORAGE_DRIVER: "local" | "r2";
  STORAGE_PUBLIC_BASE_URL: string;
  R2_ENDPOINT?: string;
  R2_ACCESS_KEY_ID?: string;
  R2_SECRET_ACCESS_KEY?: string;
  R2_BUCKET?: string;
}

export const DEFAULT_LOCAL_UPLOADS_DIR = path.resolve(
  import.meta.dirname,
  "../../../uploads",
);

export function createStorageAdapter(
  cfg: StorageConfig,
  options?: { localUploadsDir?: string },
): StorageAdapter {
  if (cfg.STORAGE_DRIVER === "local") {
    return new LocalDiskStorage({
      rootDir: options?.localUploadsDir ?? DEFAULT_LOCAL_UPLOADS_DIR,
      publicBaseUrl: cfg.STORAGE_PUBLIC_BASE_URL,
    });
  }

  if (
    !cfg.R2_ENDPOINT ||
    !cfg.R2_ACCESS_KEY_ID ||
    !cfg.R2_SECRET_ACCESS_KEY ||
    !cfg.R2_BUCKET
  ) {
    throw new Error(
      "R2 storage driver requires R2_ENDPOINT, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET",
    );
  }

  const client = new S3Client({
    region: "auto",
    endpoint: cfg.R2_ENDPOINT,
    credentials: {
      accessKeyId: cfg.R2_ACCESS_KEY_ID,
      secretAccessKey: cfg.R2_SECRET_ACCESS_KEY,
    },
  });

  return new S3CompatibleStorage({
    client,
    bucket: cfg.R2_BUCKET,
    publicBaseUrl: cfg.STORAGE_PUBLIC_BASE_URL,
  });
}
