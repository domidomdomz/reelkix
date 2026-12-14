import { describe, expect, it } from "vitest";
import openapiSpec from "../../public/openapi.json";

const HTTP_METHODS = [
  "get",
  "post",
  "put",
  "patch",
  "delete",
  "head",
  "options",
] as const;

interface OperationObject {
  operationId?: unknown;
  summary?: unknown;
  description?: unknown;
  responses?: Record<string, unknown>;
}

describe("client/public/openapi.json", () => {
  it("declares OpenAPI 3.1.0 with valid info and servers", () => {
    expect(openapiSpec.openapi).toBe("3.1.0");
    expect(openapiSpec.info.title).toBeTruthy();
    expect(openapiSpec.info.version).toBeTruthy();
    expect(openapiSpec.servers.length).toBeGreaterThan(0);
    expect(openapiSpec.servers[0]?.url).toBe("https://reelkix.vercel.app");
  });

  it("documents all public API endpoints", () => {
    const paths = Object.keys(openapiSpec.paths);
    expect(paths).toEqual(
      expect.arrayContaining([
        "/api/health",
        "/api/health/ready",
        "/api/products",
        "/api/products/{id}",
        "/api/quotations",
        "/api/quotations/{code}",
        "/api/quotations/{code}/request",
        "/api/vision/scan",
      ]),
    );
  });

  it("defines a unique operationId, summary, description, and responses on every operation", () => {
    const seenOperationIds = new Set<string>();
    const paths = openapiSpec.paths as Record<
      string,
      Record<string, OperationObject>
    >;

    for (const [pathKey, pathItem] of Object.entries(paths)) {
      for (const method of HTTP_METHODS) {
        const op = pathItem[method];
        if (!op) continue;

        expect(
          typeof op.operationId === "string" && op.operationId.length > 0,
          `${method.toUpperCase()} ${pathKey} must have a non-empty operationId`,
        ).toBe(true);
        const opId = op.operationId as string;
        expect(
          seenOperationIds.has(opId),
          `Duplicate operationId: ${opId}`,
        ).toBe(false);
        seenOperationIds.add(opId);

        expect(
          typeof op.summary === "string" && op.summary.length > 0,
          `${opId} must have a summary`,
        ).toBe(true);
        expect(
          typeof op.description === "string" && op.description.length > 0,
          `${opId} must have a description`,
        ).toBe(true);
        expect(
          op.responses && Object.keys(op.responses).length > 0,
          `${opId} must define responses`,
        ).toBe(true);
      }
    }

    expect(seenOperationIds.size).toBeGreaterThanOrEqual(8);
  });
});
