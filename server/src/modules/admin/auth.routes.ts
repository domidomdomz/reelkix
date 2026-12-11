import rateLimit from "@fastify/rate-limit";
import type { UserRole } from "@reelkix/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { AuthService } from "./auth.service.js";

export const SESSION_COOKIE_NAME = "rkx_session";
export const LOGIN_RATE_LIMIT_MAX = 5;
export const LOGIN_RATE_LIMIT_WINDOW = "15 minutes";
export const SESSION_MAX_AGE_SECONDS = 8 * 60 * 60;
export const INVALID_CREDENTIALS_MESSAGE = "Invalid email or password";

const loginBodySchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export interface JwtSessionPayload {
  sub: string;
  email: string;
  role: UserRole;
}

export interface AuthRoutesOptions {
  isProduction: boolean;
}

export function registerAuthRoutes(
  app: FastifyInstance,
  authService: AuthService,
  options: AuthRoutesOptions,
): void {
  const cookieOptions = {
    path: "/",
    httpOnly: true,
    sameSite: "lax" as const,
    secure: options.isProduction,
  };

  void app.register(async (authApp) => {
    await authApp.register(rateLimit, {
      global: false,
      onExceeded: (request, key) => {
        request.log.warn(
          { ip: request.ip, key, route: "/api/admin/auth/login" },
          "Admin login rate limit exceeded",
        );
      },
    });

    authApp.post(
      "/api/admin/auth/login",
      {
        config: {
          rateLimit: {
            max: LOGIN_RATE_LIMIT_MAX,
            timeWindow: LOGIN_RATE_LIMIT_WINDOW,
            keyGenerator: (request) => request.ip,
          },
        },
      },
      async (request, reply) => {
        const body = loginBodySchema.parse(request.body);
        const user = await authService.authenticate(body.email, body.password);

        if (!user) {
          request.log.warn(
            { ip: request.ip, email: body.email.toLowerCase() },
            "Failed admin login attempt",
          );
          return reply.status(401).send({
            error: "UNAUTHORIZED",
            message: INVALID_CREDENTIALS_MESSAGE,
          });
        }

        const payload: JwtSessionPayload = {
          sub: user.id,
          email: user.email,
          role: user.role,
        };
        const token = await authApp.jwt.sign(payload, {
          expiresIn: `${SESSION_MAX_AGE_SECONDS}s`,
        });

        reply.setCookie(SESSION_COOKIE_NAME, token, {
          ...cookieOptions,
          maxAge: SESSION_MAX_AGE_SECONDS,
        });

        return reply.status(200).send({ user });
      },
    );

    authApp.post("/api/admin/auth/logout", async (_request, reply) => {
      reply.clearCookie(SESSION_COOKIE_NAME, cookieOptions);
      return reply.status(200).send({ ok: true });
    });

    authApp.get("/api/admin/auth/me", async (request, reply) => {
      let payload: JwtSessionPayload;
      try {
        payload = await request.jwtVerify<JwtSessionPayload>();
      } catch {
        return reply.status(401).send({
          error: "UNAUTHORIZED",
          message: "Authentication required",
        });
      }

      return reply.status(200).send({
        user: {
          id: payload.sub,
          email: payload.email,
          role: payload.role,
        },
      });
    });
  });
}
