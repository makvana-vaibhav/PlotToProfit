import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { CircleAlert } from "lucide-react";
import { post } from "../lib/api.js";
import { getUser, homePath, startSession } from "../lib/session.js";
import AuthLayout from "../components/AuthLayout.jsx";
import Field from "../components/Field.jsx";
import PasswordField from "../components/PasswordField.jsx";

// S29 Sign up: a new builder makes their own account and goes straight to an empty dashboard.
// Each builder sees only their own projects. Supervisors don't sign up: their builder adds them under Users.
export default function SignUp() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ fullName: "", phoneNumber: "", password: "", again: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (name) => (e) => { setForm({ ...form, [name]: e.target.value }); setError(""); };

  // Already logged in? Go straight to your home page.
  const user = getUser();
  if (user) return <Navigate to={homePath(user.role)} replace />;

  async function handleSubmit(e) {
    e.preventDefault(); // stop the browser from reloading the page
    if (form.password !== form.again) {
      setError("The two passwords are not the same.");
      e.target.elements.again.focus();
      return;
    }
    setBusy(true);
    setError("");
    try {
      const r = await post("/auth/signup", { fullName: form.fullName, phoneNumber: form.phoneNumber, password: form.password });
      startSession(r);
      navigate(homePath(r.role));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <AuthLayout>
      <h1>Create your account</h1>
      <p className="muted">For builders. Your projects, costs and sales are private to you.</p>

      <form onSubmit={handleSubmit}>
        <Field label="Your name" required>
          <input name="fullName" autoComplete="name" maxLength={100} value={form.fullName} onChange={set("fullName")} required />
        </Field>
        <Field label="Mobile number" required hint="You log in with this number">
          <input type="tel" name="phone" autoComplete="username" inputMode="numeric" maxLength={10} pattern="[0-9]{10}" title="10-digit mobile number"
            value={form.phoneNumber} onChange={set("phoneNumber")} placeholder="10-digit mobile…" spellCheck={false} required />
        </Field>
        <PasswordField label="Password" hint="At least 6 characters"
          name="password" autoComplete="new-password" minLength={6} value={form.password} onChange={set("password")} required />
        <PasswordField label="Password again"
          name="again" autoComplete="new-password" minLength={6} value={form.again} onChange={set("again")} required />
        {error && <div className="error-text" role="alert"><CircleAlert size={17} aria-hidden="true" />{error}</div>}
        <button className="btn btn-block" disabled={busy}>{busy ? "Creating…" : "Create account"}</button>
      </form>
      <p className="login-other">Have an account? <Link to="/login">Log in</Link></p>
      <p className="login-other muted small">Supervisor? You don't need to sign up. Ask your builder for your login.</p>
    </AuthLayout>
  );
}
