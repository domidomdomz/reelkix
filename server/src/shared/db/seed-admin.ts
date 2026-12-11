import { z } from "zod";
import { hashPassword } from "../security/password.js";
import type { Db } from "./client.js";
import { users } from "./schema.js";

const seedSuperAdminSchema = z.object({
  email: z.string().trim().email("SEED_SUPER_ADMIN_EMAIL must be a valid email"),
  password: z
    .string()
    .min(8, "SEED_SUPER_ADMIN_PASSWORD must be at least 8 characters"),
});

export interface SeedSuperAdminEnv {
  SEED_SUPER_ADMIN_EMAIL?: string;
  SEED_SUPER_ADMIN_PASSWORD?: string;
}

export interface SeedSuperAdminResult {
  created: boolean;
  email?: string;
}

export async function seedSuperAdmin(
  db: Db,
  env: SeedSuperAdminEnv = process.env,
): Promise<SeedSuperAdminResult> {
  const rawEmail = env.SEED_SUPER_ADMIN_EMAIL?.trim();
  const rawPassword = env.SEED_SUPER_ADMIN_PASSWORD;

  if (!rawEmail && !rawPassword) {
    return { created: false };
  }

  if (!rawEmail || !rawPassword) {
    throw new Error(
      "SEED_SUPER_ADMIN_EMAIL and SEED_SUPER_ADMIN_PASSWORD must both be set",
    );
  }

  const parsed = seedSuperAdminSchema.parse({
    email: rawEmail,
    password: rawPassword,
  });
  const normalizedEmail = parsed.email.toLowerCase();
  const passwordHash = await hashPassword(parsed.password);

  const inserted = await db
    .insert(users)
    .values({
      email: normalizedEmail,
      passwordHash,
      role: "super_admin",
      isActive: true,
    })
    .onConflictDoNothing({ target: users.email })
    .returning({ id: users.id });

  return {
    created: inserted.length > 0,
    email: normalizedEmail,
  };
}
