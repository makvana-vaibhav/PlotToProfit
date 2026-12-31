import { useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { plural } from "../lib/format.js";

// A project's units drawn as a brick wall, laid in a running bond:
// every second course (row) starts with half a brick, so the joints never line up.
// An empty outline is an available unit, ochre is booked and brick red is sold,
// so the wall "fills in" as the project sells.
//
//   <UnitGrid units={units} linkTo={(u) => "/builder/units/" + u.unitId} />   numbered bricks that open the unit
//   <UnitGrid units={units} compact />                                        a small wall without numbers (dashboard)
//
// units: [{ unitId, unitNumber, status }]. The half bricks are decoration and hidden from screen readers.
export default function UnitGrid({ units, linkTo, compact, legend = true }) {
  const ref = useRef(null);
  const perRow = useBricksPerRow(ref, compact ? 26 : 86);

  // Lay the units course by course: even courses hold perRow bricks,
  // odd courses start and end with a half brick and hold one brick less.
  const courses = [];
  let next = 0;
  for (let row = 0; next < units.length; row++) {
    const offset = row % 2 === 1;
    const take = offset ? perRow - 1 : perRow;
    courses.push({ offset, units: units.slice(next, next + take), full: next + take <= units.length });
    next += take;
  }

  const count = (status) => units.filter((u) => u.status === status).length;

  return (
    <div>
      <div ref={ref} className={"wall" + (compact ? " compact" : "")} style={{ "--cols": perRow * 2 }}
        role={linkTo ? "group" : "list"} aria-label={`Units: ${count("Available")} available, ${count("Booked")} booked, ${count("Sold")} sold`}>
        {courses.map((course, i) => (
          <div className="course" key={i}>
            {course.offset && <span className="brick half" aria-hidden="true" />}
            {course.units.map((u) => {
              const label = `${u.unitNumber}, ${u.status}`;
              const text = compact ? null : u.unitNumber;
              return linkTo ? (
                <Link key={u.unitId} to={linkTo(u)} className={"brick " + u.status} aria-label={label} title={label}>{text}</Link>
              ) : (
                <span key={u.unitId} role="listitem" className={"brick " + u.status} aria-label={label} title={label}>{text}</span>
              );
            })}
            {course.offset && course.full && <span className="brick half" aria-hidden="true" />}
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
    <div className="wall-legend">
      <span><i aria-hidden="true" /><b>{count("Available")}</b> available</span>
      <span><i className="Booked" aria-hidden="true" /><b>{count("Booked")}</b> booked</span>
      <span><i className="Sold" aria-hidden="true" /><b>{count("Sold")}</b> sold</span>
      <span className="muted">of {plural(units.length, "unit")}</span>
    </div>
  );
}

// How many whole bricks fit in one course, from the width of the wall.
// It is measured again when the screen size changes (turning a phone, resizing a window).
function useBricksPerRow(ref, brickWidth) {
  const [perRow, setPerRow] = useState(compactGuess(brickWidth));

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => setPerRow(Math.max(3, Math.floor(element.clientWidth / brickWidth)));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, brickWidth]);

  return perRow;
}

// A first guess before the wall is measured, so the first paint is close to right.
function compactGuess(brickWidth) {
  return brickWidth < 40 ? 12 : 8;
}
