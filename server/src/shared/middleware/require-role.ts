import { USER_ROLES, type UserRole } from "@reelkix/shared";
import type { preHandlerHookHandler } from "fastify";
import { z } from "zod";

const jwtSessionPayloadSchema = z.object({
  sub: z.string().min(1),
  email: z.string().email(),
  role: z.enum(USER_ROLES),
});

export type AuthenticatedSession = z.infer<typeof jwtSessionPayloadSchema>;

export function requireRole(...roles: UserRole[]): preHandlerHookHandler {
  return async (request, reply) => {
    let rawPayload: unknown;
    try {
      rawPayload = await request.jwtVerify();
    } catch {
      return reply.status(401).send({
        error: "UNAUTHORIZED",
        message: "Authentication required",
      });
    }

    const parsed = jwtSessionPayloadSchema.safeParse(rawPayload);
    if (!parsed.success) {
      return reply.status(401).send({
        error: "UNAUTHORIZED",
        message: "Authentication required",
      });
    }

    if (!roles.includes(parsed.data.role)) {
      return reply.status(403).send({
        error: "FORBIDDEN",
        message: "Insufficient permissions",
      });
    }
  };
}
