import type { UserRole } from "@reelkix/shared";
import { and, eq } from "drizzle-orm";
import type { Db } from "../../shared/db/client.js";
import { users } from "../../shared/db/schema.js";
import { verifyPassword } from "../../shared/security/password.js";

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
}

export interface AuthService {
  authenticate(email: string, password: string): Promise<AuthUser | null>;
  findActiveUserById(id: string): Promise<AuthUser | null>;
}

export function createAuthService(db: Db): AuthService {
  return {
    async authenticate(email: string, password: string): Promise<AuthUser | null> {
      const normalizedEmail = email.trim().toLowerCase();
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.email, normalizedEmail))
        .limit(1);

      if (!user || !user.isActive) {
        return null;
      }

      const valid = await verifyPassword(user.passwordHash, password);
      if (!valid) {
        return null;
      }

      return {
        id: user.id,
        email: user.email,
        role: user.role,
      };
    },

    async findActiveUserById(id: string): Promise<AuthUser | null> {
      const [user] = await db
        .select()
        .from(users)
        .where(and(eq(users.id, id), eq(users.isActive, true)))
        .limit(1);

      if (!user) {
        return null;
      }

      return {
        id: user.id,
        email: user.email,
        role: user.role,
      };
    },
  };
}
