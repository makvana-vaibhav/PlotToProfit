import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { CircleAlert } from "lucide-react";
import { post } from "../lib/api.js";
import { getUser, homePath } from "../lib/session.js";
import AuthLayout from "../components/AuthLayout.jsx";
import CodeField from "../components/CodeField.jsx";
import Field from "../components/Field.jsx";
import PasswordField from "../components/PasswordField.jsx";
import { useToast } from "../components/Toast.jsx";

// S30 Forgot password, in two steps: the email, then the code sent to it and a new password.
// It never says whether an email has an account, so nobody can use it to find out.
export default function ForgotPassword() {
  const navigate = useNavigate();
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false); // true = step 2, waiting for the code
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Logged in already? The password can be changed on the Profile page.
  const user = getUser();
  if (user) return <Navigate to={homePath(user.role)} replace />;

  const sendCode = () => post("/auth/forgot-password/code", { email });

  async function run(e, work) {
    e.preventDefault(); // stop the browser from reloading the page
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const handleEmail = (e) => run(e, async () => {
    await sendCode();
    setCode("");
    setSent(true);
  });

  const handleReset = (e) => run(e, async () => {
    await post("/auth/forgot-password", { email, code, newPassword: password });
    toast("Password changed. Log in with the new one.");
    navigate("/login");
  });

  const errorLine = error && <div className="error-text" role="alert"><CircleAlert size={17} aria-hidden="true" />{error}</div>;

  if (sent) {
    return (
      <AuthLayout>
        <h1>Check your email</h1>
        <p className="muted">If <b className="break">{email}</b> has an account, we sent a code to it.</p>

        <form onSubmit={handleReset}>
          <CodeField email={email} value={code} onChange={(v) => { setCode(v); setError(""); }} onResend={sendCode} onError={setError} />
          <PasswordField label="New password" hint="At least 6 characters"
            name="newPassword" autoComplete="new-password" minLength={6} value={password}
            onChange={(e) => { setPassword(e.target.value); setError(""); }} required />
          {errorLine}
          <button className="btn btn-block" disabled={busy}>{busy ? "Saving…" : "Set new password"}</button>
        </form>
        <p className="login-other">Wrong email? <button type="button" className="btn-link" onClick={() => { setSent(false); setError(""); }}>Change it</button></p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <h1>Forgot your password?</h1>
      <p className="muted">We'll email you a code to set a new one.</p>

      <form onSubmit={handleEmail}>
        <Field label="Email" required hint="The one on your account">
          <input type="email" name="email" autoComplete="email" maxLength={254} value={email}
            onChange={(e) => { setEmail(e.target.value); setError(""); }}
            placeholder="name@example.com…" spellCheck={false} autoCapitalize="none" required />
        </Field>
        {errorLine}
        <button className="btn btn-block" disabled={busy}>{busy ? "Sending the code…" : "Send code"}</button>
      </form>
      <p className="login-other"><Link to="/login">Back to log in</Link></p>
      <p className="login-other muted small">Supervisor without an email? Your builder can set a new password for you.</p>
    </AuthLayout>
  );
}
