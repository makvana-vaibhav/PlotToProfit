import { Fragment, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Building2, Pencil, Plus } from "lucide-react";
import { groupByFloor, partOf, splitParts } from "../../../lib/building.js";
import { profitName } from "../../../lib/costs.js";
import { useFilters } from "../../../lib/filters.js";
import { floorName, num, plural, sqft, tidy, unitKind } from "../../../lib/format.js";
import { clickableRow } from "../../../lib/rows.js";
import { inArea, isBuilder } from "../../../lib/session.js";
import { useToast } from "../../../components/Toast.jsx";
import Badge from "../../../components/Badge.jsx";
import Choice from "../../../components/Choice.jsx";
import EmptyState from "../../../components/EmptyState.jsx";
import Modal from "../../../components/Modal.jsx";
import UnitGrid, { UnitLegend } from "../../../components/UnitGrid.jsx";
import EditUnitsForm from "./EditUnitsForm.jsx";

// Every unit, under its building and floor: the drawing first, then the table with cost and price.
// The builder can tick units (or a whole floor) and change them together.
export default function UnitsTab({ project, buildings, units, reload }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [{ building, part }, setFilter] = useFilters({ building: "", part: "" }); // one building, Commercial or Residential, or "" for all
  const [chosen, setChosen] = useState([]);                       // unit ids ticked
  const [changing, setChanging] = useState(false);
  const builder = isBuilder();

  if (units.length === 0) {
    return (
      <div className="card">
        <EmptyState icon={Building2} title="No units yet" text="Units are made together with their building: how many floors, and what is on each."
          action={builder && <Link className="btn" to={`/builder/projects/${project.projectId}/buildings/new`}><Plus size={16} aria-hidden="true" />Add a building</Link>} />
      </div>
    );
  }

  const openUnit = (u) => inArea("/units/" + u.unitId);
  const parts = splitParts(units);
  const shown = units.filter((u) => (!building || String(u.buildingId) === building) && (!parts.length || !part || partOf(u) === part));
  const shownBuildings = buildings.filter((b) => shown.some((u) => u.buildingId === b.buildingId));
  const isHouses = (u) => buildings.find((b) => b.buildingId === u.buildingId).buildingType === "Row Houses";
  const ticked = shown.filter((u) => chosen.includes(u.unitId));
  const sum = (pick) => shown.reduce((t, u) => t + (pick(u) || 0), 0);
  const columns = builder ? 9 : 7;

  // Ticks all of these units, or takes the ticks off when they are all ticked already
  const allTicked = (list) => list.every((u) => chosen.includes(u.unitId));
  function tick(list) {
    const ids = list.map((u) => u.unitId);
    setChosen(allTicked(list) ? chosen.filter((id) => !ids.includes(id)) : [...new Set([...chosen, ...ids])]);
  }

  return (
    <>
      {(buildings.length > 1 || parts.length > 0) && (
        <div className="toolbar">
          {buildings.length > 1 && (
            <Choice view label="Building">
              <button type="button" aria-pressed={!building} onClick={() => setFilter("building", "")}>All</button>
              {buildings.map((b) => (
                <button key={b.buildingId} type="button" aria-pressed={building === String(b.buildingId)} onClick={() => setFilter("building", String(b.buildingId))}>{b.buildingName}</button>
              ))}
            </Choice>
          )}
          {parts.length > 0 && (
            <Choice view label="Commercial or residential">
              <button type="button" aria-pressed={!part} onClick={() => setFilter("part", "")}>All units</button>
              {parts.map((p) => <button key={p.name} type="button" aria-pressed={part === p.name} onClick={() => setFilter("part", p.name)}>{p.name}</button>)}
            </Choice>
          )}
        </div>
      )}
      {shown.length === 0 && <p className="muted">No {part.toLowerCase()} units in this building.</p>}

      <div className="card">
        <div className="wall-blocks">
          {shownBuildings.map((b) => (
            <div key={b.buildingId} className="wall-block">
              {buildings.length > 1 && <h4>{b.buildingName}</h4>}
              <UnitGrid units={shown.filter((u) => u.buildingId === b.buildingId)} linkTo={openUnit} legend={shownBuildings.length === 1} />
            </div>
          ))}
        </div>
        {shownBuildings.length > 1 && <UnitLegend units={shown} />}
      </div>

      {/* Tick units to change many at once */}
      {builder && (
        <div className="select-bar" aria-live="polite">
          {ticked.length === 0
            ? <span className="muted small">Tick units, or a whole floor, to change their size or price together.</span>
            : <>
                <b>{plural(ticked.length, "unit")} ticked</b>
                <button type="button" className="btn btn-sm" onClick={() => setChanging(true)}><Pencil size={14} aria-hidden="true" />Change them</button>
                <button type="button" className="btn-link small" onClick={() => setChosen([])}>Clear</button>
              </>}
        </div>
      )}

      <div className="table-wrap">
        <table className={"stack" + (builder ? " with-ticks" : "")}>
          <thead><tr>
            {builder && <th className="tick"><input type="checkbox" aria-label="Tick every unit" checked={allTicked(shown)} onChange={() => tick(shown)} /></th>}
            <th>Unit</th><th>Kind</th><th className="right">Area</th><th>Status</th>
            <th className="right">Cost (₹)</th><th className="right">Asking (₹)</th><th className="right">Sold for (₹)</th>
            {builder && <th className="right">{profitName([project])} (₹)</th>}
          </tr></thead>
          <tbody>
            {shownBuildings.map((b) => groupByFloor(shown.filter((u) => u.buildingId === b.buildingId)).map((group) => {
              // A row house has no floor. A flat without one comes from before version 2: say so, so it gets one
              const floor = group.floor != null ? floorName(group.floor) : b.buildingType !== "Row Houses" && "floor not set";
              const name = [b.buildingName, floor].filter(Boolean).join(", ");
              return (
                <Fragment key={b.buildingId + "-" + group.floor}>
                  <tr className="group">
                    {builder && <td className="tick"><input type="checkbox" aria-label={"Tick " + name} checked={allTicked(group.units)} onChange={() => tick(group.units)} /></td>}
                    <th colSpan={columns - (builder ? 1 : 0)} scope="rowgroup">{name}</th>
                  </tr>
                  {group.units.map((u) => (
                    <tr key={u.unitId} {...clickableRow(() => navigate(openUnit(u)))} tabIndex={-1} className={"clickable" + (chosen.includes(u.unitId) ? " ticked" : "")}>
                      {builder && (
                        <td className="tick" onClick={(e) => e.stopPropagation()}>
                          <input type="checkbox" aria-label={"Tick " + u.unitNumber} checked={chosen.includes(u.unitId)} onChange={() => tick([u])} />
                        </td>
                      )}
                      {/* A real link too, so the unit can be opened in a new tab */}
                      <td className="nowrap t-main"><Link className="row-link" to={openUnit(u)} onClick={(e) => e.stopPropagation()}>{u.unitNumber}</Link></td>
                      <td>{unitKind(u)}</td>
                      <td className="right nowrap t-hide">{sqft(u.areaSqFt)}</td>
                      <td className="t-side"><Badge text={u.status} />{u.buyerName && <div className="muted small t-hide">{u.buyerName}</div>}</td>
                      <td className="right t-amount">{num(tidy(u.totalCost))}</td>
                      <td className="right t-hide">{u.askingPrice ? num(u.askingPrice) : <span className="muted">—</span>}</td>
                      <td className="right t-hide">{u.salePrice ? num(u.salePrice) : <span className="muted">—</span>}</td>
                      {builder && (
                        <td className={"right t-hide " + (u.profit < 0 ? "red-text" : u.profit > 0 ? "green-text" : "")}>
                          {u.profit == null ? <span className="muted">—</span> : num(tidy(u.profit))}
                        </td>
                      )}
                    </tr>
                  ))}
                </Fragment>
              );
            }))}
            <tr className="total">
              <td colSpan={builder ? 3 : 2}>{plural(shown.length, "unit")}</td>
              <td className="right nowrap t-hide">{sqft(sum((u) => u.areaSqFt))}</td>
              <td className="t-hide" />
              <td className="right t-amount">{num(tidy(sum((u) => u.totalCost)))}</td>
              <td className="right t-hide">{num(sum((u) => u.askingPrice))}</td>
              <td className="right t-hide">{num(sum((u) => u.salePrice))}</td>
              {builder && <td className="right t-hide">{num(tidy(sum((u) => u.profit)))}</td>}
            </tr>
          </tbody>
        </table>
      </div>

      {changing && (
        <Modal title="Change many units" onClose={() => setChanging(false)}>
          <EditUnitsForm projectId={project.projectId} units={ticked} hasFloors={ticked.every((u) => !isHouses(u))}
            onCancel={() => setChanging(false)}
            onSaved={(message) => { toast(message); setChanging(false); setChosen([]); reload(); }} />
        </Modal>
      )}
    </>
  );
}
