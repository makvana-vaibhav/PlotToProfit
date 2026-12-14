import { useState } from "react";
import { CircleAlert, Trash2 } from "lucide-react";
import { del, post, put } from "../../lib/api.js";
import { useToast } from "../../components/Toast.jsx";
import Field from "../../components/Field.jsx";

// Skills from the data dictionary, offered while typing (another skill can be typed too).
export const SKILLS = ["Mason", "Labourer", "Carpenter", "Plumber", "Electrician", "Tile Fitter", "POP Worker", "Painter"];

// Add or edit a worker (worker = null to add). A worker with attendance can't be deleted:
// untick "Working now" instead, and they leave the attendance sheet but keep their history.
export default function WorkerForm({ worker, onSaved, onDeleted, onCancel }) {
  const toast = useToast();
  const [form, setForm] = useState({
    fullName: worker?.fullName || "",
    phoneNumber: worker?.phoneNumber || "",
    skill: worker?.skill || "Labourer",
    dailyWage: worker?.dailyWage ?? "",
    isActive: worker?.isActive ?? true
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (name) => (e) => { setForm({ ...form, [name]: e.target.value }); setError(""); };

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const result = worker ? await put("/workers/" + worker.workerId, form) : await post("/workers", form);
      toast(worker ? `${form.fullName} saved.` : `${form.fullName} added.`);
      onSaved(worker ? worker.workerId : result.id);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm(`Delete ${worker.fullName}? This can't be undone.`)) return;
    try {
      await del("/workers/" + worker.workerId);
      toast(`${worker.fullName} deleted.`);
      onDeleted();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <form className="m-form" onSubmit={handleSubmit}>
      <div className="form-grid">
        <Field label="Name" required>
          <input name="fullName" value={form.fullName} onChange={set("fullName")} maxLength={100} required autoComplete="off" />
        </Field>
        <Field label="Mobile">
          <input type="tel" name="phoneNumber" inputMode="tel" value={form.phoneNumber} onChange={set("phoneNumber")} maxLength={15} autoComplete="off" />
        </Field>
        <Field label="Skill" required>
          <input name="skill" list="skills" value={form.skill} onChange={set("skill")} maxLength={30} required autoComplete="off" />
          <datalist id="skills">{SKILLS.map((s) => <option key={s} value={s} />)}</datalist>
        </Field>
        <Field label="Daily wage (₹)" required hint="Half day earns half. A new wage counts from the next day marked.">
          <input name="dailyWage" inputMode="decimal" value={form.dailyWage} onChange={set("dailyWage")} required autoComplete="off" />
        </Field>
      </div>
      {worker && (
        <label className="check">
          <input type="checkbox" name="isActive" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
          <span>Working now <span className="muted small">(shown on the attendance sheet)</span></span>
        </label>
      )}
      {error && <div className="error-text" role="alert"><CircleAlert size={17} aria-hidden="true" />{error}</div>}
      <div className="form-actions">
        {worker && <button type="button" className="btn btn-danger" onClick={handleDelete}><Trash2 size={16} aria-hidden="true" />Delete</button>}
        <span style={{ flex: 1 }} />
        <button type="button" className="btn btn-light" onClick={onCancel}>Cancel</button>
        <button className="btn" disabled={busy}>{busy ? "Saving…" : worker ? "Save worker" : "Add worker"}</button>
      </div>
    </form>
  );
}
