import { useState } from "react";
import { Trash2 } from "lucide-react";
import { del, get, put } from "../../lib/api.js";
import { UNIT_TYPES } from "../../lib/building.js";
import { floorName } from "../../lib/format.js";
import { useLoad } from "../../lib/useLoad.js";
import { useToast } from "../../components/Toast.jsx";
import ConfigurationInput from "../../components/ConfigurationInput.jsx";
import Field from "../../components/Field.jsx";
import FormError from "../../components/FormError.jsx";

// Change or delete one unit. New units are made in the layout builder (LayoutBuilder.jsx), and
// many units are changed together in the project's Units tab.
export default function UnitForm({ unit, onSaved, onDeleted, onCancel }) {
  const toast = useToast();
  const { data: buildings } = useLoad(() => get("/buildings", { projectId: unit.projectId }), [unit.projectId]);
  const [form, setForm] = useState({
    buildingId: unit.buildingId, unitNumber: unit.unitNumber, unitType: unit.unitType, configuration: unit.configuration || "",
    floorNumber: unit.floorNumber ?? "", areaSqFt: unit.areaSqFt, askingPrice: unit.askingPrice ?? ""
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (name) => (e) => { setForm({ ...form, [name]: e.target.value }); setError(""); };
  const building = buildings?.find((b) => String(b.buildingId) === String(form.buildingId));
  const hasFloors = building && building.buildingType !== "Row Houses";

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await put("/units/" + unit.unitId, { projectId: unit.projectId, ...form, floorNumber: hasFloors ? form.floorNumber : "" });
      toast(`${form.unitNumber} saved.`);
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
      <div className="form-grid">
        <Field label="Unit number" required>
          <input name="unitNumber" value={form.unitNumber} onChange={set("unitNumber")} maxLength={20} required autoComplete="off" spellCheck={false} />
        </Field>
        <Field label="Asking price (₹)" hint="A new sale starts at this price">
          <input name="askingPrice" inputMode="decimal" value={form.askingPrice} onChange={set("askingPrice")} autoComplete="off" />
        </Field>
        <Field label="Kind" required>
          <select name="unitType" value={form.unitType} onChange={set("unitType")} required>
            {UNIT_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Configuration">
          <ConfigurationInput unitType={form.unitType} value={form.configuration} onChange={set("configuration")} placeholder="e.g. 2BHK…" />
        </Field>
        <Field label="Area (sq ft)" required hint="Shares the common costs by size">
          <input name="areaSqFt" inputMode="decimal" value={form.areaSqFt} onChange={set("areaSqFt")} required autoComplete="off" />
        </Field>
        <Field label="Building" required>
          <select name="buildingId" value={form.buildingId} onChange={set("buildingId")} required>
            {(buildings || [{ buildingId: unit.buildingId, buildingName: unit.buildingName }]).map((b) => <option key={b.buildingId} value={b.buildingId}>{b.buildingName}</option>)}
          </select>
        </Field>
        {hasFloors && (
          <Field label="Floor" required>
            <select name="floorNumber" value={form.floorNumber} onChange={set("floorNumber")} required>
              {form.floorNumber === "" && <option value="">Pick the floor…</option>}
              {Array.from({ length: building.floorCount }, (_, n) => <option key={n} value={n}>{floorName(n)}</option>)}
            </select>
          </Field>
        )}
      </div>
      <FormError>{error}</FormError>
      <div className="form-actions">
        <button type="button" className="btn btn-danger" onClick={handleDelete}><Trash2 size={16} aria-hidden="true" />Delete</button>
        <span style={{ flex: 1 }} />
        <button type="button" className="btn btn-light" onClick={onCancel}>Cancel</button>
        <button className="btn" disabled={busy}>{busy ? "Saving…" : "Save unit"}</button>
      </div>
    </form>
  );
}
