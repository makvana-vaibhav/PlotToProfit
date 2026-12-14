import { useState } from "react";
import { CircleAlert, Trash2 } from "lucide-react";
import { del, post, put } from "../../lib/api.js";
import { useToast } from "../../components/Toast.jsx";
import Field from "../../components/Field.jsx";

export const UNIT_TYPES = ["Row House", "Flat", "Shop"];

// Add one unit, or edit / delete one (unit = null to add). Many units at once: AddUnitsForm.
export default function UnitForm({ projectId, unit, onSaved, onDeleted, onCancel }) {
  const toast = useToast();
  const [form, setForm] = useState({
    unitNumber: unit?.unitNumber || "",
    unitType: unit?.unitType || "Row House",
    wing: unit?.wing || "",
    floorNumber: unit?.floorNumber ?? "",
    areaSqFt: unit?.areaSqFt ?? ""
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (name) => (e) => { setForm({ ...form, [name]: e.target.value }); setError(""); };
  const rowHouse = form.unitType === "Row House";

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    // A row house has no wing or floor
    const body = { ...form, projectId, wing: rowHouse ? "" : form.wing, floorNumber: rowHouse ? "" : form.floorNumber };
    try {
      if (unit) await put("/units/" + unit.unitId, body);
      else await post("/units", body);
      toast(unit ? "Unit saved." : `${form.unitNumber} added.`);
      onSaved();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm(`Delete ${unit.unitNumber}? This can't be undone.`)) return;
    try {
      await del("/units/" + unit.unitId);
      toast(`${unit.unitNumber} deleted.`);
      onDeleted();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <form className="m-form" onSubmit={handleSubmit}>
      <Field label="Type">
        <div className="choice" role="group" aria-label="Type">
          {UNIT_TYPES.map((t) => (
            <button key={t} type="button" aria-pressed={form.unitType === t} onClick={() => setForm({ ...form, unitType: t })}>{t}</button>
          ))}
        </div>
      </Field>
      <div className="form-grid">
        <Field label="Unit number" required>
          <input name="unitNumber" value={form.unitNumber} onChange={set("unitNumber")} maxLength={20} required autoComplete="off" spellCheck={false} placeholder="e.g. RH-21…" />
        </Field>
        <Field label="Area (sq ft)" required hint="Shares the common costs by size">
          <input name="areaSqFt" inputMode="decimal" value={form.areaSqFt} onChange={set("areaSqFt")} required autoComplete="off" />
        </Field>
        {!rowHouse && (
          <>
            <Field label="Wing">
              <input name="wing" value={form.wing} onChange={set("wing")} maxLength={20} autoComplete="off" />
            </Field>
            <Field label="Floor">
              <input name="floorNumber" inputMode="numeric" value={form.floorNumber} onChange={set("floorNumber")} autoComplete="off" />
            </Field>
          </>
        )}
      </div>
      {error && <div className="error-text" role="alert"><CircleAlert size={17} aria-hidden="true" />{error}</div>}
      <div className="form-actions">
        {unit && <button type="button" className="btn btn-danger" onClick={handleDelete}><Trash2 size={16} aria-hidden="true" />Delete</button>}
        <span style={{ flex: 1 }} />
        <button type="button" className="btn btn-light" onClick={onCancel}>Cancel</button>
        <button className="btn" disabled={busy}>{busy ? "Saving…" : unit ? "Save unit" : "Add unit"}</button>
      </div>
    </form>
  );
}
