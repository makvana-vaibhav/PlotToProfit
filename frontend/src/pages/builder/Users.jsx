import { useState } from "react";
import { KeyRound, Plus, Trash2, UsersRound } from "lucide-react";
import { del, get, post, put } from "../../lib/api.js";
import { useAddParam } from "../../lib/filters.js";
import { plural, showDate } from "../../lib/format.js";
import { useLoad } from "../../lib/useLoad.js";
import { clickableRow } from "../../lib/rows.js";
import { useToast } from "../../components/Toast.jsx";
import Badge from "../../components/Badge.jsx";
import Choice from "../../components/Choice.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import Field from "../../components/Field.jsx";
import FormError from "../../components/FormError.jsx";
import PasswordField from "../../components/PasswordField.jsx";
import Modal from "../../components/Modal.jsx";
import Status from "../../components/Status.jsx";

// What each role is for, in the words shown when a login is added
const ROLES = [
  { role: "Supervisor", text: "Works on one project: marks attendance and records the material that comes. Never sees money." },
  { role: "Accountant", text: "Works on all your projects: enters purchases, expenses, wages and buyers' payments. Never sees profit." }
];

// Users: the logins of the builder's accountants and supervisors.
// Add, change, stop (deactivate) or reset a forgotten password.
export default function Users() {
  const [adding, setAdding] = useAddParam();
  const [editing, setEditing] = useState(null);
  const [resetting, setResetting] = useState(null);

  const { data, loading, error, reload } = useLoad(async () => {
    const [users, projects] = await Promise.all([get("/users"), get("/projects")]);
    return { users: users.filter((u) => u.role !== "Builder"), projects };
  }, []);

  if (!data) return <Status loading={loading} error={error} />;
  const { users, projects } = data;
  const done = () => { setAdding(false); setEditing(null); setResetting(null); reload(); };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Users</h1>
          <span className="sub">{plural(users.filter((u) => u.isActive).length, "person", "people")} can log in besides you</span>
        </div>
        <span className="spacer" />
        <button className="btn" onClick={() => setAdding(true)}><Plus size={16} aria-hidden="true" />Add user</button>
      </div>

      {users.length === 0 ? (
        <div className="card">
          <EmptyState icon={UsersRound} title="Only you so far"
            text="Give your accountant a login to enter the money, and each site supervisor one to mark attendance and material from their phone."
            action={<button className="btn" onClick={() => setAdding(true)}><Plus size={16} aria-hidden="true" />Add user</button>} />
        </div>
      ) : (
        <div className="table-wrap">
          <table className="stack">
            <thead><tr><th>Name</th><th>Works as</th><th>Mobile (login)</th><th>Project</th><th>Status</th><th>Added</th><th><span className="visually-hidden">Password</span></th></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.userId} {...clickableRow(() => setEditing(u))} tabIndex={-1}>
                  <td className="t-main"><button type="button" className="row-link" onClick={(ev) => { ev.stopPropagation(); setEditing(u); }}><span className="visually-hidden">Edit </span>{u.fullName}</button></td>
                  <td>{u.role}</td>
                  <td>{u.phoneNumber}</td>
                  <td>{u.role === "Accountant" ? "All projects" : u.projectName || <span className="muted">—</span>}</td>
                  <td className="t-amount no-sign"><Badge text={u.isActive ? "Active" : "Inactive"} /></td>
                  <td className="nowrap t-hide">{showDate(u.createdAt.slice(0, 10))}</td>
                  <td className="right t-side">
                    <button className="btn btn-light btn-sm" onClick={(e) => { e.stopPropagation(); setResetting(u); }}>
                      <KeyRound size={15} aria-hidden="true" />Reset password
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {(adding || editing) && (
        <Modal title={editing ? "Edit " + editing.fullName : "Add user"} onClose={() => { setAdding(false); setEditing(null); }}>
          <UserForm user={editing} projects={projects} onCancel={() => { setAdding(false); setEditing(null); }} onSaved={done} />
        </Modal>
      )}
      {resetting && (
        <Modal title={"New password for " + resetting.fullName} onClose={() => setResetting(null)}>
          <ResetForm user={resetting} onCancel={() => setResetting(null)} onSaved={done} />
        </Modal>
      )}
    </>
  );
}

