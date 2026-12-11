import {
  adminQuotationListQuerySchema,
  manualQuoteUpdateSchema,
} from "@reelkix/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireRole } from "../../shared/middleware/require-role.js";
import type { QuotationsService } from "../quotations/quotations.service.js";

const quotationIdParamsSchema = z.object({
  id: z.string().uuid(),
});

const actorUserSchema = z.object({
  sub: z.string().uuid(),
});

export function registerAdminQuotationRoutes(
  app: FastifyInstance,
  quotationsService: QuotationsService,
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
}
