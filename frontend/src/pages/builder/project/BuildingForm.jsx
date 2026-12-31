import { useState } from "react";
import { Trash2 } from "lucide-react";
import { del, put } from "../../../lib/api.js";
import { BUILDING_STATUSES, BUILDING_TYPES, MAX_FLOORS } from "../../../lib/building.js";
import { useToast } from "../../../components/Toast.jsx";
import Choice from "../../../components/Choice.jsx";
import Field from "../../../components/Field.jsx";
import FormError from "../../../components/FormError.jsx";
import MoreFields from "../../../components/MoreFields.jsx";
import Stepper from "../../../components/Stepper.jsx";

// How far a building is (the usual reason to open this), and under it its name, type and floors.
// New buildings are made in the layout builder (LayoutBuilder.jsx), together with their units.
export default function BuildingForm({ building, onSaved, onCancel }) {
  const toast = useToast();
  const [form, setForm] = useState({
    buildingName: building.buildingName, buildingType: building.buildingType,
    floorCount: String(building.floorCount), floorsBuilt: String(building.floorsBuilt), status: building.status
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const change = (values) => { setForm({ ...form, ...values }); setError(""); };
  // Row houses have no floors and the units of a block do, so with units in it a building can't turn from one into the other
  const fixedType = (t) => building.unitCount > 0 && (t === "Row Houses") !== (building.buildingType === "Row Houses");
  const word = form.buildingType === "Row Houses" ? "storeys" : "floors";

  // The status and the floors built go together: nothing is built on a planned building, everything on a finished one
  function pickStatus(status) {
    change({ status, floorsBuilt: status === "Planned" ? "0" : status === "Completed" ? form.floorCount : form.floorsBuilt });
  }
  function setBuilt(floorsBuilt) {
    const all = Number(floorsBuilt) >= Number(form.floorCount);
    change({ floorsBuilt, status: form.status === "Planned" && Number(floorsBuilt) > 0 || form.status === "Completed" && !all ? "Under Construction" : form.status });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await put("/buildings/" + building.buildingId, { projectId: building.projectId, ...form });
      toast(`${form.buildingName} saved.`);
      onSaved();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  async function handleDelete() {
    const units = building.unitCount > 0 ? ` and its ${building.unitCount} units` : "";
    if (!window.confirm(`Delete ${building.buildingName}${units}? This can't be undone.`)) return;
    try {
      await del("/buildings/" + building.buildingId);
      toast(`${building.buildingName} deleted.`);
      onSaved();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <form className="m-form" onSubmit={handleSubmit}>
      <Field label="Status" group>
        <Choice>
          {BUILDING_STATUSES.map((s) => <button key={s} type="button" aria-pressed={form.status === s} onClick={() => pickStatus(s)}>{s}</button>)}
        </Choice>
      </Field>
      <Field label={word === "floors" ? "Floors built" : "Storeys built"} group hint={`of ${form.floorCount} ${word}. In 3D, the rest is drawn as an outline.`}>
        <Stepper id="floorsBuilt" label="Floors built" value={form.floorsBuilt} min={0} max={Number(form.floorCount) || 0} onChange={setBuilt} />
      </Field>

      <MoreFields label="Name, type and number of floors">
        <Field label="Name" required>
          <input name="buildingName" value={form.buildingName} onChange={(e) => change({ buildingName: e.target.value })} maxLength={50} required autoComplete="off" />
        </Field>
        <Field label="Type" group hint={building.unitCount > 0 ? "A building with units can't change between row houses and a block" : undefined}>
          <Choice className="four">
            {BUILDING_TYPES.map((t) => <button key={t} type="button" aria-pressed={form.buildingType === t} disabled={fixedType(t)} onClick={() => change({ buildingType: t })}>{t}</button>)}
          </Choice>
        </Field>
        <Field label={word === "floors" ? "Number of floors" : "Storeys of each house"} group hint="Count the ground floor too">
          <Stepper id="floorCount" label="Number of floors" value={form.floorCount} min={1} max={MAX_FLOORS} onChange={(floorCount) => change({ floorCount })} />
        </Field>
      </MoreFields>

      <FormError>{error}</FormError>
      <div className="form-actions">
        <button type="button" className="btn btn-danger" onClick={handleDelete}><Trash2 size={16} aria-hidden="true" />Delete</button>
        <span style={{ flex: 1 }} />
        <button type="button" className="btn btn-light" onClick={onCancel}>Cancel</button>
        <button className="btn" disabled={busy}>{busy ? "Saving…" : "Save building"}</button>
      </div>
    </form>
  );
}
