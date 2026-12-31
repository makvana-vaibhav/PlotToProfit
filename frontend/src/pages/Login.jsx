import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { CircleAlert } from "lucide-react";
import { post } from "../lib/api.js";
import { getUser, homePath, startSession } from "../lib/session.js";
import AuthLayout from "../components/AuthLayout.jsx";
import Field from "../components/Field.jsx";
import PasswordField from "../components/PasswordField.jsx";

// S2 Login. A builder without an account goes to Sign up (S29); the logins of accountants
// and supervisors are made by their builder.
export default function Login() {
  const navigate = useNavigate();
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Already logged in? Go straight to your home page.
  const user = getUser();
  if (user) return <Navigate to={homePath(user.role)} replace />;

  async function handleSubmit(e) {
    e.preventDefault(); // stop the browser from reloading the page
    setBusy(true);
    setError("");
    try {
      const r = await post("/auth/login", { phoneNumber, password });
      startSession(r);
      navigate(homePath(r.role));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout>
      <h1>Log in</h1>
      <p className="muted">Use the mobile number your account was made with.</p>

      <form onSubmit={handleSubmit}>
        <Field label="Mobile number">
          <input type="tel" name="phone" autoComplete="username" inputMode="numeric" maxLength={15} value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)} placeholder="10-digit mobile…" spellCheck={false} required />
        </Field>
        <PasswordField label="Password"
          name="password" autoComplete="current-password" value={password}
          onChange={(e) => setPassword(e.target.value)} required />
        {error && <div className="error-text" role="alert"><CircleAlert size={17} aria-hidden="true" />{error}</div>}
        <button className="btn btn-block" disabled={busy}>{busy ? "Logging in…" : "Log in"}</button>
      </form>
      <p className="login-other"><Link to="/forgot-password">Forgot your password?</Link></p>
      <p className="login-other">New builder? <Link to="/signup">Create an account</Link></p>
    </AuthLayout>
  );
}
