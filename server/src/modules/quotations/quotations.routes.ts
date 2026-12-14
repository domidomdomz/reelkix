import {
  createQuotationFromProductSchema,
  requestQuotationBodySchema,
} from "@reelkix/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { QuotationsService } from "./quotations.service.js";

const codeParamsSchema = z.object({
  code: z.string().min(1),
});

export function registerQuotationRoutes(
  app: FastifyInstance,
  service: QuotationsService,
): void {
  app.post("/api/quotations", async (request, reply) => {
    const { productId, preferredSize } = createQuotationFromProductSchema.parse(request.body);
    const quotation = await service.createFromProduct(productId, preferredSize ?? null);
    if (!quotation) {
      return reply.status(404).send({
        error: "NOT_FOUND",
        message: "Product not found",
        hint: "Verify the productId UUID via GET /api/products before creating a quotation.",
      });
    }
    return reply.status(201).send(quotation);
  });

  app.get("/api/quotations/:code", async (request, reply) => {
    const { code } = codeParamsSchema.parse(request.params);
    const quotation = await service.getByCode(code);
    if (!quotation) {
      return reply.status(404).send({
        error: "NOT_FOUND",
        message: "Quotation not found",
        hint: "Check the quotation code (e.g. RKX-...) or create a new quotation via POST /api/quotations or POST /api/vision/scan.",
      });
    }
    return quotation;
  });

  app.post("/api/quotations/:code/request", async (request, reply) => {
    const { code } = codeParamsSchema.parse(request.params);
    // The body is optional: a bare POST still moves a SCANNED quote to PENDING_QUOTE.
    const { preferredSize } = requestQuotationBodySchema.parse(request.body ?? {});
    const quotation = await service.requestManualQuote(code, {
      preferredSize: preferredSize ?? null,
    });
    if (!quotation) {
      return reply.status(404).send({
        error: "NOT_FOUND",
        message: "Quotation not found",
        hint: "Check the quotation code (e.g. RKX-...) via GET /api/quotations/{code}.",
      });
    }
    return quotation;
  });
}
