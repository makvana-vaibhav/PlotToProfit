import { useState } from "react";
import { CircleAlert } from "lucide-react";
import { put } from "../../lib/api.js";
import Field from "../../components/Field.jsx";

const TYPES = ["Row House", "Flat", "Shop", "Office"];

// Changes many units at once, e.g. the area of 40 flats or the wing of a whole row.
// Only what is filled in changes; everything left empty stays as each unit has it.
export default function EditUnitsForm({ projectId, units, onCancel, onSaved }) {
  const [form, setForm] = useState({ unitType: "", wing: "", floorNumber: "", areaSqFt: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (name) => (e) => { setForm({ ...form, [name]: e.target.value }); setError(""); };

  const names = units.map((u) => u.unitNumber);
  const shown = names.length > 6 ? `${names.slice(0, 5).join(", ")} and ${names.length - 5} more` : names.join(", ");
  const sold = units.filter((u) => u.status !== "Available").length;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.unitType && !form.wing.trim() && form.floorNumber === "" && form.areaSqFt === "") {
      setError("Fill in what to change: the type, wing, floor or area.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await put("/units/many", {
        projectId, unitIds: units.map((u) => u.unitId), unitType: form.unitType, wing: form.wing.trim(),
        floorNumber: form.floorNumber, areaSqFt: form.areaSqFt
      });
      onSaved(result.message);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form className="m-form" onSubmit={handleSubmit}>
      <p style={{ margin: 0 }}><b>{shown}</b></p>
      <p className="muted small" style={{ margin: 0 }}>
        Fill in only what should change. Empty boxes keep each unit as it is.
        {sold > 0 && ` ${sold} of them ${sold === 1 ? "is" : "are"} booked or sold: a new area changes their cost and profit too.`}
      </p>
      <Field label="Type" group>
        <div className="choice">
          <button type="button" aria-pressed={form.unitType === ""} onClick={() => setForm({ ...form, unitType: "" })}>Keep</button>
          {TYPES.map((t) => (
            <button key={t} type="button" aria-pressed={form.unitType === t} onClick={() => setForm({ ...form, unitType: t })}>{t}</button>
          ))}
        </div>
      </Field>
      <div className="form-grid">
        <Field label="Area (sq ft)" hint="Shares the common costs by size">
          <input name="areaSqFt" inputMode="decimal" value={form.areaSqFt} onChange={set("areaSqFt")} placeholder="Keep…" autoComplete="off" />
        </Field>
        <Field label="Wing and floor">
          <div style={{ display: "flex", gap: 8 }}>
            <input name="wing" aria-label="Wing" value={form.wing} onChange={set("wing")} placeholder="Wing…" maxLength={20} autoComplete="off" />
            <input name="floorNumber" aria-label="Floor" inputMode="numeric" value={form.floorNumber} onChange={set("floorNumber")} placeholder="Floor…" autoComplete="off" />
          </div>
        </Field>
      </div>
      {error && <div className="error-text" role="alert"><CircleAlert size={17} aria-hidden="true" />{error}</div>}
      <div className="form-actions">
        <span style={{ flex: 1 }} />
        <button type="button" className="btn btn-light" onClick={onCancel}>Cancel</button>
        <button className="btn" disabled={busy}>{busy ? "Saving…" : `Change ${units.length === 1 ? "1 unit" : units.length + " units"}`}</button>
      </div>
    </form>
  );
}
