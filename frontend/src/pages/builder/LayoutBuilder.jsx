import { useDeferredValue, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Box, ChevronLeft, Copy, Eraser, SplitSquareVertical } from "lucide-react";
import { get, post } from "../../lib/api.js";
import {
  bandName, BOTH, BUILDING_TYPES, clashingNumbers, copyToFloors, fitFloors, floorUnits, MAX_FLOORS, newRow, nextBuildingName,
  nextHouseNumber, partOf, prefixFor, prefixOf, QUICK_STARTS, rowHouseUnits, setBandRows, splitFloors, splitParts, summarise
} from "../../lib/building.js";
import { floorName, inWords, plural, sqft, unitKind } from "../../lib/format.js";
import { useLeaveWarning } from "../../lib/useLeaveWarning.js";
import { useLoad } from "../../lib/useLoad.js";
import { useToast } from "../../components/Toast.jsx";
import Choice from "../../components/Choice.jsx";
import Field from "../../components/Field.jsx";
import FormError from "../../components/FormError.jsx";
import Status from "../../components/Status.jsx";
import Stepper from "../../components/Stepper.jsx";
import UnitRows from "../../components/UnitRows.jsx";
import { LayoutPreview } from "../../components/Views3D.jsx";

// The layout builder: a building with all its units, made in one go.
//   /projects/5/buildings/new        a new building
//   /projects/5/buildings/8/units    more units for building 8 (its name, type and floors stay)
// The rules (floors, numbers, what is wrong) are plain functions in lib/building.js; this page only draws them.
export default function LayoutBuilder() {
  const { id, buildingId } = useParams();
  const { data, loading, error } = useLoad(async () => {
    const [project, buildings, units] = await Promise.all([
      get("/projects/" + id), get("/buildings", { projectId: id }), get("/units", { projectId: id })
    ]);
    return { project, buildings, units };
  }, [id]);

  if (!data) return <Status loading={loading} error={error} />;
  const building = buildingId && data.buildings.find((b) => String(b.buildingId) === buildingId);
  if (buildingId && !building) return <Status error="This building is not in the project any more. Go back to the project." />;
  return <LayoutForm key={buildingId || "new"} {...data} building={building || null} />;
}

const TYPE_OF_PROJECT = { "Residential Complex": "Residential Block", "Commercial Building": "Commercial Block", [BOTH]: BOTH, "Row Houses": "Row Houses" };
const USUAL_FLOORS = { "Residential Block": "5", "Commercial Block": "4", [BOTH]: "7", "Row Houses": "2" };
const KINDS = ["Flat", "Shop", "Office"];

