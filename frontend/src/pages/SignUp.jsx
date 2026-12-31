import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { CircleAlert } from "lucide-react";
import { post } from "../lib/api.js";
import { getUser, homePath, startSession } from "../lib/session.js";
import AuthLayout from "../components/AuthLayout.jsx";
import CodeField from "../components/CodeField.jsx";
import Field from "../components/Field.jsx";
import PasswordField from "../components/PasswordField.jsx";

// S29 Sign up, in two steps: the details, then the code sent to their email. A new builder goes straight
// to an empty dashboard and sees only their own projects.
// Accountants and supervisors don't sign up: their builder adds them under Users.
export default function SignUp() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ fullName: "", phoneNumber: "", email: "", password: "", again: "" });
  const [sent, setSent] = useState(false); // true = step 2, waiting for the code
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (name) => (e) => { setForm({ ...form, [name]: e.target.value }); setError(""); };

  // Already logged in? Go straight to your home page.
  const user = getUser();
  if (user) return <Navigate to={homePath(user.role)} replace />;

  const sendCode = () => post("/auth/signup/code", { email: form.email, phoneNumber: form.phoneNumber });

  async function handleDetails(e) {
    e.preventDefault(); // stop the browser from reloading the page
    if (form.password !== form.again) {
      setError("The two passwords are not the same.");
      e.target.elements.again.focus();
      return;
    }
    setBusy(true);
    setError("");
    try {
      await sendCode();
      setCode("");
      setSent(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleCode(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await post("/auth/signup", {
        fullName: form.fullName, phoneNumber: form.phoneNumber, email: form.email, password: form.password, code
      });
      startSession(r);
      navigate(homePath(r.role));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const errorLine = error && <div className="error-text" role="alert"><CircleAlert size={17} aria-hidden="true" />{error}</div>;

  if (sent) {
    return (
      <AuthLayout>
        <h1>Check your email</h1>
        <p className="muted">We sent a code to <b className="break">{form.email}</b>.</p>

        <form onSubmit={handleCode}>
          <CodeField email={form.email} value={code} onChange={(v) => { setCode(v); setError(""); }} onResend={sendCode} onError={setError} />
          {errorLine}
          <button className="btn btn-block" disabled={busy}>{busy ? "Creating…" : "Create account"}</button>
        </form>
        <p className="login-other">Wrong email? <button type="button" className="btn-link" onClick={() => { setSent(false); setError(""); }}>Change your details</button></p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <h1>Create your account</h1>
      <p className="muted">For builders. Your projects, costs and sales are private to you.</p>

      <form onSubmit={handleDetails}>
        <Field label="Your name" required>
          <input name="fullName" autoComplete="name" maxLength={100} value={form.fullName} onChange={set("fullName")} required />
        </Field>
        <Field label="Mobile number" required hint="You log in with this number">
          <input type="tel" name="phone" autoComplete="username" inputMode="numeric" maxLength={10} pattern="[0-9]{10}" title="10-digit mobile number"
            value={form.phoneNumber} onChange={set("phoneNumber")} placeholder="10-digit mobile…" spellCheck={false} required />
        </Field>
        <Field label="Email" required hint="We send a code to it, now and if you forget your password">
          <input type="email" name="email" autoComplete="email" maxLength={254} value={form.email} onChange={set("email")}
            placeholder="name@example.com…" spellCheck={false} autoCapitalize="none" required />
        </Field>
        <PasswordField label="Password" hint="At least 6 characters"
          name="password" autoComplete="new-password" minLength={6} value={form.password} onChange={set("password")} required />
        <PasswordField label="Password again"
          name="again" autoComplete="new-password" minLength={6} value={form.again} onChange={set("again")} required />
        {errorLine}
        <button className="btn btn-block" disabled={busy}>{busy ? "Sending the code…" : "Send code"}</button>
      </form>
      <p className="login-other">Have an account? <Link to="/login">Log in</Link></p>
      <p className="login-other muted small">Accountant or supervisor? You don't need to sign up. Ask your builder for your login.</p>
    </AuthLayout>
  );
}
