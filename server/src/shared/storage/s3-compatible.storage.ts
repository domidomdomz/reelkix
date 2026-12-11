import { randomUUID } from "node:crypto";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import {
  extensionForMimeType,
  sanitizePrefix,
  type StorageAdapter,
  type UploadImageInput,
  type UploadImageResult,
} from "./storage.interface.js";

export interface S3ClientLike {
  send(command: PutObjectCommand): Promise<unknown>;
}

export interface S3CompatibleStorageOptions {
  client: S3ClientLike;
  bucket: string;
  publicBaseUrl: string;
}

export class S3CompatibleStorage implements StorageAdapter {
  private readonly client: S3ClientLike;
  private readonly bucket: string;
  private readonly publicBaseUrl: string;

  constructor(options: S3CompatibleStorageOptions) {
    this.client = options.client;
    this.bucket = options.bucket;
    this.publicBaseUrl = options.publicBaseUrl.replace(/\/+$/, "");
  }

  async uploadImage(input: UploadImageInput): Promise<UploadImageResult> {
    const ext = extensionForMimeType(input.mimeType);
    const prefix = sanitizePrefix(input.prefix);
    const filename = `${randomUUID()}.${ext}`;
    const key = prefix ? `${prefix}/${filename}` : filename;

    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: input.buffer,
        ContentType: input.mimeType,
      }),
    );

    return {
      key,
      url: `${this.publicBaseUrl}/${key}`,
    };
  }
}
