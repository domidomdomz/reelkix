import type { AdminUser, AdminUserListResponse } from "@reelkix/shared";
import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../../app.js";
import { users } from "../../shared/db/schema.js";
import { hashPassword } from "../../shared/security/password.js";
import { createTestDb, type TestDb } from "../../test/db.js";
import { createAdminUsersService } from "./admin-users.service.js";
import { SESSION_COOKIE_NAME } from "./auth.routes.js";
import { createAuthService } from "./auth.service.js";

const TEST_JWT_SECRET = "test-jwt-secret-that-is-at-least-32-characters-long";

describe("super_admin user management routes", () => {
  let ctx: TestDb;
  let app: FastifyInstance;
  let superAdminId: string;
  let adminId: string;
  let superAdminToken: string;
  let adminToken: string;
  const createdUserIds: string[] = [];

  beforeAll(async () => {
    ctx = await createTestDb();
    const suffix = Date.now();

    const [superAdmin] = await ctx.db
      .insert(users)
      .values({
        email: `super-users-${suffix}@reelkix.test`,
        passwordHash: await hashPassword("SuperSecret123!"),
        role: "super_admin",
        isActive: true,
      })
      .returning();

    const [admin] = await ctx.db
      .insert(users)
      .values({
        email: `admin-users-${suffix}@reelkix.test`,
        passwordHash: await hashPassword("AdminSecret123!"),
        role: "admin",
        isActive: true,
      })
      .returning();

    if (!superAdmin || !admin) {
      throw new Error("Failed to seed test users");
    }

    superAdminId = superAdmin.id;
    adminId = admin.id;
    createdUserIds.push(superAdminId, adminId);

    const auth = createAuthService(ctx.db);
    const adminUsers = createAdminUsersService(ctx.db);

    app = buildApp({
      corsOrigin: "http://localhost:5173",
      auth,
      adminUsers,
      jwtSecret: TEST_JWT_SECRET,
    });
    await app.ready();

    superAdminToken = app.jwt.sign({
      sub: superAdmin.id,
      email: superAdmin.email,
      role: "super_admin",
    });

    adminToken = app.jwt.sign({
      sub: admin.id,
      email: admin.email,
      role: "admin",
    });
  });

  afterAll(async () => {
    for (const id of createdUserIds) {
      await ctx.db.delete(users).where(eq(users.id, id));
    }
    await app.close();
    await ctx.close();
  });

  it("rejects anonymous requests with 401 and admin requests with 403", async () => {
    const anonGet = await app.inject({ method: "GET", url: "/api/admin/users" });
    expect(anonGet.statusCode).toBe(401);

    const anonPost = await app.inject({
      method: "POST",
      url: "/api/admin/users",
      payload: { email: "anon@reelkix.test", password: "Password123!", role: "admin" },
    });
    expect(anonPost.statusCode).toBe(401);

    const anonPatch = await app.inject({
      method: "PATCH",
      url: `/api/admin/users/${adminId}`,
      payload: { isActive: false },
    });
    expect(anonPatch.statusCode).toBe(401);

    const adminGet = await app.inject({
      method: "GET",
      url: "/api/admin/users",
      cookies: { [SESSION_COOKIE_NAME]: adminToken },
    });
    expect(adminGet.statusCode).toBe(403);

    const adminPost = await app.inject({
      method: "POST",
      url: "/api/admin/users",
      cookies: { [SESSION_COOKIE_NAME]: adminToken },
      payload: { email: "forbidden@reelkix.test", password: "Password123!", role: "admin" },
    });
    expect(adminPost.statusCode).toBe(403);

    const adminPatch = await app.inject({
      method: "PATCH",
      url: `/api/admin/users/${adminId}`,
      cookies: { [SESSION_COOKIE_NAME]: adminToken },
      payload: { isActive: false },
    });
    expect(adminPatch.statusCode).toBe(403);
  });

  it("allows super_admin to list, create, update role, and deactivate an admin", async () => {
    const email = `created-admin-${Date.now()}@reelkix.test`;
    const password = "NewAdminPassword123!";

    // Create admin
    const createRes = await app.inject({
      method: "POST",
      url: "/api/admin/users",
      cookies: { [SESSION_COOKIE_NAME]: superAdminToken },
      payload: { email, password, role: "admin" },
    });
    expect(createRes.statusCode).toBe(201);
    const created = createRes.json<AdminUser>();
    createdUserIds.push(created.id);
    expect(created.email).toBe(email);
    expect(created.role).toBe("admin");
    expect(created.isActive).toBe(true);
    expect("passwordHash" in created).toBe(false);

    // Stored hash is argon2
    const [dbRow] = await ctx.db.select().from(users).where(eq(users.id, created.id)).limit(1);
    expect(dbRow?.passwordHash.startsWith("$argon2")).toBe(true);

    // Duplicate email returns 409
    const dupRes = await app.inject({
      method: "POST",
      url: "/api/admin/users",
      cookies: { [SESSION_COOKIE_NAME]: superAdminToken },
      payload: { email: email.toUpperCase(), password: "AnotherPassword123!", role: "admin" },
    });
    expect(dupRes.statusCode).toBe(409);

    // List users contains the created user without passwordHash
    const listRes = await app.inject({
      method: "GET",
      url: "/api/admin/users",
      cookies: { [SESSION_COOKIE_NAME]: superAdminToken },
    });
    expect(listRes.statusCode).toBe(200);
    const listBody = listRes.json<AdminUserListResponse>();
    const found = listBody.items.find((u) => u.id === created.id);
    expect(found).toBeDefined();
    expect(found && "passwordHash" in found).toBe(false);

    // Created admin can log in
    const loginOk = await app.inject({
      method: "POST",
      url: "/api/admin/auth/login",
      payload: { email, password },
    });
    expect(loginOk.statusCode).toBe(200);

    // Update role & deactivate
    const patchRes = await app.inject({
      method: "PATCH",
      url: `/api/admin/users/${created.id}`,
      cookies: { [SESSION_COOKIE_NAME]: superAdminToken },
      payload: { role: "super_admin", isActive: false },
    });
    expect(patchRes.statusCode).toBe(200);
    const updated = patchRes.json<AdminUser>();
    expect(updated.role).toBe("super_admin");
    expect(updated.isActive).toBe(false);

    // Deactivated admin can no longer log in
    const loginBlocked = await app.inject({
      method: "POST",
      url: "/api/admin/auth/login",
      payload: { email, password },
    });
    expect(loginBlocked.statusCode).toBe(401);
  });

  it("returns 409 when a super_admin attempts to deactivate their own account and 404 for unknown user", async () => {
    const selfDeactivate = await app.inject({
      method: "PATCH",
      url: `/api/admin/users/${superAdminId}`,
      cookies: { [SESSION_COOKIE_NAME]: superAdminToken },
      payload: { isActive: false },
    });
    expect(selfDeactivate.statusCode).toBe(409);

    const unknownRes = await app.inject({
      method: "PATCH",
      url: "/api/admin/users/00000000-0000-4000-8000-000000000000",
      cookies: { [SESSION_COOKIE_NAME]: superAdminToken },
      payload: { isActive: false },
    });
    expect(unknownRes.statusCode).toBe(404);
  });
});
