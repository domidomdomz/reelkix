import type { FastifyInstance } from "fastify";
import { productListQuerySchema } from "@reelkix/shared";
import { z } from "zod";
import type { CatalogueService } from "./catalogue.service.js";

const idParamsSchema = z.object({ id: z.string().uuid() });

export function registerCatalogueRoutes(app: FastifyInstance, service: CatalogueService): void {
  app.get("/api/products", async (request) => {
    const query = productListQuerySchema.parse(request.query);
    return service.listProducts(query);
  });

  app.get("/api/products/:id", async (request, reply) => {
    const { id } = idParamsSchema.parse(request.params);
    const product = await service.getProduct(id);
    if (!product) {
      return reply.status(404).send({
        error: "NOT_FOUND",
        message: "Product not found",
        hint: "Verify the product UUID or list available products via GET /api/products.",
      });
    }
    return product;
  });
}
