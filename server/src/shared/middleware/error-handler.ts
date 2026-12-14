import * as Sentry from "@sentry/node";
import type { FastifyInstance } from "fastify";
import { ZodError } from "zod";

function statusOf(error: unknown): number {
  if (
    typeof error === "object" &&
    error !== null &&
    "statusCode" in error &&
    typeof error.statusCode === "number"
  ) {
    return error.statusCode;
  }
  return 500;
}

export function registerErrorHandler(app: FastifyInstance): void {
  app.setNotFoundHandler((_request, reply) => {
    return reply.status(404).send({
      error: "NOT_FOUND",
      message: "Route not found",
      hint: "See /openapi.json for available endpoints.",
    });
  });

  app.setErrorHandler((error: unknown, _request, reply) => {
    if (error instanceof ZodError) {
      return reply.status(400).send({
        error: "VALIDATION_ERROR",
        message: "Request validation failed",
        hint: "Check the issues array for invalid or missing fields and see /openapi.json for the expected schema.",
        issues: error.issues,
      });
    }
    const statusCode = statusOf(error);
    if (statusCode >= 500) {
      app.log.error(error);
      if (Sentry.isInitialized()) {
        Sentry.captureException(error);
      }
      return reply.status(500).send({
        error: "INTERNAL_ERROR",
        message: "Something went wrong",
        hint: "Retry the request shortly. If the problem persists, check /api/health.",
      });
    }
    const message = error instanceof Error ? error.message : "Request failed";
    return reply.status(statusCode).send({
      error: "REQUEST_ERROR",
      message,
      hint: "Verify the request method, headers, and payload against /openapi.json.",
    });
  });
}
