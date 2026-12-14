// One form field: a label, the input itself (passed as children) and an optional hint.
//
//   <Field label="Project name" required>
//     <input value={form.projectName} onChange={...} />
//   </Field>
export default function Field({ label, required, hint, children }) {
  return (
    <label className="field">
      <span className="field-label">
        {label} {required && <span className="required">*</span>}
      </span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}
