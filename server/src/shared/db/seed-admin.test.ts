import { count, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../../test/db.js";
import { verifyPassword } from "../security/password.js";
import { users } from "./schema.js";
import { seedSuperAdmin } from "./seed-admin.js";

describe("seedSuperAdmin", () => {
  let ctx: TestDb;

  beforeAll(async () => {
    ctx = await createTestDb();
  });

  beforeEach(async () => {
    await ctx.db.delete(users);
  });

  afterAll(async () => {
    await ctx.close();
  });

  it("creates a super_admin with an argon2 hash and is idempotent on re-run", async () => {
    const env = {
      SEED_SUPER_ADMIN_EMAIL: "Owner@Reelkix.test",
      SEED_SUPER_ADMIN_PASSWORD: "super-secure-password-123",
    };

    const first = await seedSuperAdmin(ctx.db, env);
    const second = await seedSuperAdmin(ctx.db, env);

    expect(first).toEqual({ created: true, email: "owner@reelkix.test" });
    expect(second).toEqual({ created: false, email: "owner@reelkix.test" });

    const [total] = await ctx.db.select({ value: count() }).from(users);
    expect(total?.value).toBe(1);

    const [user] = await ctx.db
      .select()
      .from(users)
      .where(eq(users.email, "owner@reelkix.test"));

    expect(user).toBeDefined();
    expect(user?.role).toBe("super_admin");
    expect(user?.isActive).toBe(true);
    expect(user?.passwordHash).toMatch(/^\$argon2/);
    expect(
      await verifyPassword(user!.passwordHash, env.SEED_SUPER_ADMIN_PASSWORD),
    ).toBe(true);
  });

  it("skips when SEED_SUPER_ADMIN env vars are not set", async () => {
    const result = await seedSuperAdmin(ctx.db, {});

    expect(result).toEqual({ created: false });
    const [total] = await ctx.db.select({ value: count() }).from(users);
    expect(total?.value).toBe(0);
  });

  it("throws when only one of email or password is set", async () => {
    await expect(
      seedSuperAdmin(ctx.db, {
        SEED_SUPER_ADMIN_EMAIL: "owner@reelkix.test",
      }),
    ).rejects.toThrow(/SEED_SUPER_ADMIN_EMAIL.*SEED_SUPER_ADMIN_PASSWORD/);

    await expect(
      seedSuperAdmin(ctx.db, {
        SEED_SUPER_ADMIN_PASSWORD: "super-secure-password-123",
      }),
    ).rejects.toThrow(/SEED_SUPER_ADMIN_EMAIL.*SEED_SUPER_ADMIN_PASSWORD/);
  });
});
