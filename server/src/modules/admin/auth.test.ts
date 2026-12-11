import type { UserRole } from "@reelkix/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../../app.js";
import { hashPassword, verifyPassword } from "../../shared/security/password.js";
import {
  INVALID_CREDENTIALS_MESSAGE,
  SESSION_COOKIE_NAME,
} from "./auth.routes.js";
import type { AuthService, AuthUser } from "./auth.service.js";

const TEST_JWT_SECRET = "test-jwt-secret-that-is-at-least-32-characters-long";

interface TestUserRecord {
  id: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  isActive: boolean;
}

function createInMemoryAuthService(records: TestUserRecord[]): AuthService {
  return {
    async authenticate(email: string, password: string): Promise<AuthUser | null> {
      const normalized = email.trim().toLowerCase();
      const user = records.find((record) => record.email === normalized);
      if (!user || !user.isActive) {
        return null;
      }
      const valid = await verifyPassword(user.passwordHash, password);
      if (!valid) {
        return null;
      }
      return { id: user.id, email: user.email, role: user.role };
    },

    async findActiveUserById(id: string): Promise<AuthUser | null> {
      const user = records.find((record) => record.id === id && record.isActive);
      if (!user) {
        return null;
      }
      return { id: user.id, email: user.email, role: user.role };
    },
  };
}

describe("password hashing", () => {
  it("hashes with argon2 and verifies matching and non-matching passwords", async () => {
    const hash = await hashPassword("super-secret-password");
    expect(hash).not.toBe("super-secret-password");
    expect(hash.startsWith("$argon2")).toBe(true);
    expect(await verifyPassword(hash, "super-secret-password")).toBe(true);
    expect(await verifyPassword(hash, "wrong-password")).toBe(false);
    expect(await verifyPassword("not-a-valid-hash", "anything")).toBe(false);
  });
});

