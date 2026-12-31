import { useState } from "react";
import { get } from "../lib/api.js";
import { useLoad } from "../lib/useLoad.js";
import Choice from "./Choice.jsx";
import Field from "./Field.jsx";

// Says what a purchase or an expense was for: the whole project, one building, or one unit.
// A building's cost is shared by its own units; a project's cost by every unit.
//
//   <CostFor projectId={3} buildingId={form.buildingId} unitId={form.unitId} onChange={({ buildingId, unitId }) => ...} />
export default function CostFor({ projectId, buildingId, unitId, onChange }) {
  const [kind, setKind] = useState(unitId ? "unit" : buildingId ? "building" : "project");
  const { data } = useLoad(async () => {
    if (!projectId) return { buildings: [], units: [] };
    const [buildings, units] = await Promise.all([get("/buildings", { projectId }), get("/units", { projectId })]);
    return { buildings, units };
  }, [projectId]);
  const buildings = data?.buildings || [];
  const units = data?.units || [];

  // Another kind starts with nothing picked, so an old choice can't be saved by mistake
  function pickKind(next) {
    setKind(next);
    onChange({ buildingId: next === "building" && buildings.length === 1 ? buildings[0].buildingId : "", unitId: "" });
  }

  return (
    <>
      <Field label="What was it for?" group hint={{
        project: "Shared by every unit, by its size",
        building: "Shared by the units of that building only, like a lift",
        unit: "Counted for that one unit, like its tiles"
      }[kind]}>
        <Choice>
          <button type="button" aria-pressed={kind === "project"} onClick={() => pickKind("project")}>Whole project</button>
          <button type="button" aria-pressed={kind === "building"} onClick={() => pickKind("building")} disabled={buildings.length === 0}>One building</button>
          <button type="button" aria-pressed={kind === "unit"} onClick={() => pickKind("unit")} disabled={units.length === 0}>One unit</button>
        </Choice>
      </Field>
      {kind === "building" && (
        <Field label="Which building" required>
          <select name="buildingId" value={buildingId || ""} onChange={(e) => onChange({ buildingId: e.target.value, unitId: "" })} required>
            <option value="">Pick a building…</option>
            {buildings.map((b) => <option key={b.buildingId} value={b.buildingId}>{b.buildingName}</option>)}
          </select>
        </Field>
      )}
      {kind === "unit" && (
        <Field label="Which unit" required>
          {/* The units under their building, so a long list is easy to go through */}
          <select name="unitId" value={unitId || ""} onChange={(e) => onChange({ buildingId: "", unitId: e.target.value })} required>
            <option value="">Pick a unit…</option>
            {buildings.map((b) => (
              <optgroup key={b.buildingId} label={b.buildingName}>
                {units.filter((u) => u.buildingId === b.buildingId).map((u) => <option key={u.unitId} value={u.unitId}>{u.unitNumber}</option>)}
              </optgroup>
            ))}
          </select>
        </Field>
      )}
    </>
  );
}

// The words for a saved entry: "A-203", "Block A" or "Whole project"
export function costFor(entry) {
  return entry.unitNumber || entry.buildingName || "Whole project";
}
