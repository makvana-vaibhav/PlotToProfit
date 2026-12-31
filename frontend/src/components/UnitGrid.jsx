import { Link } from "react-router-dom";
import { groupByFloor } from "../lib/building.js";
import { floorName, plural } from "../lib/format.js";

// Units drawn as a building seen from the front: the top floor on top, every unit a cell.
// An outline is an available unit, marigold is booked and cobalt is sold, so the building
// fills in as the project sells. Row houses have no floors and stand in one row.
//
//   <UnitGrid units={units} linkTo={(u) => "/builder/units/" + u.unitId} />   numbered cells that open the unit
//   <UnitGrid units={units} compact />                                        small cells without numbers (cards)
//
// units: [{ unitId, unitNumber, status, floorNumber }]
export default function UnitGrid({ units, linkTo, compact, legend = true }) {
  const count = (status) => units.filter((u) => u.status === status).length;
  // Small ones are one run of cells. The others get a line per floor, the top floor first.
  const floors = compact ? [{ floor: null, units }] : groupByFloor(units).reverse();
  const withFloors = floors.some((f) => f.floor != null);

  return (
    <div>
      <div className={"units" + (compact ? " compact" : "") + (withFloors ? " with-floors" : "")}
        role={linkTo ? "group" : "list"} aria-label={`Units: ${count("Available")} available, ${count("Booked")} booked, ${count("Sold")} sold`}>
        {floors.map(({ floor, units: onFloor }) => (
          <div className="floor-row" key={floor ?? "none"} role="presentation">
            {withFloors && <span title={floor == null ? undefined : floorName(floor)}>{floor == null ? "" : floor === 0 ? <>G<span className="hide-phone">round</span></> : <><span className="hide-phone">Floor </span>{floor}</>}</span>}
            <div role="presentation">
              {onFloor.map((u) => {
                const label = `${u.unitNumber}, ${u.status}`;
                const text = compact ? null : <span>{u.unitNumber}</span>;
                return linkTo ? (
                  <Link key={u.unitId} to={linkTo(u)} className={"unit " + u.status} aria-label={label} title={label}>{text}</Link>
                ) : (
                  <span key={u.unitId} role="listitem" className={"unit " + u.status} aria-label={label} title={label}>{text}</span>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {legend && <UnitLegend units={units} />}
    </div>
  );
}

// What the colours mean, with how many units have each one
export function UnitLegend({ units }) {
  const count = (status) => units.filter((u) => u.status === status).length;
  return (
    <div className="units-key">
      <span><i className="key-mark" aria-hidden="true" /><span><b>{count("Available")}</b> available</span></span>
      <span><i className="key-mark Booked" aria-hidden="true" /><span><b>{count("Booked")}</b> booked</span></span>
      <span><i className="key-mark Sold" aria-hidden="true" /><span><b>{count("Sold")}</b> sold</span></span>
      <span>of {plural(units.length, "unit")}</span>
    </div>
  );
}
