import { useMemo } from "react";
import { plural } from "../lib/format.js";
import { buildingPlan, floorName, unitKey } from "./plan.js";

const FLOOR = 30, GAP = 34, LEFT = 90; // sizes in the drawing, in pixels

// The flat drawing for devices that can't show 3D: every building as rows of units, one row per floor,
// each unit as wide as its area. Units can be chosen just like in the 3D model.
//
//   <FlatElevation buildings={buildings} units={units} floor={null} selected={key} onPick={(key, unit) => ...} print />
export default function FlatElevation({ buildings, units, floor, selected, onPick, print }) {
  const drawn = useMemo(() => {
    let y = 0;
    return buildings.map((building) => {
      const mine = units.filter((u) => building.buildingId == null || u.buildingId == null || u.buildingId === building.buildingId);
      const plan = buildingPlan(building, mine);
      // A building of row houses has the same houses on every storey; one row of them is enough
      const floors = plan.type === "terrace" ? plan.floors.slice(0, 1) : plan.floors;
      const widest = Math.max(1, ...floors.map((f) => f.items.reduce((t, i) => t + i.area, 0)));
      const top = y + 26;
      y = top + floors.length * FLOOR + GAP;
      return { building, plan, floors, widest, top };
    });
  }, [buildings, units]);

  const last = drawn[drawn.length - 1];
  const height = last ? last.top + last.floors.length * FLOOR + 16 : 80;
  const width = 640;

  return (
    <div className={"d3-flat" + (print ? " print" : "")}>
      <svg viewBox={`0 0 ${width} ${height}`} style={{ minHeight: Math.min(height, 360) }} role="group" aria-label="The buildings, floor by floor">
        {drawn.map(({ building, plan, floors, widest, top }) => (
          <g key={building.buildingId ?? "one"}>
            <text className="name" x={LEFT} y={top - 9}>{building.buildingName}</text>
            {floors.map((f) => {
              const y = top + (floors.length - 1 - f.index) * FLOOR;
              let x = LEFT;
              return (
                <g key={f.index} className={floor != null && floor !== f.index && plan.type !== "terrace" ? "quiet" : ""}>
                  <text x={LEFT - 10} y={y + 19} className="floor">{plan.type === "terrace" ? plural(f.items.length, "house") : floorName(f.index)}</text>
                  {f.items.map((item) => {
                    const w = ((width - LEFT - 6) * item.area) / widest, at = x;
                    x += w;
                    const key = unitKey(item.unit), status = item.unit.status || "Available";
                    const press = onPick && (() => onPick(key, item.unit, building.buildingId));
                    return (
                      <g key={item.key} className={`d3-flat-unit ${status}${key === selected ? " selected" : ""}${f.built ? "" : " planned"}`}
                        {...(press ? { role: "button", tabIndex: 0, "aria-pressed": key === selected, "aria-label": `${item.unit.unitNumber}, ${status}`, onClick: press, onKeyDown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); press(); } } } : {})}>
                        <rect x={at + 1.5} y={y + 1.5} width={Math.max(1, w - 3)} height={FLOOR - 3} rx="2" />
                        {w > 46 && <text x={at + w / 2} y={y + 19}>{item.unit.unitNumber}</text>}
                      </g>
                    );
                  })}
                </g>
              );
            })}
            <path className="ground" d={`M${LEFT - 14} ${top + floors.length * FLOOR + 2}H${width}`} />
          </g>
        ))}
      </svg>
    </div>
  );
}
