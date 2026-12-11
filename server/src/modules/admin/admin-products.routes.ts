import multipart from "@fastify/multipart";
import {
  adminProductListQuerySchema,
  createProductSchema,
  updateProductSchema,
} from "@reelkix/shared";
import type { FastifyInstance } from "fastify";
import { fileTypeFromBuffer } from "file-type";
import { z } from "zod";
import { requireRole } from "../../shared/middleware/require-role.js";
import type { SupportedImageMimeType } from "../../shared/storage/storage.interface.js";
import type { AdminProductsService } from "./admin-products.service.js";

export const MAX_PRODUCT_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

const productIdParamsSchema = z.object({
  id: z.string().uuid(),
});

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

export function registerAdminProductRoutes(
  app: FastifyInstance,
  service: AdminProductsService,
): void {
  const requireAdmin = requireRole("admin", "super_admin");

  app.get(
    "/api/admin/products",
    { preHandler: requireAdmin },
    async (request) => {
      const query = adminProductListQuerySchema.parse(request.query);
      return service.listProducts(query);
    },
  );

  app.get(
    "/api/admin/products/:id",
    { preHandler: requireAdmin },
    async (request, reply) => {
      const { id } = productIdParamsSchema.parse(request.params);
      const product = await service.getProduct(id);
      if (!product) {
        return reply.status(404).send({ error: "NOT_FOUND", message: "Product not found" });
      }
      return product;
    },
  );

  app.post(
    "/api/admin/products",
    { preHandler: requireAdmin },
    async (request, reply) => {
      const input = createProductSchema.parse(request.body);
      const created = await service.createProduct(input);
      return reply.status(201).send(created);
    },
  );

  app.patch(
    "/api/admin/products/:id",
    { preHandler: requireAdmin },
    async (request, reply) => {
      const { id } = productIdParamsSchema.parse(request.params);
      const input = updateProductSchema.parse(request.body);
      const updated = await service.updateProduct(id, input);
      if (!updated) {
        return reply.status(404).send({ error: "NOT_FOUND", message: "Product not found" });
      }
      return updated;
    },
  );

  app.delete(
    "/api/admin/products/:id",
    { preHandler: requireAdmin },
    async (request, reply) => {
      const { id } = productIdParamsSchema.parse(request.params);
      const archived = await service.archiveProduct(id);
      if (!archived) {
        return reply.status(404).send({ error: "NOT_FOUND", message: "Product not found" });
      }
      return archived;
    },
  );

  void app.register(async (uploadApp) => {
    await uploadApp.register(multipart, {
      limits: {
        fileSize: MAX_PRODUCT_IMAGE_SIZE_BYTES,
        files: 1,
      },
    });

    uploadApp.post(
      "/api/admin/products/:id/images",
      { preHandler: requireAdmin },
      async (request, reply) => {
        const { id } = productIdParamsSchema.parse(request.params);

        if (!request.isMultipart()) {
          return reply.status(400).send({
            error: "VALIDATION_ERROR",
            message: "Expected multipart/form-data request",
          });
        }

        const file = await request.file();
        if (!file || file.fieldname !== "image") {
          return reply.status(400).send({
            error: "VALIDATION_ERROR",
            message: 'Missing "image" file field',
          });
        }

        const buffer = await file.toBuffer();
        if (buffer.length === 0) {
          return reply.status(400).send({
            error: "VALIDATION_ERROR",
            message: "Uploaded image is empty",
          });
        }

        const detected = await fileTypeFromBuffer(buffer);
        if (!detected || !isSupportedImageMimeType(detected.mime)) {
          return reply.status(400).send({
            error: "VALIDATION_ERROR",
            message: "Uploaded file must be a valid JPEG, PNG, or WebP image",
          });
        }

        const result = await service.uploadProductImage(id, {
          buffer,
          mimeType: detected.mime,
        });
        if (!result) {
          return reply.status(404).send({ error: "NOT_FOUND", message: "Product not found" });
        }

        return reply.status(201).send(result);
      },
    );
  });
}
