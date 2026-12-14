import { afterAll, describe, expect, it } from "vitest";
import { buildApp } from "./app.js";

describe("GET /api/health", () => {
  const app = buildApp({ corsOrigin: "http://localhost:5173" });

  afterAll(async () => {
    await app.close();
  });

  it("returns status ok with X-API-Version and RateLimit headers", async () => {
    const response = await app.inject({ method: "GET", url: "/api/health" });
    expect(response.statusCode).toBe(200);
    expect(response.headers["x-api-version"]).toBe("1");
    expect(response.headers["ratelimit-limit"]).toBeDefined();
    expect(response.headers["ratelimit-remaining"]).toBeDefined();
    expect(response.headers["ratelimit-reset"]).toBeDefined();
    expect(response.json()).toEqual({ status: "ok" });
  });

  it("returns structured JSON 404 with hint for unknown /api/* routes", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/does-not-exist",
    });
    expect(response.statusCode).toBe(404);
    expect(response.headers["content-type"]).toContain("application/json");
    expect(response.json()).toEqual({
      error: "NOT_FOUND",
      message: "Route not found",
      hint: "See /openapi.json for available endpoints.",
    });
  });

  it("returns structured JSON 400 with hint for malformed JSON bodies", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/quotations",
      headers: { "content-type": "application/json" },
      payload: "{not-valid-json",
    });
    expect(response.statusCode).toBe(400);
    const body = response.json() as {
      error: string;
      message: string;
      hint: string;
    };
    expect(body.error).toBe("REQUEST_ERROR");
    expect(body.message).toBeTruthy();
    expect(body.hint).toBeTruthy();
  });
});
