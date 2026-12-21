import { useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";

// A password box with an eye button that shows or hides what was typed.
// Everything except label, hint and startShown goes to the <input> itself.
//
//   <PasswordField label="Password" name="password" value={...} onChange={...} required />
//
// startShown: open with the password visible, for a password the builder makes for a supervisor.
export default function PasswordField({ label, hint, required, startShown = false, ...input }) {
  const id = useId();
  const [shown, setShown] = useState(startShown);
  const action = shown ? "Hide password" : "Show password";

  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label} {required && <span className="required" aria-hidden="true">*</span>}
      </label>
      <div className="password-box">
        <input {...input} id={id} type={shown ? "text" : "password"} required={required} spellCheck={false}
          autoCapitalize="none" aria-describedby={hint ? id + "-hint" : undefined} />
        {/* type="button", so it never submits the form */}
        <button type="button" onClick={() => setShown(!shown)} aria-label={action} title={action} aria-controls={id}>
          {shown ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
        </button>
      </div>
      {hint && <span className="field-hint" id={id + "-hint"}>{hint}</span>}
    </div>
  );
}
