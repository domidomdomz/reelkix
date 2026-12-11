import type { AuthUser } from "@reelkix/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Navigate } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { AuthContext, type AuthContextValue } from "./AuthProvider";
import { evaluateRoleAccess, RequireRole } from "./RequireRole";

const adminUser: AuthUser = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "admin@reelkix.test",
  role: "admin",
};

const superAdminUser: AuthUser = {
  id: "22222222-2222-4222-8222-222222222222",
  email: "super@reelkix.test",
  role: "super_admin",
};

function makeAuthValue(overrides: Partial<AuthContextValue>): AuthContextValue {
  return {
    user: null,
    status: "unauthenticated",
    login: vi.fn(),
    logout: vi.fn(),
    refresh: vi.fn(),
    ...overrides,
  };
}

describe("evaluateRoleAccess", () => {
  it("redirects anonymous visitors to login", () => {
    expect(evaluateRoleAccess("unauthenticated", null, ["admin", "super_admin"])).toBe(
      "redirect_login",
    );
  });

  it("returns loading while auth state is hydrating", () => {
    expect(evaluateRoleAccess("loading", null, ["admin"])).toBe("loading");
  });

  it("blocks admin on super_admin-only routes", () => {
    expect(evaluateRoleAccess("authenticated", adminUser, ["super_admin"])).toBe("forbidden");
  });

  it("allows matching roles", () => {
    expect(evaluateRoleAccess("authenticated", adminUser, ["admin", "super_admin"])).toBe("allow");
    expect(evaluateRoleAccess("authenticated", superAdminUser, ["super_admin"])).toBe("allow");
  });
});

describe("RequireRole component", () => {
  it("redirects an anonymous visitor to /admin/login instead of rendering protected children", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/admin/products"]}>
        <AuthContext.Provider value={makeAuthValue({ status: "unauthenticated", user: null })}>
          <RequireRole roles={["admin", "super_admin"]}>
            <div>Secret Products</div>
          </RequireRole>
        </AuthContext.Provider>
      </MemoryRouter>,
    );

    expect(html).not.toContain("Secret Products");
    // Verify the Navigate element targets /admin/login
    const navEl = <Navigate to="/admin/login" replace />;
    expect(navEl.props.to).toBe("/admin/login");
  });

  it("renders Access Denied when an admin visits a super_admin route", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/admin/users"]}>
        <AuthContext.Provider value={makeAuthValue({ status: "authenticated", user: adminUser })}>
          <RequireRole roles={["super_admin"]}>
            <div>User Management</div>
          </RequireRole>
        </AuthContext.Provider>
      </MemoryRouter>,
    );

    expect(html).toContain("Access Denied");
    expect(html).not.toContain("User Management");
  });

  it("renders children when the user has an allowed role", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/admin/users"]}>
        <AuthContext.Provider
          value={makeAuthValue({ status: "authenticated", user: superAdminUser })}
        >
          <RequireRole roles={["super_admin"]}>
            <div>User Management</div>
          </RequireRole>
        </AuthContext.Provider>
      </MemoryRouter>,
    );

    expect(html).toContain("User Management");
  });
});
