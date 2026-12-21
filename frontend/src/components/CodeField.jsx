import { useEffect, useRef, useState } from "react";
import Field from "./Field.jsx";

const WAIT = 60; // the API sends one code a minute to the same address

// The box for the 6-digit code from an email, with "Send a new code" under it.
//
//   <CodeField email={email} value={code} onChange={setCode} onResend={sendCode} />
//
// onResend sends another code; if it throws, its message is shown by onError.
export default function CodeField({ email, value, onChange, onResend, onError }) {
  const [left, setLeft] = useState(WAIT);
  const [sending, setSending] = useState(false);
  const box = useRef(null);

  // The person has just pressed a button to get here, so put the cursor in the box.
  useEffect(() => { box.current?.focus(); }, []);

  // Counts down one second at a time until a new code can be asked for.
  useEffect(() => {
    if (left === 0) return;
    const timer = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);

  async function resend() {
    setSending(true);
    try {
      await onResend();
      onChange("");
      setLeft(WAIT);
      box.current?.focus();
    } catch (err) {
      onError(err.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="code-field">
      <Field label="Code from the email" required hint="6 digits. It works for 10 minutes. Not there? Look in spam.">
        <input ref={box} name="code" className="code-input" inputMode="numeric" autoComplete="one-time-code"
          maxLength={6} pattern="[0-9]{6}" title="The 6-digit code from the email" spellCheck={false}
          value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))} required />
      </Field>
      {left > 0
        ? <span className="muted small">You can ask for a new code in {left}&nbsp;s</span>
        : <button type="button" className="btn-link small" onClick={resend} disabled={sending}
            aria-label={"Send a new code to " + email}>{sending ? "Sending…" : "Send a new code"}</button>}
    </div>
  );
}
