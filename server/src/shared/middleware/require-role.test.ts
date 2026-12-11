import cookie from "@fastify/cookie";
import jwt from "@fastify/jwt";
import Fastify, { type FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { requireRole } from "./require-role.js";

const TEST_JWT_SECRET = "test-jwt-secret-that-is-at-least-32-characters-long";
const COOKIE_NAME = "rkx_session";

describe("requireRole middleware", () => {
  let app: FastifyInstance;
  let adminToken: string;
  let superAdminToken: string;

  beforeAll(async () => {
    app = Fastify({ logger: false });
    await app.register(cookie);
    await app.register(jwt, {
      secret: TEST_JWT_SECRET,
      cookie: {
        cookieName: COOKIE_NAME,
        signed: false,
      },
    });

    app.get(
      "/test/admin-or-super",
      { preHandler: requireRole("admin", "super_admin") },
      async () => ({ ok: true, scope: "admin" }),
    );

    app.get(
      "/test/super-only",
      { preHandler: requireRole("super_admin") },
      async () => ({ ok: true, scope: "super_admin" }),
    );

    await app.ready();

    adminToken = await app.jwt.sign({
      sub: "11111111-1111-4111-8111-111111111111",
      email: "admin@reelkix.test",
      role: "admin",
    });

    superAdminToken = await app.jwt.sign({
      sub: "22222222-2222-4222-8222-222222222222",
      email: "super@reelkix.test",
      role: "super_admin",
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it("returns 401 for anonymous requests without a session cookie", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/test/super-only",
    });

    expect(res.statusCode).toBe(401);
    expect(res.json()).toEqual({
      error: "UNAUTHORIZED",
      message: "Authentication required",
    });
  });

  it("returns 401 for requests with an invalid session token", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/test/super-only",
      cookies: { [COOKIE_NAME]: "not-a-valid-jwt" },
    });

    expect(res.statusCode).toBe(401);
    expect(res.json()).toEqual({
      error: "UNAUTHORIZED",
      message: "Authentication required",
    });
  });

  it("returns 403 when an admin accesses a super_admin-only route", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/test/super-only",
      cookies: { [COOKIE_NAME]: adminToken },
    });

    expect(res.statusCode).toBe(403);
    expect(res.json()).toEqual({
      error: "FORBIDDEN",
      message: "Insufficient permissions",
    });
  });

  it("allows an admin on a route permitting admin and super_admin", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/test/admin-or-super",
      cookies: { [COOKIE_NAME]: adminToken },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ ok: true, scope: "admin" });
  });

  it("allows a super_admin on a super_admin-only route", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/test/super-only",
      cookies: { [COOKIE_NAME]: superAdminToken },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ ok: true, scope: "super_admin" });
  });
});
