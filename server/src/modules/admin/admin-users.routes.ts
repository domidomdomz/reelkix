import { createAdminUserSchema, updateAdminUserSchema } from "@reelkix/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireRole } from "../../shared/middleware/require-role.js";
import type { AdminUsersService } from "./admin-users.service.js";

const userIdParamsSchema = z.object({
  id: z.string().uuid(),
});

const actorUserSchema = z.object({
  sub: z.string().uuid(),
});

export function registerAdminUserRoutes(
  app: FastifyInstance,
  service: AdminUsersService,
): void {
  const requireSuperAdmin = requireRole("super_admin");

  app.get(
    "/api/admin/users",
    { preHandler: requireSuperAdmin },
    async () => service.listUsers(),
  );

  app.post(
    "/api/admin/users",
    { preHandler: requireSuperAdmin },
    async (request, reply) => {
      const input = createAdminUserSchema.parse(request.body);
      const created = await service.createUser(input);
      return reply.status(201).send(created);
    },
  );

  app.patch(
    "/api/admin/users/:id",
    { preHandler: requireSuperAdmin },
    async (request, reply) => {
      const { id } = userIdParamsSchema.parse(request.params);
      const input = updateAdminUserSchema.parse(request.body);
      const { sub: actorUserId } = actorUserSchema.parse(request.user);

      const updated = await service.updateUser(id, input, actorUserId);
      if (!updated) {
        return reply.status(404).send({
          error: "NOT_FOUND",
          message: "User not found",
        });
      }

      return updated;
    },
  );
}