function UserForm({ user, projects, onSaved, onCancel }) {
  const toast = useToast();
  const [form, setForm] = useState({
    role: user?.role || "Supervisor",
    fullName: user?.fullName || "",
    phoneNumber: user?.phoneNumber || "",
    password: "",
    projectId: user?.projectId || projects[0]?.projectId || "",
    isActive: user?.isActive ?? true
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (name) => (e) => { setForm({ ...form, [name]: e.target.value }); setError(""); };

  const supervisor = form.role === "Supervisor";
  const noProject = supervisor && projects.length === 0;

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    // Only a supervisor is tied to one project
    const body = { ...form, projectId: supervisor ? form.projectId : "" };
    try {
      if (user) await put("/users/" + user.userId, body);
      else await post("/users", body);
      toast(user ? `${form.fullName} saved.` : `${form.fullName} can now log in with ${form.phoneNumber}.`);
      onSaved();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm(`Delete ${user.fullName}'s login? This can't be undone.`)) return;
    try {
      await del("/users/" + user.userId);
      toast(`${user.fullName} deleted.`);
      onSaved();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <form className="m-form" onSubmit={handleSubmit}>
      <Field label="Works as" group hint={ROLES.find((r) => r.role === form.role)?.text}>
        <Choice>
          {ROLES.map((r) => <button key={r.role} type="button" aria-pressed={form.role === r.role} onClick={() => { setForm({ ...form, role: r.role }); setError(""); }}>{r.role}</button>)}
        </Choice>
      </Field>
      <Field label="Name" required>
        <input name="fullName" value={form.fullName} onChange={set("fullName")} maxLength={100} required autoComplete="off" />
      </Field>
      <div className="form-grid">
        <Field label="Mobile" required hint="They log in with this number">
          <input type="tel" name="phoneNumber" inputMode="numeric" value={form.phoneNumber} onChange={set("phoneNumber")} maxLength={10} pattern="[0-9]{10}" title="10-digit mobile number" required autoComplete="off" placeholder="10-digit mobile…" />
        </Field>
        {!user && (
          <PasswordField label="Password" hint="At least 6 characters; tell it to them"
            name="password" value={form.password} onChange={set("password")} minLength={6} required autoComplete="new-password" startShown />
        )}
      </div>
      {noProject && <p className="muted" style={{ margin: 0 }}>A supervisor needs a project to work on. Add a project first, or add an accountant.</p>}
      {supervisor && !noProject && (
        <Field label="Project" required hint="They see this project only">
          <select name="projectId" value={form.projectId} onChange={set("projectId")} required>
            {projects.map((p) => <option key={p.projectId} value={p.projectId}>{p.projectName}</option>)}
          </select>
        </Field>
      )}
      {user && (
        <label className="check">
          <input type="checkbox" name="isActive" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
          <span>Can log in <span className="muted small">(untick when they leave; they are logged out at once)</span></span>
        </label>
      )}
      <FormError>{error}</FormError>
      <div className="form-actions">
        {user && <button type="button" className="btn btn-danger" onClick={handleDelete}><Trash2 size={16} aria-hidden="true" />Delete</button>}
        <span style={{ flex: 1 }} />
        <button type="button" className="btn btn-light" onClick={onCancel}>Cancel</button>
        <button className="btn" disabled={busy || noProject}>{busy ? "Saving…" : user ? "Save" : `Add ${form.role.toLowerCase()}`}</button>
      </div>
    </form>
  );
}

function ResetForm({ user, onSaved, onCancel }) {
  const toast = useToast();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await put(`/users/${user.userId}/password`, { newPassword: password });
      toast(`Password changed for ${user.fullName}. Tell them the new one.`);
      onSaved();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form className="m-form" onSubmit={handleSubmit}>
      <PasswordField label="New password" hint="At least 6 characters. They can change it from their profile."
        name="newPassword" value={password} onChange={(e) => { setPassword(e.target.value); setError(""); }} minLength={6} required autoComplete="new-password" startShown />
      <FormError>{error}</FormError>
      <div className="form-actions">
        <span style={{ flex: 1 }} />
        <button type="button" className="btn btn-light" onClick={onCancel}>Cancel</button>
        <button className="btn" disabled={busy}>{busy ? "Saving…" : "Set password"}</button>
      </div>
    </form>
  );
}
