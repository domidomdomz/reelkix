import multipart from "@fastify/multipart";
import rateLimit from "@fastify/rate-limit";
import type { FastifyInstance } from "fastify";
import { fileTypeFromBuffer } from "file-type";
import type { SupportedImageMimeType } from "../../shared/storage/storage.interface.js";
import type { VisionService } from "./vision.service.js";

export const MAX_SCAN_FILE_SIZE_BYTES = 5 * 1024 * 1024;
export const SCAN_RATE_LIMIT_MAX = 10;
export const SCAN_RATE_LIMIT_WINDOW = "1 hour";

const SUPPORTED_IMAGE_MIME_TYPES = new Set<string>([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

function isSupportedImageMimeType(
  mimeType: string,
): mimeType is SupportedImageMimeType {
  return SUPPORTED_IMAGE_MIME_TYPES.has(mimeType);
}

export function registerVisionRoutes(
  app: FastifyInstance,
  service: VisionService,
): void {
  void app.register(async (visionApp) => {
    await visionApp.register(multipart, {
      limits: {
        fileSize: MAX_SCAN_FILE_SIZE_BYTES,
        files: 1,
      },
    });

    await visionApp.register(rateLimit, {
      global: false,
      onExceeded: (request, key) => {
        request.log.warn(
          { ip: request.ip, key, route: "/api/vision/scan" },
          "Vision scan rate limit exceeded",
        );
      },
    });

    visionApp.post(
      "/api/vision/scan",
      {
        config: {
          rateLimit: {
            max: SCAN_RATE_LIMIT_MAX,
            timeWindow: SCAN_RATE_LIMIT_WINDOW,
            keyGenerator: (request) => request.ip,
          },
        },
      },
      async (request, reply) => {
        if (!request.isMultipart()) {
          return reply.status(400).send({
            error: "VALIDATION_ERROR",
            message: "Expected multipart/form-data request",
            hint: 'Send a multipart/form-data request with an "image" file field (JPEG, PNG, or WebP, max 5 MB).',
          });
        }

        const file = await request.file();
        if (!file || file.fieldname !== "image") {
          return reply.status(400).send({
            error: "VALIDATION_ERROR",
            message: 'Missing "image" file field',
            hint: 'Attach the photo under the multipart form field named "image".',
          });
        }

        const buffer = await file.toBuffer();
        if (buffer.length === 0) {
          return reply.status(400).send({
            error: "VALIDATION_ERROR",
            message: "Uploaded image is empty",
            hint: "Upload a non-empty JPEG, PNG, or WebP image file (max 5 MB).",
          });
        }

        const detected = await fileTypeFromBuffer(buffer);
        if (!detected || !isSupportedImageMimeType(detected.mime)) {
          return reply.status(400).send({
            error: "VALIDATION_ERROR",
            message: "Uploaded file must be a valid JPEG, PNG, or WebP image",
            hint: "Convert or re-export the photo as JPEG, PNG, or WebP before uploading.",
          });
        }

        return service.scanImage({
          buffer,
          mimeType: detected.mime,
        });
      },
    );
  });
}
