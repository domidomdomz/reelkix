import { mkdirSync } from "node:fs";
import path from "node:path";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import jwt from "@fastify/jwt";
import rateLimit from "@fastify/rate-limit";
import fastifyStatic from "@fastify/static";
import { sql } from "drizzle-orm";
import Fastify, { type FastifyInstance } from "fastify";
import type { Db } from "./shared/db/client.js";
import { registerErrorHandler } from "./shared/middleware/error-handler.js";
import type { AuthService } from "./modules/admin/auth.service.js";
import {
  registerAuthRoutes,
  SESSION_COOKIE_NAME,
} from "./modules/admin/auth.routes.js";
import type { AdminProductsService } from "./modules/admin/admin-products.service.js";
import { registerAdminProductRoutes } from "./modules/admin/admin-products.routes.js";
import { registerAdminQuotationRoutes } from "./modules/admin/admin-quotations.routes.js";
import type { AdminUsersService } from "./modules/admin/admin-users.service.js";
import { registerAdminUserRoutes } from "./modules/admin/admin-users.routes.js";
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
  auth?: AuthService;
  adminProducts?: AdminProductsService;
  adminUsers?: AdminUsersService;
  jwtSecret?: string;
  isProduction?: boolean;
  localUploadsDir?: string;
}

export function buildApp(options: AppOptions): FastifyInstance {
  const app = Fastify({
    // Production traffic reaches the API through the Vercel rewrite, so request.ip
    // must come from X-Forwarded-For for per-client rate limiting to work.
    trustProxy: options.isProduction ?? false,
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
  void app.register(cors, {
    origin: options.corsOrigin,
    credentials: true,
  });
  void app.register(rateLimit, {
    global: true,
    max: 300,
    timeWindow: "1 minute",
    enableDraftSpec: true,
  });
  registerErrorHandler(app);

  app.addHook("onSend", async (request, reply) => {
    if (request.url.startsWith("/api")) {
      reply.header("X-API-Version", "1");
    }
  });

  if (options.jwtSecret) {
    void app.register(cookie);
    void app.register(jwt, {
      secret: options.jwtSecret,
      cookie: {
        cookieName: SESSION_COOKIE_NAME,
        signed: false,
      },
    });
  }

  app.after(() => {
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
      if (options.jwtSecret) {
        registerAdminQuotationRoutes(app, options.quotations, options.adminProducts);
      }
    }

    if (options.vision) {
      registerVisionRoutes(app, options.vision);
    }

    if (options.auth) {
      if (!options.jwtSecret) {
        throw new Error("jwtSecret is required when auth routes are enabled");
      }
      registerAuthRoutes(app, options.auth, {
        isProduction: options.isProduction ?? process.env.NODE_ENV === "production",
      });
    }

    if (options.adminProducts) {
      if (!options.jwtSecret) {
        throw new Error("jwtSecret is required when admin product routes are enabled");
      }
      registerAdminProductRoutes(app, options.adminProducts);
    }

    if (options.adminUsers) {
      if (!options.jwtSecret) {
        throw new Error("jwtSecret is required when admin user routes are enabled");
      }
      registerAdminUserRoutes(app, options.adminUsers);
    }
  });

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
