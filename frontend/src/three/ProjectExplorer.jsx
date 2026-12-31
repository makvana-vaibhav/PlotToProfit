import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Minus, Plus, RotateCcw, RotateCw, Undo2, X } from "lucide-react";
import Badge from "../components/Badge.jsx";
import { money, num, plural, sqft } from "../lib/format.js";
import FlatElevation from "./FlatElevation.jsx";
import FloorPlan from "./FloorPlan.jsx";
import { prefersLessMotion, useScene } from "./hooks.js";
import { floorName, isTerrace, unitKey } from "./plan.js";
import { NOTE, STATUSES } from "./theme.js";
import "./three.css";

const MODES = [["model", "Model"], ["print", "Blueprint"], ["plan", "Floor plan"]];

// The 3D view of a project: a scale model of all its buildings, the same model as a blueprint, and a
// floor plan of any floor. Tap a unit to see its details.
//
//   <ProjectExplorer project={project} buildings={buildings} units={units}
//     unitPath={(u) => "/builder/units/" + u.unitId} />
//
// Everything the picture shows can also be reached without it: a list finds any unit, and all the controls
// are ordinary buttons. On a device without 3D the model is replaced by a flat drawing (FlatElevation).
export default function ProjectExplorer({ project, buildings = [], units = [], unitPath }) {
  const boxRef = useRef(null);
  const [mode, setMode] = useState("model");
  const [picked, setPicked] = useState(null);          // the building looked at; null = all
  const [floor, setFloor] = useState(null);            // the floor shown alone; null = the whole building
  const [spread, setSpread] = useState(0);             // floors lifted apart, 0 to 100
  const [selected, setSelected] = useState(null);      // key of the chosen unit
  const [hint, setHint] = useState(false);
  const hintTimer = useRef(0);

  const [scene, state] = useScene(boxRef, (engine, box) => engine.createSiteScene(box, {
    still: prefersLessMotion(),
    onPick: (key) => setSelected((before) => (key === before ? null : key)),
    onHint: () => { setHint(true); clearTimeout(hintTimer.current); hintTimer.current = setTimeout(() => setHint(false), 1800); },
  }));
  useEffect(() => () => clearTimeout(hintTimer.current), []);

  // If the chosen building was deleted meanwhile, look at all of them again
  const single = buildings.length === 1 ? buildings[0] : null;
  const building = single || buildings.find((b) => b.buildingId === picked) || null;
  const floors = building ? floorsOf(building, units) : 0;
  const shownFloor = floor != null && floor < floors ? floor : null;

  // Give the model new data only when something in it really changed
  const signature = useMemo(() => JSON.stringify([project?.landAreaUsedSqYd, buildings.map((b) => [b.buildingId, b.buildingName, b.buildingType, b.floorCount, b.floorsBuilt, b.status]),
    units.map((u) => [unitKey(u), u.buildingId, u.unitNumber, u.unitType, u.configuration, u.floorNumber, u.areaSqFt, u.status])]), [project?.landAreaUsedSqYd, buildings, units]);
  useEffect(() => {
    scene?.setData({ buildings, units, landSqFt: (Number(project?.landAreaUsedSqYd) || 0) * 9 });
  }, [scene, signature]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    scene?.setView({ print: mode === "print", building: building?.buildingId ?? null, floor: shownFloor, spread: spread / 100, selected });
  }, [scene, mode, building?.buildingId, shownFloor, spread, selected]);

  const unit = units.find((u) => unitKey(u) === selected) || null;

  // On a phone the details lie over the lower part of the model: tell the scene how much is covered
  const detailsRef = useRef(null);
  const hasUnit = unit != null;
  useEffect(() => {
    if (!scene) return;
    const panel = detailsRef.current, stage = boxRef.current;
    const covers = hasUnit && mode !== "plan" && panel && window.matchMedia("(max-width: 760px)").matches;
    scene.setView({ covered: covers ? Math.min(0.75, panel.offsetHeight / Math.max(1, stage.clientHeight)) : 0 });
  }, [scene, hasUnit, mode]);

  const scope = building ? units.filter((u) => u.buildingId === building.buildingId || u.buildingId == null) : units;

  // The floor plan always needs one building and one floor: the chosen ones, or the first with units
  const planBuilding = building || (unit && buildings.find((b) => b.buildingId === unit.buildingId)) || buildings[0];
  const planFloor = shownFloor ?? (unit && unit.buildingId === planBuilding?.buildingId ? unit.floorNumber || 0 : firstFloor(planBuilding, units));

  function lookAt(id) {
    setPicked(id);
    setFloor(null);
    if (unit && id != null && unit.buildingId !== id) setSelected(null);
  }
  // From the list: the building of that unit comes to the front as well, so that nothing hides the unit
  function choose(key) {
    setSelected(key);
    const found = units.find((u) => unitKey(u) === key);
    if (!found) return;
    if (!single && found.buildingId !== building?.buildingId) { setPicked(found.buildingId ?? null); setFloor(null); }
    else if (floor != null && found.floorNumber != null) setFloor(found.floorNumber);
  }
  function changeMode(next) {
    if (next === "plan" && !building && planBuilding) setPicked(planBuilding.buildingId);
    setMode(next);
  }

  const noBuildings = buildings.length === 0;
  const showsFloors = building && floors > 1;
  const floorShown = mode === "plan" ? planFloor : shownFloor;
  const label = noBuildings ? "The plot, with no buildings yet"
    : `${mode === "print" ? "Blueprint" : "Scale model"} of ${building ? building.buildingName : plural(buildings.length, "building")}${shownFloor != null ? `, ${floorName(shownFloor).toLowerCase()}` : ""}: ${plural(scope.length, "unit")}`;

  return (
    <section className={`d3-view ${mode}`} aria-label={`${project?.projectName || "Project"}, drawings`}>
      <div className="d3-bar">
        <div className="d3-switch" role="group" aria-label="Kind of drawing" style={{ "--i": MODES.findIndex(([key]) => key === mode) }}>
          {MODES.map(([key, name]) => <button key={key} type="button" aria-pressed={mode === key} onClick={() => changeMode(key)} disabled={noBuildings && key === "plan"}>{name}</button>)}
        </div>
        {buildings.length > 1 && (
          <label className="d3-pick">Building
            <select name="building" value={building?.buildingId ?? ""} onChange={(e) => lookAt(e.target.value === "" ? null : buildings.find((b) => String(b.buildingId) === e.target.value).buildingId)}>
              {mode !== "plan" && <option value="">All buildings</option>}
              {buildings.map((b) => <option key={b.buildingId} value={b.buildingId}>{b.buildingName}</option>)}
            </select>
          </label>
        )}
        {units.length > 0 && (
          <label className="d3-pick">Unit
            <select name="unit" value={selected ?? ""} onChange={(e) => choose(e.target.value === "" ? null : unitKey(units.find((u) => String(unitKey(u)) === e.target.value)))}>
              <option value="">Choose a unit</option>
              {buildings.map((b) => (
                <optgroup key={b.buildingId} label={b.buildingName}>
                  {units.filter((u) => u.buildingId === b.buildingId).map((u) => <option key={unitKey(u)} value={unitKey(u)}>{u.unitNumber}, {(u.status || "Available").toLowerCase()}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="d3-body">
        {showsFloors && (
          <div className="d3-floors" role="group" aria-label="Floor">
            {mode !== "plan" && <button type="button" className="all" aria-pressed={floorShown == null} onClick={() => setFloor(null)}>All</button>}
            {Array.from({ length: floors }, (_, i) => floors - 1 - i).map((i) => (
              <button key={i} type="button" aria-pressed={floorShown === i} aria-label={floorName(i)} title={floorName(i)}
                className={isBuilt(building, i) ? "" : "planned"} onClick={() => setFloor(i)}>{i === 0 ? "G" : i}</button>
            ))}
          </div>
        )}

        <div className="d3-stage" hidden={mode === "plan"}>
          <div className="d3-box" ref={boxRef} role="img" aria-label={label} hidden={state === "none"} />
          {state === "loading" && <p className="d3-wait" role="status">Setting up the model…</p>}
          {state === "none" && <FlatElevation buildings={building ? [building] : buildings} units={units} floor={shownFloor} selected={selected} onPick={(key) => choose(key === selected ? null : key)} print={mode === "print"} />}
          {noBuildings && <p className="d3-empty"><b>No buildings on this plot yet</b>Add a building with its units to see it here.</p>}

          {state === "ready" && (
            <>
              <p className={"d3-hint" + (hint ? " on" : "")} aria-hidden="true">Click the model, then scroll to zoom</p>
              <div className="d3-tools" role="group" aria-label="Move the model">
                <button type="button" aria-label="Turn left" title="Turn left" onClick={() => scene.turn(-0.6)}><RotateCw size={18} aria-hidden="true" /></button>
                <button type="button" aria-label="Turn right" title="Turn right" onClick={() => scene.turn(0.6)}><RotateCcw size={18} aria-hidden="true" /></button>
                <button type="button" aria-label="Zoom in" title="Zoom in" onClick={() => scene.zoom(0.75)}><Plus size={18} aria-hidden="true" /></button>
                <button type="button" aria-label="Zoom out" title="Zoom out" onClick={() => scene.zoom(1.33)}><Minus size={18} aria-hidden="true" /></button>
                <button type="button" aria-label="Back to the first view" title="Back to the first view" onClick={() => scene.reset()}><Undo2 size={18} aria-hidden="true" /></button>
              </div>
            </>
          )}
        </div>

        {mode === "print" && !noBuildings && (
          <div className="d3-stamp"><b>{building ? building.buildingName : project?.projectName}</b><span>{NOTE}</span></div>
        )}

        {mode === "plan" && planBuilding && (
          <FloorPlan building={planBuilding} units={units} floor={planFloor} projectName={project?.projectName}
            selectedKey={selected} onSelect={(key) => setSelected((before) => (before === key ? null : key))} />
        )}

        <div className="d3-chosen" aria-live="polite">
          {unit && <Details panelRef={detailsRef} unit={unit} soFar={project?.status !== "Completed"} building={buildings.find((b) => b.buildingId === unit.buildingId)} unitPath={unitPath} onClose={() => setSelected(null)}
            onPlan={mode === "plan" ? null : () => { setPicked(unit.buildingId ?? null); setFloor(unit.floorNumber ?? null); setMode("plan"); }} />}
        </div>
      </div>

      <div className="d3-foot">
        <ul className="d3-legend" aria-label={building ? `Units in ${building.buildingName}` : "Units"}>
          {STATUSES.map((s) => <li key={s}><i className={s} aria-hidden="true" /><b>{num(scope.filter((u) => (u.status || "Available") === s).length)}</b> {s.toLowerCase()}</li>)}
          {mode !== "plan" && (building ? [building] : buildings).some((b) => !isBuilt(b, Math.max(0, (Number(b.floorCount) || 1) - 1))) && <li><i className="planned" aria-hidden="true" />not built yet</li>}
        </ul>
        {mode !== "plan" && !noBuildings && buildings.some((b) => floorsOf(b, units) > 1) && state === "ready" && (
          <label className="d3-slider">Lift floors apart
            <input type="range" name="spread" min="0" max="100" value={spread} onChange={(e) => setSpread(Number(e.target.value))} style={{ "--at": spread + "%" }} />
          </label>
        )}
      </div>
    </section>
  );
}

// The chosen unit. soFar: the project isn't Completed, so more costs will come (the same rule as lib/costs.js). Money lines appear only when the login may see them: the API leaves them out otherwise.
function Details({ panelRef, unit, soFar, building, unitPath, onClose, onPlan }) {
  const has = (value) => value !== null && value !== undefined && value !== "";
  const status = unit.status || "Available";
  const facts = [
    ["Kind", unit.configuration ? `${unit.configuration} ${(unit.unitType || "").toLowerCase()}`.trim() : unit.unitType],
    ["Area", has(unit.areaSqFt) ? sqft(unit.areaSqFt) : null],
    ["Floor", isTerrace(building) ? plural(Number(building?.floorCount) || 1, "storey") : floorName(Number(unit.floorNumber) || 0)],
    ["Building", building?.buildingName],
    ["Buyer", unit.buyerName],
  ].filter(([, value]) => has(value));
  const amounts = [
    [status === "Available" || !has(unit.salePrice) ? "Asking price" : "Sale price", status === "Available" || !has(unit.salePrice) ? unit.askingPrice : unit.salePrice],
    [soFar ? "Cost so far" : "Cost", unit.totalCost],
  ].filter(([, value]) => has(value));

  return (
    <aside ref={panelRef} className="d3-details" aria-label={`Unit ${unit.unitNumber}`}>
      <div className="d3-details-head">
        <h3>{unit.unitNumber}</h3>
        <Badge text={status} />
        <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}><X size={18} aria-hidden="true" /></button>
      </div>
      <dl>{facts.map(([name, value]) => <div key={name} className={name === "Building" ? "d3-fact-building" : undefined}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
      {(amounts.length > 0 || has(unit.profit)) && (
        <dl className="d3-money">
          {amounts.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{money(value)}</dd></div>)}
          {has(unit.profit) && <div className="total"><dt>{(unit.profit < 0 ? "Loss" : "Profit") + (soFar ? " so far" : "")}</dt><dd className={unit.profit < 0 ? "red-text" : "green-text"}>{money(unit.profit)}</dd></div>}
        </dl>
      )}
      <div className="d3-details-actions">
        {unitPath && unit.unitId != null && <Link className="btn btn-light btn-sm" to={unitPath(unit)}>Open {unit.unitNumber}</Link>}
        {onPlan && <button type="button" className="btn btn-light btn-sm" onClick={onPlan}>Floor plan</button>}
      </div>
    </aside>
  );
}

function floorsOf(building, units) {
  const highest = isTerrace(building) ? 0 : units.reduce((top, u) => (u.buildingId === building.buildingId ? Math.max(top, Number(u.floorNumber) || 0) : top), 0);
  return Math.max(Number(building.floorCount) || 1, highest + 1);
}

function firstFloor(building, units) {
  const floors = units.filter((u) => u.buildingId === building?.buildingId && u.floorNumber != null).map((u) => Number(u.floorNumber));
  return floors.length ? Math.min(...floors) : 0;
}

function isBuilt(building, floor) {
  if (building.status === "Completed") return true;
  return building.status !== "Planned" && floor < (Number(building.floorsBuilt) || 0);
}
