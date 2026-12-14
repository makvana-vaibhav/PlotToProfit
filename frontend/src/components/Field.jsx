import { useId } from "react";

// One form field: a label, the input itself (passed as children) and an optional hint.
//
//   <Field label="Project name" required>
//     <input value={form.projectName} onChange={...} />
//   </Field>
//
// For a row of choice buttons use `group`: a <label> around buttons would make a click on the
// label text press the first button, so the group is named with aria-labelledby instead.
//
//   <Field label="Type" group>
//     <div className="choice">...buttons with aria-pressed...</div>
//   </Field>
export default function Field({ label, required, hint, group, children }) {
  const id = useId();
  const head = (
    <span className="field-label" id={group ? id : undefined}>
      {label} {required && <span className="required" aria-hidden="true">*</span>}
    </span>
  );
  if (group) {
    return (
      <div className="field" role="group" aria-labelledby={id}>
        {head}
        {children}
        {hint && <span className="field-hint">{hint}</span>}
      </div>
    );
  }
  return (
    <label className="field">
      {head}
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}
