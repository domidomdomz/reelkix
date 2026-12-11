import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import Fastify, { type FastifyInstance } from "fastify";
import { registerErrorHandler } from "./shared/middleware/error-handler.js";

export interface AppOptions {
  corsOrigin: string;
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

  void app.register(helmet);
  void app.register(cors, { origin: options.corsOrigin });
  registerErrorHandler(app);

  app.get("/api/health", async () => ({ status: "ok" }));

  return app;
}
