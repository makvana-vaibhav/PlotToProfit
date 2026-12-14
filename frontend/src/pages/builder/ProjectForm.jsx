import { useState } from "react";
import { CircleAlert, Trash2 } from "lucide-react";
import { del, post, put } from "../../lib/api.js";
import { inWords, money } from "../../lib/format.js";
import { useToast } from "../../components/Toast.jsx";
import Field from "../../components/Field.jsx";

export const PROJECT_TYPES = ["Row Houses", "Apartments", "Mixed"];
export const PROJECT_STATUSES = ["Planning", "Under Construction", "Completed"];

// Add or edit a project together with its land (S4). project = null to add a new one.
// onSaved(id) gets the project's id; onDeleted is called after a delete.
export default function ProjectForm({ project, onSaved, onDeleted, onCancel }) {
  const toast = useToast();
  const [form, setForm] = useState({
    projectName: project?.projectName || "",
    projectType: project?.projectType || "Row Houses",
    location: project?.location || "",
    status: project?.status || "Planning",
    startDate: project?.startDate || "",
    landOwnerName: project?.landOwnerName || "",
    landAreaSqYd: project?.landAreaSqYd ?? "",
    landPrice: project?.landPrice ?? "",
    landPurchaseDate: project?.landPurchaseDate || ""
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (name) => (e) => { setForm({ ...form, [name]: e.target.value }); setError(""); };
  const pick = (name, value) => setForm({ ...form, [name]: value });

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const result = project ? await put("/projects/" + project.projectId, form) : await post("/projects", form);
      toast(project ? "Project saved." : "Project added.");
      onSaved(project ? project.projectId : result.id);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm(`Delete ${project.projectName}? This can't be undone.`)) return;
    try {
      await del("/projects/" + project.projectId);
      toast("Project deleted.");
      onDeleted();
    } catch (err) {
      setError(err.message);
    }
  }

  const price = Number(form.landPrice);
  const area = Number(form.landAreaSqYd);

  return (
    <form className="m-form" onSubmit={handleSubmit}>
      <Field label="Project name" required>
        <input name="projectName" value={form.projectName} onChange={set("projectName")} maxLength={150} required autoComplete="off" placeholder="e.g. Shivam Row Houses…" />
      </Field>
      <Field label="Type">
        <div className="choice" role="group" aria-label="Type">
          {PROJECT_TYPES.map((t) => (
            <button key={t} type="button" aria-pressed={form.projectType === t} onClick={() => pick("projectType", t)}>{t}</button>
          ))}
        </div>
      </Field>
      <div className="form-grid">
        <Field label="Location">
          <input name="location" value={form.location} onChange={set("location")} maxLength={200} autoComplete="off" placeholder="e.g. Kalawad Road, Rajkot…" />
        </Field>
        <Field label="Start date">
          <input type="date" name="startDate" value={form.startDate} onChange={set("startDate")} />
        </Field>
      </div>
      {project && (
        <Field label="Status">
          <div className="choice" role="group" aria-label="Status">
            {PROJECT_STATUSES.map((s) => (
              <button key={s} type="button" aria-pressed={form.status === s} onClick={() => pick("status", s)}>{s}</button>
            ))}
          </div>
        </Field>
      )}

      <h4 className="form-section">Land</h4>
      <div className="form-grid">
        <Field label="Land price (₹)" required hint="Shared by all units, by their size">
          <input name="landPrice" inputMode="decimal" value={form.landPrice} onChange={set("landPrice")} required autoComplete="off" />
        </Field>
        <Field label="Area (sq yd)">
          <input name="landAreaSqYd" inputMode="decimal" value={form.landAreaSqYd} onChange={set("landAreaSqYd")} autoComplete="off" />
        </Field>
        <Field label="Bought from">
          <input name="landOwnerName" value={form.landOwnerName} onChange={set("landOwnerName")} maxLength={150} autoComplete="off" />
        </Field>
        <Field label="Bought on">
          <input type="date" name="landPurchaseDate" value={form.landPurchaseDate} onChange={set("landPurchaseDate")} />
        </Field>
      </div>
      {price > 0 && (
        <div className="live-result" aria-live="polite">
          <span><b>{money(price)}</b> <span className="muted">{inWords(price)}</span></span>
          {area > 0 && <span className="muted">{money(Math.round(price / area))} per sq yd</span>}
        </div>
      )}

      {error && <div className="error-text" role="alert"><CircleAlert size={17} aria-hidden="true" />{error}</div>}
      <div className="form-actions">
        {project && <button type="button" className="btn btn-danger" onClick={handleDelete}><Trash2 size={16} aria-hidden="true" />Delete</button>}
        <span style={{ flex: 1 }} />
        <button type="button" className="btn btn-light" onClick={onCancel}>Cancel</button>
        <button className="btn" disabled={busy}>{busy ? "Saving…" : project ? "Save project" : "Add project"}</button>
      </div>
    </form>
  );
}
