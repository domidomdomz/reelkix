import type { AuthUser, UserRole } from "@reelkix/shared";
import type { ReactNode } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { useAuth, type AuthStatus } from "./AuthProvider";

export type RoleAccessDecision = "loading" | "redirect_login" | "forbidden" | "allow";

export function evaluateRoleAccess(
  status: AuthStatus,
  user: AuthUser | null,
  roles: readonly UserRole[],
): RoleAccessDecision {
  if (status === "loading") {
    return "loading";
  }
  if (status === "unauthenticated" || !user) {
    return "redirect_login";
  }
  if (!roles.includes(user.role)) {
    return "forbidden";
  }
  return "allow";
}

export interface RequireRoleProps {
  roles: readonly UserRole[];
  children: ReactNode;
}

export function RequireRole({ roles, children }: RequireRoleProps) {
  const { user, status } = useAuth();
  const location = useLocation();
  const decision = evaluateRoleAccess(status, user, roles);

  if (decision === "loading") {
    return (
      <div className="mx-auto max-w-6xl p-6">
        <p role="status" className="text-sm text-neutral-600">
          Checking session…
        </p>
      </div>
    );
  }

  if (decision === "redirect_login") {
    return <Navigate to="/admin/login" replace state={{ from: location }} />;
  }

  if (decision === "forbidden") {
    return (
      <section className="mx-auto max-w-lg space-y-4 p-6">
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-6">
          <h1 className="text-lg font-semibold text-rose-900">Access Denied</h1>
          <p className="mt-1 text-sm text-rose-700">
            You do not have permission to view this page.
          </p>
          <div className="mt-4">
            <Link
              to="/admin/quotations"
              className="inline-flex rounded-lg bg-neutral-900 px-3 py-2 text-sm font-medium text-white"
            >
              Back to Quotations
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return <>{children}</>;
}
