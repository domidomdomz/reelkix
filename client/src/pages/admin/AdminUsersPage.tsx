import { USER_ROLES, type AdminUser, type UserRole } from "@reelkix/shared";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "../../auth/AuthProvider";
import { AdminLayout } from "../../components/AdminLayout";
import { createAdminUser, fetchAdminUsers, updateAdminUser } from "../../lib/admin-api";

export function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("admin");
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchAdminUsers(controller.signal)
      .then((response) => {
        if (controller.signal.aborted) return;
        setUsers(response.items);
        setError(null);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : "Failed to load users");
        setLoading(false);
      });

    return () => controller.abort();
  }, []);

  async function handleCreateUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFeedback(null);
    setCreating(true);

    try {
      const created = await createAdminUser({ email, password, role });
      setUsers((prev) => [created, ...prev]);
      setEmail("");
      setPassword("");
      setRole("admin");
      setFeedback(`Created ${created.role} account for ${created.email}.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to create user");
    } finally {
      setCreating(false);
    }
  }

  async function handleRoleChange(target: AdminUser, nextRole: UserRole) {
    if (nextRole === target.role) return;
    setBusyUserId(target.id);
    setError(null);
    setFeedback(null);

    try {
      const updated = await updateAdminUser(target.id, { role: nextRole });
      setUsers((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setFeedback(`Updated role for ${updated.email} to ${updated.role}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update role");
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleToggleActive(target: AdminUser) {
    setBusyUserId(target.id);
    setError(null);
    setFeedback(null);

    try {
      const updated = await updateAdminUser(target.id, { isActive: !target.isActive });
      setUsers((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setFeedback(
        `${updated.email} is now ${updated.isActive ? "active" : "deactivated"}.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update user status");
    } finally {
      setBusyUserId(null);
    }
  }

  return (
    <AdminLayout
      title="Admin Users"
      description="Create and manage admin and super_admin accounts."
    >
      <section className="rounded-xl border border-neutral-200 bg-white p-4">
        <h2 className="text-base font-semibold text-neutral-900">Create Account</h2>
        <form onSubmit={handleCreateUser} className="mt-3 grid gap-3 md:grid-cols-4">
          <div>
            <label htmlFor="new-user-email" className="block text-xs font-medium text-neutral-700">
              Email
            </label>
            <input
              id="new-user-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="staff@reelkix.com"
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="new-user-password"
              className="block text-xs font-medium text-neutral-700"
            >
              Temporary Password
            </label>
            <input
              id="new-user-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min 8 characters"
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="new-user-role" className="block text-xs font-medium text-neutral-700">
              Role
            </label>
            <select
              id="new-user-role"
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            >
              {USER_ROLES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={creating}
              className="w-full rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
            >
              {creating ? "Creating…" : "Create User"}
            </button>
          </div>
        </form>

        {formError && (
          <p role="alert" className="mt-3 text-sm text-rose-700">
            {formError}
          </p>
        )}
      </section>

      {feedback && (
        <p
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
        >
          {feedback}
        </p>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
        >
          {error}
        </p>
      )}

      {loading ? (
        <p role="status" className="text-sm text-neutral-600">
          Loading users…
        </p>
      ) : users.length === 0 ? (
        <p className="text-sm text-neutral-600">No admin users found.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white">
          <table className="min-w-full divide-y divide-neutral-200 text-left text-sm">
            <thead className="bg-neutral-50 text-xs font-semibold uppercase text-neutral-600">
              <tr>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Created</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {users.map((item) => {
                const isSelf = currentUser?.id === item.id;
                const isBusy = busyUserId === item.id;

                return (
                  <tr key={item.id}>
                    <td className="px-4 py-3 font-medium text-neutral-900">
                      {item.email}
                      {isSelf && (
                        <span className="ml-2 rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-normal text-neutral-600">
                          You
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`Role for ${item.email}`}
                        value={item.role}
                        disabled={isBusy}
                        onChange={(e) => handleRoleChange(item, e.target.value as UserRole)}
                        className="rounded-lg border border-neutral-300 px-2 py-1 text-xs"
                      >
                        {USER_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          item.isActive
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-neutral-200 text-neutral-700"
                        }`}
                      >
                        {item.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-neutral-600">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        disabled={isBusy || (isSelf && item.isActive)}
                        title={
                          isSelf && item.isActive
                            ? "You cannot deactivate your own account"
                            : undefined
                        }
                        onClick={() => handleToggleActive(item)}
                        className="rounded-lg border border-neutral-300 px-3 py-1 text-xs font-medium text-neutral-800 hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {item.isActive ? "Deactivate" : "Activate"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </AdminLayout>
  );
}
