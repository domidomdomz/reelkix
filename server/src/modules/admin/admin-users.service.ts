import type {
  AdminUser,
  AdminUserListResponse,
  CreateAdminUserInput,
  UpdateAdminUserInput,
} from "@reelkix/shared";
import { desc, eq } from "drizzle-orm";
import type { Db } from "../../shared/db/client.js";
import { users } from "../../shared/db/schema.js";
import { hashPassword } from "../../shared/security/password.js";

export class AdminUserConflictError extends Error {
  readonly statusCode = 409;

  constructor(message: string) {
    super(message);
    this.name = "AdminUserConflictError";
  }
}

export interface AdminUsersService {
  listUsers(): Promise<AdminUserListResponse>;
  createUser(input: CreateAdminUserInput): Promise<AdminUser>;
  updateUser(
    id: string,
    input: UpdateAdminUserInput,
    actorUserId: string,
  ): Promise<AdminUser | null>;
}

type UserRow = typeof users.$inferSelect;

function toAdminUser(row: UserRow): AdminUser {
  return {
    id: row.id,
    email: row.email,
    role: row.role,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

interface PgErrorLike {
  code?: unknown;
  cause?: unknown;
}

function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }
  const err = error as PgErrorLike;
  if (err.code === "23505") {
    return true;
  }
  if (err.cause) {
    return isUniqueViolation(err.cause);
  }
  return false;
}

export function createAdminUsersService(db: Db): AdminUsersService {
  return {
    async listUsers(): Promise<AdminUserListResponse> {
      const rows = await db
        .select()
        .from(users)
        .orderBy(desc(users.createdAt));

      return {
        items: rows.map(toAdminUser),
      };
    },

    async createUser(input: CreateAdminUserInput): Promise<AdminUser> {
      const normalizedEmail = input.email.trim().toLowerCase();
      const passwordHash = await hashPassword(input.password);

      try {
        const [created] = await db
          .insert(users)
          .values({
            email: normalizedEmail,
            passwordHash,
            role: input.role,
            isActive: true,
          })
          .returning();

        if (!created) {
          throw new Error("Failed to create user");
        }

        return toAdminUser(created);
      } catch (error) {
        if (isUniqueViolation(error)) {
          throw new AdminUserConflictError("A user with this email already exists");
        }
        throw error;
      }
    },

    async updateUser(
      id: string,
      input: UpdateAdminUserInput,
      actorUserId: string,
    ): Promise<AdminUser | null> {
      if (id === actorUserId && input.isActive === false) {
        throw new AdminUserConflictError("You cannot deactivate your own account");
      }

      const updates: Partial<typeof users.$inferInsert> = {
        updatedAt: new Date(),
      };

      if (input.role !== undefined) updates.role = input.role;
      if (input.isActive !== undefined) updates.isActive = input.isActive;

      const [updated] = await db
        .update(users)
        .set(updates)
        .where(eq(users.id, id))
        .returning();

      return updated ? toAdminUser(updated) : null;
    },
  };
}
