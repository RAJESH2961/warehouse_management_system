import { useState, type FormEvent } from "react";
import { UserPlus, KeyRound } from "lucide-react";
import { api, post } from "../services/api";
import { usePolling } from "../hooks/usePolling";
import type { User } from "../types";
import { Button } from "../components/ui/button";
import { Modal } from "../components/ui/Modal";
import { ErrorNotice, Loading, PageHeading } from "../components/ui/common";
const fetchUsers = () => api<User[]>("/api/users/");
export function Users() {
  const { data, error, loading, refresh } = usePolling(fetchUsers);
  const [mode, setMode] = useState<"create" | "reset" | "deactivate" | null>(
    null,
  );
  const [selected, setSelected] = useState<User | null>(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  async function update(user: User, changes: Partial<User>) {
    setBusy(true);
    setFormError("");
    try {
      await api(`/api/users/${user.id}/`, {
        method: "PATCH",
        body: JSON.stringify(changes),
      });
      setMode(null);
      setNotice("Account updated successfully.");
      await refresh();
    } catch (reason) {
      setFormError(reason instanceof Error ? reason.message : "Update failed.");
    } finally {
      setBusy(false);
    }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setFormError("");
    const values = Object.fromEntries(new FormData(event.currentTarget));
    try {
      await post(
        mode === "create"
          ? "/api/users/"
          : `/api/users/${selected?.id}/reset-password/`,
        values,
      );
      setMode(null);
      setNotice(
        mode === "create"
          ? "User created successfully."
          : "Password reset successfully.",
      );
      await refresh();
    } catch (reason) {
      setFormError(
        reason instanceof Error ? reason.message : "Request failed.",
      );
    } finally {
      setBusy(false);
    }
  }
  function open(next: typeof mode, user: User | null = null) {
    setMode(next);
    setSelected(user);
    setFormError("");
    setNotice("");
  }
  return (
    <>
      <PageHeading
        eyebrow="ACCESS & SECURITY"
        title="User management"
        description="Manage your team’s accounts, roles, and access to the warehouse."
        action={
          <Button onClick={() => open("create")}>
            <UserPlus size={17} />
            Create user
          </Button>
        }
      />
      <ErrorNotice message={error} />
      {!mode && <ErrorNotice message={formError} />}{" "}
      {notice && (
        <div role="status" className="notice success">
          {notice}
        </div>
      )}
      {loading ? (
        <Loading />
      ) : (
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Team members</h2>
              <p>Administrators can assign auditor and technician access.</p>
            </div>
            <span className="subtle-badge">{data?.length || 0} users</span>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Username</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Account actions</th>
                </tr>
              </thead>
              <tbody>
                {data?.map((user) => (
                  <tr key={user.id}>
                    <td className="font-semibold">{user.username}</td>
                    <td>
                      {user.role === "ADMIN" ? (
                        <span className="subtle-badge">ADMIN</span>
                      ) : (
                        <select
                          aria-label={`Role for ${user.username}`}
                          value={user.role}
                          disabled={busy}
                          onChange={(event) =>
                            void update(user, {
                              role: event.target.value as User["role"],
                            })
                          }
                        >
                          <option>AUDITOR</option>
                          <option>TECHNICIAN</option>
                        </select>
                      )}
                    </td>
                    <td>
                      <span
                        className={
                          user.is_active ? "status-badge" : "subtle-badge"
                        }
                      >
                        {user.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() => open("reset", user)}
                        >
                          <KeyRound size={13} />
                          Reset password
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() =>
                            user.is_active
                              ? open("deactivate", user)
                              : void update(user, { is_active: true })
                          }
                        >
                          {user.is_active ? "Deactivate" : "Activate"}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {mode && (
        <Modal
          title={
            mode === "create"
              ? "Create user"
              : mode === "reset"
                ? "Reset password"
                : "Deactivate account"
          }
          description={
            mode === "create"
              ? "Add a new team member with a secure password."
              : `Manage account: ${selected?.username}`
          }
          onClose={() => {
            if (!busy) setMode(null);
          }}
        >
          <ErrorNotice message={formError} />
          {mode === "deactivate" ? (
            <>
              <p className="text-sm text-slate-500">
                This user will no longer be able to access the warehouse. You
                can reactivate the account later.
              </p>
              <div className="modal-actions">
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => setMode(null)}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  disabled={busy}
                  onClick={() =>
                    selected && void update(selected, { is_active: false })
                  }
                >
                  {busy ? "Updating…" : "Confirm deactivation"}
                </Button>
              </div>
            </>
          ) : (
            <form onSubmit={submit}>
              {mode === "create" && (
                <>
                  <label>
                    Username
                    <input
                      name="username"
                      required
                      maxLength={150}
                      autoComplete="off"
                    />
                  </label>
                  <label>
                    Role
                    <select name="role">
                      <option>TECHNICIAN</option>
                      <option>AUDITOR</option>
                    </select>
                  </label>
                </>
              )}
              <label>
                {mode === "reset" ? "New password" : "Password"}
                <input
                  name="password"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                />
              </label>
              <p className="text-xs text-slate-400">
                Use at least 8 characters. Avoid common or entirely numeric
                passwords.
              </p>
              <div className="modal-actions">
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => setMode(null)}
                >
                  Cancel
                </Button>
                <Button disabled={busy}>
                  {busy
                    ? "Saving…"
                    : mode === "create"
                      ? "Create account"
                      : "Set password"}
                </Button>
              </div>
            </form>
          )}
        </Modal>
      )}
    </>
  );
}
