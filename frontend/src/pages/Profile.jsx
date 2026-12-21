import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { CircleAlert, LogOut, Mail, Phone } from "lucide-react";
import { get, post } from "../lib/api.js";
import { clearSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";
import { useToast } from "../components/Toast.jsx";
import EmailCard from "../components/EmailCard.jsx";
import PasswordField from "../components/PasswordField.jsx";
import Status from "../components/Status.jsx";

const EMPTY = { currentPassword: "", newPassword: "", confirmPassword: "" };

// S25 My profile: name, phone, email and project; add or change the email; change password. Same page for both roles.
export default function Profile() {
  const navigate = useNavigate();
  const toast = useToast();
  const { data: me, loading, error, reload } = useLoad(() => get("/auth/me"), []);

  const [form, setForm] = useState(EMPTY);
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (name) => (e) => { setForm({ ...form, [name]: e.target.value }); setFormError(""); };

  async function changePassword(e) {
    e.preventDefault();
    if (form.newPassword !== form.confirmPassword) {
      setFormError("The two new passwords are not the same. Type the new one again.");
      return;
    }
    setBusy(true);
    try {
      await post("/auth/change-password", { currentPassword: form.currentPassword, newPassword: form.newPassword });
      toast("Password changed.");
      setForm(EMPTY);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function logout() {
    clearSession();
    navigate("/login");
  }

  if (!me) return <Status loading={loading} error={error} />;

  return (
    <>
      <div className="page-head"><h1>My profile</h1></div>

      <div className="grid-2">
        {/* Read-only details. The builder changes these from the Users page. */}
        <div className="card">
          <h3>
            <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span className="avatar" aria-hidden="true">{me.fullName[0]}</span>{me.fullName}
            </span>
            <span className="muted small">{me.role}</span>
          </h3>
          <div className="details">
            <div><span>Mobile</span><span className="nowrap"><Phone size={14} aria-hidden="true" style={{ verticalAlign: -2, marginRight: 6 }} />{me.phoneNumber}</span></div>
            <div><span>Email</span><span className="break"><Mail size={14} aria-hidden="true" style={{ verticalAlign: -2, marginRight: 6 }} />{me.email || "Not added yet"}</span></div>
            {me.role === "Supervisor" && <div><span>Project</span>{me.projectName || "—"}</div>}
          </div>
          <button className="btn btn-danger" style={{ marginTop: 20 }} onClick={logout}><LogOut size={16} aria-hidden="true" />Log out</button>
        </div>

        <form className="card m-form" onSubmit={changePassword}>
          <h3>Change password</h3>
          {/* Lets a password manager tie the new password to this account */}
          <input type="text" name="username" autoComplete="username" value={me.phoneNumber} readOnly hidden />
          <PasswordField label="Current password"
            name="currentPassword" autoComplete="current-password" value={form.currentPassword} onChange={set("currentPassword")} required />
          <PasswordField label="New password" hint="At least 6 characters"
            name="newPassword" autoComplete="new-password" value={form.newPassword} onChange={set("newPassword")} minLength={6} required />
          <PasswordField label="New password again"
            name="confirmPassword" autoComplete="new-password" value={form.confirmPassword} onChange={set("confirmPassword")} required />
          {formError && <div className="error-text" role="alert"><CircleAlert size={17} aria-hidden="true" />{formError}</div>}
          <div className="form-actions"><button className="btn" disabled={busy}>{busy ? "Saving…" : "Change password"}</button></div>
        </form>

        <EmailCard email={me.email} onSaved={reload} />
      </div>
    </>
  );
}
