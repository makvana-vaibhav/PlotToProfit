import { useState } from "react";
import { put } from "../../../lib/api.js";
import { UNIT_TYPES } from "../../../lib/building.js";
import { plural } from "../../../lib/format.js";
import ConfigurationInput from "../../../components/ConfigurationInput.jsx";
import Field from "../../../components/Field.jsx";
import FormError from "../../../components/FormError.jsx";

// Changes many units at once, e.g. the asking price of a whole floor.
// Only what is filled in changes; everything left empty stays as each unit has it.
//   hasFloors - false when a row house is among them: a row house has no floor to change
export default function EditUnitsForm({ projectId, units, hasFloors, onCancel, onSaved }) {
  const [form, setForm] = useState({ unitType: "", configuration: "", floorNumber: "", areaSqFt: "", askingPrice: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (name) => (e) => { setForm({ ...form, [name]: e.target.value }); setError(""); };

  const names = units.map((u) => u.unitNumber);
  const shown = names.length > 6 ? `${names.slice(0, 5).join(", ")} and ${names.length - 5} more` : names.join(", ");
  const taken = units.filter((u) => u.status !== "Available").length;

  async function handleSubmit(e) {
    e.preventDefault();
    if (Object.values(form).every((v) => v.trim() === "")) {
      setError("Fill in what to change, for example the asking price.");
      return;
    }
    setBusy(true);
    try {
      const result = await put("/units/many", { projectId, unitIds: units.map((u) => u.unitId), ...form, configuration: form.configuration.trim() });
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
        {taken > 0 && ` ${taken} of them ${taken === 1 ? "is" : "are"} booked or sold: a new area changes their cost and profit too.`}
      </p>
      <div className="form-grid">
        <Field label="Asking price (₹)">
          <input name="askingPrice" inputMode="decimal" value={form.askingPrice} onChange={set("askingPrice")} placeholder="Keep…" autoComplete="off" />
        </Field>
        <Field label="Area (sq ft)">
          <input name="areaSqFt" inputMode="decimal" value={form.areaSqFt} onChange={set("areaSqFt")} placeholder="Keep…" autoComplete="off" />
        </Field>
        <Field label="Kind">
          <select name="unitType" value={form.unitType} onChange={set("unitType")}>
            <option value="">Keep</option>
            {UNIT_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Configuration">
          <ConfigurationInput unitType={form.unitType || units[0].unitType} value={form.configuration} onChange={set("configuration")} placeholder="Keep…" />
        </Field>
        {hasFloors && (
          <Field label="Floor" hint="0 is the ground floor">
            <input name="floorNumber" inputMode="numeric" value={form.floorNumber} onChange={set("floorNumber")} placeholder="Keep…" autoComplete="off" />
          </Field>
        )}
      </div>
      <FormError>{error}</FormError>
      <div className="form-actions">
        <span style={{ flex: 1 }} />
        <button type="button" className="btn btn-light" onClick={onCancel}>Cancel</button>
        <button className="btn" disabled={busy}>{busy ? "Saving…" : `Change ${plural(units.length, "unit")}`}</button>
      </div>
    </form>
  );
}