describe("admin auth routes", () => {
  let activePasswordHash: string;
  let inactivePasswordHash: string;
  let authService: AuthService;

  beforeAll(async () => {
    activePasswordHash = await hashPassword("correct-horse-battery");
    inactivePasswordHash = await hashPassword("inactive-user-pass");
    authService = createInMemoryAuthService([
      {
        id: "11111111-1111-4111-8111-111111111111",
        email: "admin@reelkix.test",
        passwordHash: activePasswordHash,
        role: "admin",
        isActive: true,
      },
      {
        id: "22222222-2222-4222-8222-222222222222",
        email: "inactive@reelkix.test",
        passwordHash: inactivePasswordHash,
        role: "admin",
        isActive: false,
      },
    ]);
  });

  function createTestApp(isProduction = false) {
    return buildApp({
      corsOrigin: "http://localhost:5173",
      auth: authService,
      jwtSecret: TEST_JWT_SECRET,
      isProduction,
    });
  }

  describe("login, me, and logout flow", () => {
    const app = buildApp({
      corsOrigin: "http://localhost:5173",
      auth: {
        authenticate: (email, password) => authService.authenticate(email, password),
        findActiveUserById: (id) => authService.findActiveUserById(id),
      },
      jwtSecret: TEST_JWT_SECRET,
      isProduction: false,
    });

    afterAll(async () => {
      await app.close();
    });

    it("returns 200 and sets an HttpOnly SameSite=Lax cookie on valid login, then resolves /me and clears on /logout", async () => {
      const loginRes = await app.inject({
        method: "POST",
        url: "/api/admin/auth/login",
        payload: {
          email: "admin@reelkix.test",
          password: "correct-horse-battery",
        },
      });

      expect(loginRes.statusCode).toBe(200);
      expect(loginRes.json()).toEqual({
        user: {
          id: "11111111-1111-4111-8111-111111111111",
          email: "admin@reelkix.test",
          role: "admin",
        },
      });

      const setCookieHeader = loginRes.headers["set-cookie"];
      const cookieString = Array.isArray(setCookieHeader)
        ? setCookieHeader.join("; ")
        : (setCookieHeader ?? "");
      expect(cookieString).toContain(`${SESSION_COOKIE_NAME}=`);
      expect(cookieString).toContain("HttpOnly");
      expect(cookieString).toContain("SameSite=Lax");

      const sessionCookie = loginRes.cookies.find(
        (c) => c.name === SESSION_COOKIE_NAME,
      );
      expect(sessionCookie?.value).toBeTruthy();

      const meRes = await app.inject({
        method: "GET",
        url: "/api/admin/auth/me",
        cookies: { [SESSION_COOKIE_NAME]: sessionCookie!.value },
      });

      expect(meRes.statusCode).toBe(200);
      expect(meRes.json()).toEqual({
        user: {
          id: "11111111-1111-4111-8111-111111111111",
          email: "admin@reelkix.test",
          role: "admin",
        },
      });

      const logoutRes = await app.inject({
        method: "POST",
        url: "/api/admin/auth/logout",
        cookies: { [SESSION_COOKIE_NAME]: sessionCookie!.value },
      });

      expect(logoutRes.statusCode).toBe(200);
      expect(logoutRes.json()).toEqual({ ok: true });
      const cleared = logoutRes.cookies.find((c) => c.name === SESSION_COOKIE_NAME);
      expect(cleared?.value).toBe("");
    });

    it("returns 401 on /me without a cookie", async () => {
      const res = await app.inject({
        method: "GET",
        url: "/api/admin/auth/me",
      });

      expect(res.statusCode).toBe(401);
    });
  });

  it("sets Secure flag on session cookie in production", async () => {
    const prodApp = createTestApp(true);
    try {
      const res = await prodApp.inject({
        method: "POST",
        url: "/api/admin/auth/login",
        payload: {
          email: "admin@reelkix.test",
          password: "correct-horse-battery",
        },
      });

      expect(res.statusCode).toBe(200);
      const setCookieHeader = res.headers["set-cookie"];
      const cookieString = Array.isArray(setCookieHeader)
        ? setCookieHeader.join("; ")
        : (setCookieHeader ?? "");
      expect(cookieString).toContain("Secure");
    } finally {
      await prodApp.close();
    }
  });

  it("returns 401 with identical message for wrong password, unknown email, and inactive user", async () => {
    const app = createTestApp();
    try {
      const wrongPassword = await app.inject({
        method: "POST",
        url: "/api/admin/auth/login",
        remoteAddress: "10.0.0.1",
        payload: {
          email: "admin@reelkix.test",
          password: "wrong-password",
        },
      });

      const unknownEmail = await app.inject({
        method: "POST",
        url: "/api/admin/auth/login",
        remoteAddress: "10.0.0.2",
        payload: {
          email: "nobody@reelkix.test",
          password: "correct-horse-battery",
        },
      });

      const inactiveUser = await app.inject({
        method: "POST",
        url: "/api/admin/auth/login",
        remoteAddress: "10.0.0.3",
        payload: {
          email: "inactive@reelkix.test",
          password: "inactive-user-pass",
        },
      });

      expect(wrongPassword.statusCode).toBe(401);
      expect(unknownEmail.statusCode).toBe(401);
      expect(inactiveUser.statusCode).toBe(401);

      expect(wrongPassword.json()).toEqual({
        error: "UNAUTHORIZED",
        message: INVALID_CREDENTIALS_MESSAGE,
      });
      expect(unknownEmail.json()).toEqual(wrongPassword.json());
      expect(inactiveUser.json()).toEqual(wrongPassword.json());
    } finally {
      await app.close();
    }
  });

  it("returns 429 on the 6th failed login attempt from the same IP", async () => {
    const app = createTestApp();
    try {
      for (let attempt = 1; attempt <= 5; attempt += 1) {
        const res = await app.inject({
          method: "POST",
          url: "/api/admin/auth/login",
          remoteAddress: "192.168.1.99",
          payload: {
            email: "admin@reelkix.test",
            password: "wrong-password",
          },
        });
        expect(res.statusCode).toBe(401);
      }

      const sixthRes = await app.inject({
        method: "POST",
        url: "/api/admin/auth/login",
        remoteAddress: "192.168.1.99",
        payload: {
          email: "admin@reelkix.test",
          password: "wrong-password",
        },
      });
      expect(sixthRes.statusCode).toBe(429);
    } finally {
      await app.close();
    }
  });
});
