import { useRef, useState } from "react";
import { CircleAlert, Plus, X } from "lucide-react";
import { post } from "../../lib/api.js";
import { buildingUnits, wingNames } from "../../lib/building.js";
import { num, plural, sqft } from "../../lib/format.js";
import { useToast } from "../../components/Toast.jsx";
import Field from "../../components/Field.jsx";

// Adds a whole building in one go: wings, floors and the flats (or shops, or offices) on each floor,
// numbered like A-101 ... D-1502. A commercial building starts on shops, anything else on flats.
// The flats of a floor can be of different sizes (one row per size). What will be added shows while typing.
export default function BuildingUnitsForm({ projectId, projectType, existing, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState({ unitType: projectType === "Commercial Building" ? "Shop" : "Flat", wings: "A", fromFloor: "1", toFloor: "10" });
  const [rows, setRows] = useState([{ count: "2", areaSqFt: "1000" }]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const firstBox = useRef(null);
  const set = (name) => (e) => { setForm({ ...form, [name]: e.target.value }); setError(""); };
  const setRow = (i, name) => (e) => { setRows(rows.map((r, n) => (n === i ? { ...r, [name]: e.target.value } : r))); setError(""); };

  const { units, problem } = buildingUnits({ ...form, rows });
  const taken = units ? units.filter((u) => existing.some((x) => x.unitNumber === u.unitNumber)).map((u) => u.unitNumber) : [];
  const word = form.unitType.toLowerCase();
  const wings = wingNames(form.wings);
  const firstFloor = units ? units.filter((u) => u.wing === units[0].wing && u.floorNumber === units[0].floorNumber) : [];

  async function handleSubmit(e) {
    e.preventDefault();
    // The problem is already written under the form; send the cursor back to the top to fix it.
    if (problem || taken.length > 0) {
      firstBox.current?.focus();
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await post("/units/many", { projectId, units });
      toast(result.message);
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="m-form" onSubmit={handleSubmit}>
      <Field label="Type" group>
        <div className="choice">
          {["Flat", "Shop", "Office"].map((t) => (
            <button key={t} type="button" aria-pressed={form.unitType === t} onClick={() => setForm({ ...form, unitType: t })}>{t}</button>
          ))}
        </div>
      </Field>

      <div className="form-grid unit-range">
        <Field label="Wings" hint="e.g. “A, B, C, D”. Empty if there is one.">
          <input ref={firstBox} name="wings" value={form.wings} onChange={set("wings")} maxLength={80} autoComplete="off" spellCheck={false} />
        </Field>
        <Field label="From floor" required hint="0 = ground">
          <input name="fromFloor" inputMode="numeric" value={form.fromFloor} onChange={set("fromFloor")} autoComplete="off" required />
        </Field>
        <Field label="To floor" required>
          <input name="toFloor" inputMode="numeric" value={form.toFloor} onChange={set("toFloor")} autoComplete="off" required />
        </Field>
      </div>

      <div className="field" role="group" aria-labelledby="per-floor">
        <span className="field-label" id="per-floor">On each floor</span>
        {rows.map((r, i) => (
          <div className="floor-row" key={i}>
            <input name={`count${i}`} aria-label={`How many ${word}s${rows.length > 1 ? `, size ${i + 1}` : ""}`} inputMode="numeric"
              value={r.count} onChange={setRow(i, "count")} autoComplete="off" required />
            <span>{word}s of</span>
            <input name={`area${i}`} aria-label={`Area of each in sq ft${rows.length > 1 ? `, size ${i + 1}` : ""}`} inputMode="decimal"
              value={r.areaSqFt} onChange={setRow(i, "areaSqFt")} autoComplete="off" required />
            <span>sq ft</span>
            {rows.length > 1 && (
              <button type="button" className="icon-btn" onClick={() => setRows(rows.filter((_, n) => n !== i))} aria-label={`Remove size ${i + 1}`}>
                <X size={18} aria-hidden="true" />
              </button>
            )}
          </div>
        ))}
        <button type="button" className="btn-link small" style={{ alignSelf: "flex-start" }}
          onClick={() => setRows([...rows, { count: "1", areaSqFt: "" }])}>
          <Plus size={14} aria-hidden="true" style={{ verticalAlign: -2 }} /> Another size of {word}
        </button>
      </div>

      {/* What will be added, worked out while typing */}
      <div className="live-result" aria-live="polite">
        {units ? (
          <>
            <span>Adds <b>{units[0].unitNumber}</b> to <b>{units[units.length - 1].unitNumber}</b></span>
            <span className="muted">
              {plural(units.length, word)}{wings.length > 1 ? `: ${wings.length} wings` : ""}, {plural(Number(form.toFloor) - Number(form.fromFloor) + 1, "floor")}, {sqft(units.reduce((t, u) => t + u.areaSqFt, 0))} in all
            </span>
            <span className="muted small" style={{ flexBasis: "100%" }}>
              Floor {units[0].floorNumber}{units[0].wing ? ` of wing ${units[0].wing}` : ""}: {firstFloor.map((u) => `${u.unitNumber} (${num(u.areaSqFt)} sq ft)`).join(", ")}
            </span>
          </>
        ) : (
          <span className="muted">{problem}</span>
        )}
      </div>
      {taken.length > 0 && (
        <div className="error-text" role="alert"><CircleAlert size={17} aria-hidden="true" />{taken.slice(0, 3).join(", ")}{taken.length > 3 ? ` and ${taken.length - 3} more` : ""} already exist. Change the wings or floors.</div>
      )}
      {error && <div className="error-text" role="alert"><CircleAlert size={17} aria-hidden="true" />{error}</div>}

      <div className="form-actions">
        <button className="btn" disabled={busy}>{busy ? "Adding…" : units ? `Add ${plural(units.length, word)}` : `Add ${word}s`}</button>
      </div>
    </form>
  );
}
