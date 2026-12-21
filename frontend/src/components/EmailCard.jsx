import { useState } from "react";
import { CircleAlert } from "lucide-react";
import { post } from "../lib/api.js";
import CodeField from "./CodeField.jsx";
import Field from "./Field.jsx";
import PasswordField from "./PasswordField.jsx";
import { useToast } from "./Toast.jsx";

// Profile: add or change your own email. A code goes to the new address first, so a mistyped one is never saved.
// The password is asked for because whoever has the email can reset the password.
export default function EmailCard({ email: current, onSaved }) {
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [sent, setSent] = useState(false); // true = step 2, waiting for the code
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const sendCode = () => post("/auth/my-email/code", { email, currentPassword: password });

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (!sent) {
        await sendCode();
        setCode("");
        setSent(true);
      } else {
        await post("/auth/my-email", { email, code });
        toast("Email saved.");
        setSent(false);
        setEmail("");
        setPassword("");
        onSaved();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card m-form" onSubmit={handleSubmit}>
      <h3>{current ? "Change email" : "Add your email"}</h3>
      <p className="muted small">{sent
        ? <>We sent a code to <b className="break">{email}</b>.</>
        : current ? "We send a code to the new address first." : "You need one to set a new password if you forget yours."}</p>
      {sent
        ? <CodeField email={email} value={code} onChange={(v) => { setCode(v); setError(""); }} onResend={sendCode} onError={setError} />
        : <>
            <Field label={current ? "New email" : "Email"} required>
              <input type="email" name="email" autoComplete="email" maxLength={254} value={email}
                onChange={(e) => { setEmail(e.target.value); setError(""); }}
                placeholder="name@example.com…" spellCheck={false} autoCapitalize="none" required />
            </Field>
            <PasswordField label="Your password" name="emailPassword" autoComplete="current-password" value={password}
              onChange={(e) => { setPassword(e.target.value); setError(""); }} required />
          </>}
      {error && <div className="error-text" role="alert"><CircleAlert size={17} aria-hidden="true" />{error}</div>}
      <div className="form-actions">
        {sent && <button type="button" className="btn btn-light" onClick={() => { setSent(false); setError(""); }}>Back</button>}
        <button className="btn" disabled={busy}>{busy ? "Please wait…" : sent ? "Save email" : "Send code"}</button>
      </div>
    </form>
  );
}
