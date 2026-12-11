import { mkdirSync } from "node:fs";
import path from "node:path";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import fastifyStatic from "@fastify/static";
import { sql } from "drizzle-orm";
import Fastify, { type FastifyInstance } from "fastify";
import type { Db } from "./shared/db/client.js";
import { registerErrorHandler } from "./shared/middleware/error-handler.js";
import type { CatalogueService } from "./modules/catalogue/catalogue.service.js";
import { registerCatalogueRoutes } from "./modules/catalogue/catalogue.routes.js";
import type { QuotationsService } from "./modules/quotations/quotations.service.js";
import { registerQuotationRoutes } from "./modules/quotations/quotations.routes.js";
import type { VisionService } from "./modules/vision/vision.service.js";
import { registerVisionRoutes } from "./modules/vision/vision.routes.js";

export interface AppOptions {
  corsOrigin: string;
  db?: Db;
  catalogue?: CatalogueService;
  quotations?: QuotationsService;
  vision?: VisionService;
  localUploadsDir?: string;
}

export function buildApp(options: AppOptions): FastifyInstance {
  const app = Fastify({
    logger:
      process.env.NODE_ENV === "test"
        ? false
        : {
            redact: [
              "req.headers.cookie",
              "req.headers.authorization",
              "*.password",
              "*.passwordHash",
            ],
          },
  });

  void app.register(helmet, {
    crossOriginResourcePolicy: { policy: "cross-origin" },
  });
  void app.register(cors, { origin: options.corsOrigin });
  registerErrorHandler(app);

  app.get("/api/health", async () => ({ status: "ok" }));

  if (options.db) {
    const db = options.db;
    app.get("/api/health/ready", async (_request, reply) => {
      try {
        await db.execute(sql`select 1`);
        return { status: "ok", db: "ok" };
      } catch (error) {
        app.log.error(error, "Database readiness check failed");
        return reply.status(503).send({ status: "error", db: "unreachable" });
      }
    });
  }

  if (options.catalogue) {
    registerCatalogueRoutes(app, options.catalogue);
  }

  if (options.quotations) {
    registerQuotationRoutes(app, options.quotations);
  }

  if (options.vision) {
    registerVisionRoutes(app, options.vision);
  }

  if (options.localUploadsDir) {
    const uploadsRoot = path.resolve(options.localUploadsDir);
    mkdirSync(uploadsRoot, { recursive: true });
    void app.register(fastifyStatic, {
      root: uploadsRoot,
      prefix: "/uploads/",
      decorateReply: false,
    });
  }

  return app;
}