function LayoutForm({ project, buildings, units: allUnits, building }) {
  const navigate = useNavigate();
  const toast = useToast();
  const back = `/builder/projects/${project.projectId}?tab=buildings`;

  // ----- What was typed. null = not typed yet: the usual answer is worked out below, and follows the type and name. -----
  const [form, setForm] = useState({ buildingType: building?.buildingType || TYPE_OF_PROJECT[project.projectType], name: null, floorCount: null, prefix: null, startNumber: null });
  const [bands, setBands] = useState([{ from: 0, to: 0, rows: [] }]);     // the floors (see lib/building.js)
  const [houses, setHouses] = useState([newRow("Row House", building ? 1 : 10)]);
  const [quickStart, setQuickStart] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // The drawing starts open on a computer. On a phone it opens on request, as it is heavy to load.
  const [showDrawing, setShowDrawing] = useState(() => window.matchMedia("(min-width: 961px)").matches);

  // Leaving with an unsaved layout asks first
  const unsaved = useRef(false);
  useLeaveWarning(unsaved, "This building is not saved yet. Leave and lose it?");
  const touched = () => { unsaved.current = true; setError(""); };
  const change = (values) => { setForm({ ...form, ...values }); touched(); };
  const changeBands = (next) => { setBands(next); touched(); };

  // ----- What follows from it -----
  const type = form.buildingType;
  const isHouses = type === "Row Houses";
  const existing = useMemo(() => (building ? allUnits.filter((u) => u.buildingId === building.buildingId) : []), [building, allUnits]);
  const name = building?.buildingName ?? form.name ?? nextBuildingName(type, buildings);
  const floorText = building ? String(building.floorCount) : form.floorCount ?? USUAL_FLOORS[type];
  const floorsOk = Number.isInteger(Number(floorText)) && Number(floorText) >= 1 && Number(floorText) <= MAX_FLOORS;
  const floorCount = floorsOk ? Number(floorText) : 1;
  const prefix = form.prefix ?? (building ? prefixOf(building, existing) : isHouses ? "RH-" : prefixFor(name));
  const startNumber = form.startNumber ?? String(nextHouseNumber(prefix, allUnits));
  // Fitted here and not saved back, so typing "1" on the way to "12" doesn't cut the floors above off
  const floors = useMemo(() => fitFloors(bands, floorCount), [bands, floorCount]);

  const result = useMemo(
    () => (isHouses ? rowHouseUnits({ rows: houses, prefix, startNumber }) : floorUnits({ bands: floors, prefix, existing })),
    [isHouses, houses, floors, prefix, startNumber, existing]
  );
  const units = result.units;
  const problem = !floorsOk ? { text: `Enter the number of floors, from 1 to ${MAX_FLOORS}.`, field: "floorCount" }
    : !name.trim() ? { text: "Give the building a name.", field: "buildingName" } : result.problem;
  const clashes = useMemo(() => clashingNumbers(units, allUnits), [units, allUnits]);

  // The drawing keeps the last layout without a mistake, so it doesn't go blank while a box is empty.
  // useDeferredValue lets the typing go first and the drawing follow.
  const lastGood = useRef([]);
  if (!problem) lastGood.current = units;
  const drawn = useDeferredValue(lastGood.current);
  // The units already in the building are drawn too, like the new ones: the preview has just this one building, without an id
  const drawnUnits = useMemo(() => [...existing.map((u) => ({ ...u, buildingId: undefined })), ...drawn], [existing, drawn]);

  function pickQuickStart(q) {
    const filled = floors.some((b) => b.rows.length > 0);
    if (filled && quickStart !== q.name && !window.confirm("Start again from this? What is on the floors now is replaced.")) return;
    setQuickStart(q.name);
    changeBands(q.make(floorCount));
  }
  // Another type has other quick starts, so the choice starts again (the floors stay)
  const pickType = (buildingType) => { change({ buildingType }); setQuickStart(""); };

  async function handleSubmit(e) {
    e.preventDefault();
    const fix = problem || (clashes.length > 0 && { text: "Some unit numbers are already used. Change what the numbers start with.", field: "prefix" })
      || (building && units.length === 0 && { text: "Add at least one unit.", field: null });
    if (fix) {
      setError(fix.text);
      document.getElementById(fix.field)?.focus();
      return;
    }
    setBusy(true);
    try {
      if (building) await post("/units/many", { buildingId: building.buildingId, units });
      else await post("/buildings", { projectId: project.projectId, buildingName: name.trim(), buildingType: type, floorCount, floorsBuilt: 0, status: "Planned", units });
      unsaved.current = false;
      toast(building ? `${plural(units.length, "unit")} added to ${name}.` : `${name.trim()} saved with ${plural(units.length, "unit")}.`);
      navigate(back);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    // Enter in a box must not save a half-typed building, so only the button does
    <form onSubmit={handleSubmit} noValidate onKeyDown={(e) => { if (e.key === "Enter" && e.target.tagName === "INPUT") e.preventDefault(); }}>
      <div className="page-head">
        <div>
          <Link className="back-link" to={back}><ChevronLeft size={16} aria-hidden="true" />{project.projectName}</Link>
          <h1>{building ? `Add units to ${building.buildingName}` : "Add a building"}</h1>
          <span className="sub">{building
            ? `${plural(existing.length, "unit")} already in it. New ones go on from their numbers.`
            : "Say what is on each floor. Every unit is made and numbered for you."}</span>
        </div>
      </div>

      <div className="layout-page">
        <div>
          {!building && (
            <section className="card m-form">
              <h3>The building</h3>
              <Field label="What is it?" group>
                <Choice className="four">
                  {BUILDING_TYPES.map((t) => <button key={t} type="button" aria-pressed={type === t} onClick={() => pickType(t)}>{t}</button>)}
                </Choice>
              </Field>
              <div className="form-grid">
                <Field label="Name" required>
                  <input id="buildingName" name="buildingName" value={name} onChange={(e) => change({ name: e.target.value })} maxLength={50} autoComplete="off" />
                </Field>
                <Field label={isHouses ? "Storeys of each house" : "Floors"} required group
                  hint={isHouses ? "Ground + 1 is 2 storeys" : floorCount > 1 ? `Ground + ${floorCount - 1}. The ground floor counts too.` : "The ground floor only"}>
                  <Stepper id="floorCount" label="Number of floors" value={floorText} min={1} max={MAX_FLOORS} onChange={(floorCount) => change({ floorCount })} />
                </Field>
              </div>
            </section>
          )}

          {isHouses ? (
            <section className="card m-form">
              <h3>The houses</h3>
              <UnitRows rows={houses} kinds={["Row House"]} idPrefix="h" onChange={(rows) => { setHouses(rows); touched(); }} />
              <div className="form-grid">
                <Field label="Numbers start with">
                  <input id="prefix" name="prefix" value={prefix} onChange={(e) => change({ prefix: e.target.value })} maxLength={12} autoComplete="off" spellCheck={false} />
                </Field>
                <Field label="First number">
                  <input id="startNumber" name="startNumber" inputMode="numeric" value={startNumber} onChange={(e) => change({ startNumber: e.target.value })} autoComplete="off" />
                </Field>
              </div>
            </section>
          ) : (
            <section className="card">
              <h3>{building ? "What to add on each floor" : "What is on each floor?"}</h3>
              {!building && (
                <div className="quick-starts" role="group" aria-label="Quick starts">
                  {QUICK_STARTS[type].map((q) => (
                    <button key={q.name} type="button" aria-pressed={quickStart === q.name} onClick={() => pickQuickStart(q)}>
                      <Sketch bands={q.make(4)} /><b>{q.name}</b><span>{q.text}</span>
                    </button>
                  ))}
                </div>
              )}
              {floors.map((band) => (
                <FloorBand key={band.from} band={band} floorCount={floorCount} units={units} existing={building && existing}
                  onRows={(rows) => changeBands(setBandRows(floors, band, rows))}
                  onSplit={(from, to) => changeBands(splitFloors(floors, from, to))}
                  onCopy={(from, to) => { changeBands(copyToFloors(floors, band.rows, from, to)); toast(`Copied to ${bandName({ from, to }).toLowerCase()}.`); }} />
              ))}
              <div style={{ maxWidth: 260, marginTop: 18 }}>
                <Field label="Unit numbers start with" hint={`Then the floor and the place: ${prefix}203 is floor 2, unit 3`}>
                  <input id="prefix" name="prefix" value={prefix} onChange={(e) => change({ prefix: e.target.value })} maxLength={12} autoComplete="off" spellCheck={false} />
                </Field>
              </div>
            </section>
          )}
        </div>

        {/* Beside the floors on a computer (it stays in view), under them on a phone */}
        <aside className="layout-side">
          <section className="card">
            <h3>Preview
              <button type="button" className="btn-link" onClick={() => setShowDrawing(!showDrawing)} aria-expanded={showDrawing}>{showDrawing ? "Hide" : "Show in 3D"}</button>
            </h3>
            {showDrawing
              ? <LayoutPreview buildingType={type} floorCount={floorCount} units={drawnUnits} />
              : <button type="button" className="preview-closed" onClick={() => setShowDrawing(true)}><Box size={20} aria-hidden="true" />See the building in 3D</button>}
          </section>
          <section className="card">
            <Summary units={units} type={type} clashes={clashes} problem={problem} isNew={!building} failed={!!error} />
            <FormError>{error}</FormError>
            <button className="btn btn-block" disabled={busy} style={{ marginTop: 14 }}>
              {busy ? "Saving…" : building ? (units.length ? `Add ${plural(units.length, "unit")}` : "Add units") : units.length ? `Save with ${plural(units.length, "unit")}` : "Save building"}
            </button>
          </section>
        </aside>
      </div>
    </form>
  );
}

// A quick start as a small drawing of four floors: flats are outlines, offices are light and shops are filled,
// and a floor with nothing to sell (parking) only has pillars.
function Sketch({ bands }) {
  const floors = bands.flatMap((b) => Array.from({ length: b.to - b.from + 1 }, () => b.rows[0])).reverse();
  return (
    <span className="sketch" aria-hidden="true">
      {floors.map((row, i) => (
        <span key={i} className={row ? row.unitType : "open"}>{Array.from({ length: row ? Number(row.count) : 5 }, (_, n) => <i key={n} />)}</span>
      ))}
    </span>
  );
}

// A few floors that are the same (or one floor): what is on each of them, and how to make them differ.
// existing: the units already in the building, when more are being added to it.
function FloorBand({ band, floorCount, units, existing, onRows, onSplit, onCopy }) {
  const [tool, setTool] = useState(null); // "split" or "copy" while its floors are being picked
  const many = band.to > band.from;
  const first = units.filter((u) => u.floorNumber === band.from);
  const thereNow = existing?.filter((u) => u.floorNumber != null && u.floorNumber >= band.from && u.floorNumber <= band.to).length;

  return (
    <div className="floor-band">
      <div className="floor-band-head">
        <h4>{bandName(band)}</h4>
        <span className="muted small">{many && `${band.to - band.from + 1} floors${existing ? "" : ", all the same"}`}</span>
        <span className="spacer" />
        {many && <button type="button" className="btn-link small with-icon" onClick={() => setTool(tool === "split" ? null : "split")} aria-expanded={tool === "split"}><SplitSquareVertical size={14} aria-hidden="true" />{existing ? "Pick floors" : "Make some different"}</button>}
        {band.rows.length > 0 && floorCount > band.to - band.from + 1 && (
          <button type="button" className="btn-link small with-icon" onClick={() => setTool(tool === "copy" ? null : "copy")} aria-expanded={tool === "copy"}><Copy size={14} aria-hidden="true" />Copy to…</button>
        )}
        {band.rows.length > 0 && <button type="button" className="btn-link small with-icon" onClick={() => onRows([])}><Eraser size={14} aria-hidden="true" />Clear</button>}
      </div>

      {tool === "split" && (
        <FloorRange label={existing ? "Which floors get units?" : "Which floors are different?"} action={existing ? "Pick" : "Separate them"} min={band.from} max={band.to} from={band.to} to={band.to}
          onDone={(from, to) => { setTool(null); onSplit(from, to); }} />
      )}
      {tool === "copy" && (
        <FloorRange label={`Copy ${bandName(band).toLowerCase()} to`} action="Copy" min={0} max={floorCount - 1}
          from={band.to < floorCount - 1 ? band.to + 1 : 0} to={band.to < floorCount - 1 ? floorCount - 1 : band.from - 1}
          onDone={(from, to) => { setTool(null); onCopy(from, to); }} />
      )}

      {band.rows.length === 0 && (
        <p className="muted small">{existing ? `Nothing to add here. ${thereNow ? plural(thereNow, "unit") : "No units"} on ${many ? "these floors" : "this floor"} now.` : "Nothing to sell here, like parking or an open hall."}</p>
      )}
      <UnitRows rows={band.rows} kinds={KINDS} idPrefix={"f" + band.from} onChange={onRows} />
      {first.length > 0 && (
        <p className="band-numbers muted small">
          {many ? floorName(band.from) + ": " : "Numbers: "}{first.length === 1 ? first[0].unitNumber : `${first[0].unitNumber} to ${first.at(-1).unitNumber}`}
        </p>
      )}
    </div>
  );
}

// "From floor … to floor …" with one button, for splitting and copying
function FloorRange({ label, action, min, max, from: startFrom, to: startTo, onDone }) {
  const [from, setFrom] = useState(startFrom);
  const [to, setTo] = useState(startTo);
  const options = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  return (
    <div className="floor-range" role="group" aria-label={label}>
      <span>{label}</span>
      <select aria-label="From floor" value={from} onChange={(e) => { const n = Number(e.target.value); setFrom(n); if (n > to) setTo(n); }}>
        {options.map((n) => <option key={n} value={n}>{floorName(n)}</option>)}
      </select>
      <span>to</span>
      <select aria-label="To floor" value={to} onChange={(e) => { const n = Number(e.target.value); setTo(n); if (n < from) setFrom(n); }}>
        {options.map((n) => <option key={n} value={n}>{floorName(n)}</option>)}
      </select>
      <button type="button" className="btn btn-light btn-sm" onClick={() => onDone(from, to)}>{action}</button>
    </div>
  );
}

// What will be saved, added up while typing. What is still missing shows here too.
// failed: the same message is already shown in red, after pressing the button.
function Summary({ units, type, clashes, problem, isNew, failed }) {
  const total = summarise(units);
  const parts = splitParts(units);
  // A Commercial + Residential building with only one of the two is fine to save, but probably not what was meant
  const missing = isNew && type === BOTH && parts.length === 0 && (partOf(units[0] || {}) === "Commercial" ? "flats" : "shops or offices");
  const shown = total.kinds.slice(0, 6);
  return (
    <div aria-live="polite">
      <div className="panel-total"><span className="muted">{isNew ? "In this building" : "To add"}</span><b>{problem ? "—" : plural(total.count, "unit")}</b></div>
      {problem ? !failed && <p className="muted" style={{ margin: "12px 0 0" }}>{problem.text}</p>
        : total.count === 0 ? <p className="muted" style={{ margin: "12px 0 0" }}>{isNew ? "Pick a quick start, or add units to a floor. You can also save it empty and add the units later." : "Add units to a floor."}</p>
        : (
          <>
            <div className="sum-list">
              {shown.map((k) => <div key={k.key}><span><b>{k.count}</b> × {unitKind(k)}</span><span className="muted num">{sqft(k.areaSqFt)}</span></div>)}
              {total.kinds.length > shown.length && <div><span className="muted">and {total.kinds.length - shown.length} more kinds</span></div>}
              {parts.map((p) => <div key={p.name}><span>{p.name} <span className="muted small">{plural(p.units.length, "unit")}</span></span><span className="num">{sqft(summarise(p.units).areaSqFt)}</span></div>)}
              <div><span>Area to sell</span><b>{sqft(total.areaSqFt)}</b></div>
              {total.askingTotal > 0 && <div><span>Asking for all</span><b>₹{inWords(total.askingTotal) || total.askingTotal}</b></div>}
              <div><span>Numbers</span><b>{total.count === 1 ? units[0].unitNumber : `${units[0].unitNumber} to ${units.at(-1).unitNumber}`}</b></div>
            </div>
            {missing && <p className="muted small" style={{ margin: "12px 0 0" }}>No {missing} in it yet. Add them to a floor, or pick another kind of building.</p>}
            {clashes.length > 0 && (
              <FormError>{clashes.slice(0, 3).join(", ")}{clashes.length > 3 ? ` and ${clashes.length - 3} more are` : clashes.length === 1 ? " is" : " are"} already used in this project. Change what the numbers start with.</FormError>
            )}
          </>
        )}
    </div>
  );
}
