import {
  DEFAULT_CURRENCY,
  adminQuotationListQuerySchema,
  buildProductPrefillFromQuotation,
  createProductFromQuotationSchema,
  createProductSchema,
  manualQuoteUpdateSchema,
} from "@reelkix/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireRole } from "../../shared/middleware/require-role.js";
import type { QuotationsService } from "../quotations/quotations.service.js";
import type { AdminProductsService } from "./admin-products.service.js";

const quotationIdParamsSchema = z.object({
  id: z.string().uuid(),
});

const actorUserSchema = z.object({
  sub: z.string().uuid(),
});

export function registerAdminQuotationRoutes(
  app: FastifyInstance,
  quotationsService: QuotationsService,
  adminProductsService?: AdminProductsService,
): void {
  const requireAdmin = requireRole("admin", "super_admin");

  app.get(
    "/api/admin/quotations",
    { preHandler: requireAdmin },
    async (request) => {
      const filters = adminQuotationListQuerySchema.parse(request.query);
      return quotationsService.listForAdmin(filters);
    },
  );

  app.patch(
    "/api/admin/quotations/:id",
    { preHandler: requireAdmin },
    async (request, reply) => {
      const { id } = quotationIdParamsSchema.parse(request.params);
      const input = manualQuoteUpdateSchema.parse(request.body);
      const { sub: actorUserId } = actorUserSchema.parse(request.user);

      const updated = await quotationsService.updateManualQuote(
        id,
        input,
        actorUserId,
      );
      if (!updated) {
        return reply
          .status(404)
          .send({ error: "NOT_FOUND", message: "Quotation not found" });
      }
      return updated;
    },
  );

  if (adminProductsService) {
    app.post(
      "/api/admin/quotations/:id/product",
      { preHandler: requireAdmin },
      async (request, reply) => {
        const { id } = quotationIdParamsSchema.parse(request.params);
        const input = createProductFromQuotationSchema.parse(request.body ?? {});
        const { sub: actorUserId } = actorUserSchema.parse(request.user);

        const quotation = await quotationsService.getForAdminById(id);
        if (!quotation) {
          return reply
            .status(404)
            .send({ error: "NOT_FOUND", message: "Quotation not found" });
        }

        const prefill = buildProductPrefillFromQuotation(quotation);
        const resolvedName = input.name ?? prefill.name;
        const resolvedBrand = input.brand ?? prefill.brand;
        const resolvedPriceCents =
          input.priceCents !== undefined ? input.priceCents : prefill.priceCents;

        const missingFields: string[] = [];
        if (!resolvedName) missingFields.push("name");
        if (!resolvedBrand) missingFields.push("brand");
        if (resolvedPriceCents === null) missingFields.push("priceCents");

        if (missingFields.length > 0) {
          return reply.status(400).send({
            error: "VALIDATION_ERROR",
            message: `Missing required product fields (not available from quotation AI/snapshot): ${missingFields.join(", ")}`,
          });
        }

        const productInput = createProductSchema.parse({
          slug: input.slug,
          sku: input.sku ?? null,
          name: resolvedName,
          brand: resolvedBrand,
          category: input.category ?? prefill.category,
          subcategory:
            input.subcategory !== undefined ? input.subcategory : prefill.subcategory,
          conditionType: input.conditionType ?? prefill.conditionType,
          factoryName:
            input.factoryName !== undefined ? input.factoryName : prefill.factoryName,
          colorway:
            input.colorway !== undefined ? input.colorway : prefill.colorway,
          sizeRange: input.sizeRange ?? null,
          priceCents: resolvedPriceCents,
          currency: input.currency ?? DEFAULT_CURRENCY,
          aliases: input.aliases ?? prefill.aliases,
          imageUrls:
            input.reuseCustomerImage && prefill.customerImageUrl
              ? [prefill.customerImageUrl]
              : [],
          isAvailable: input.isAvailable ?? true,
        });

        const product = await adminProductsService.createProduct(productInput);
        const updatedQuotation = input.linkQuotation
          ? ((await quotationsService.linkMatchedProduct(
              quotation.id,
              product,
              actorUserId,
            )) ?? quotation)
          : quotation;

        return reply.status(201).send({
          product,
          quotation: updatedQuotation,
        });
      },
    );
  }
}
