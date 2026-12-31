import { groupByFloor } from "../lib/building.js";

const UNIT_W = 18, FLOOR_H = 12, GAP = 26; // sizes in the drawing's own units; it is scaled to fit

// The front of every building of a project as a small blueprint, drawn from its floors and units:
// one box per unit, ochre when booked and brick when sold. Floors not built yet are dashed lines.
// It is only a picture (the numbers are written next to it), used as the door to the 3D view.
//
//   <Elevation buildings={buildings} units={units} />
export default function Elevation({ buildings, units }) {
  let x = GAP;
  const drawn = buildings.map((building) => {
    const mine = units.filter((u) => u.buildingId === building.buildingId);
    const houses = building.buildingType === "Row Houses";
    const floors = houses ? [] : groupByFloor(mine);
    const perFloor = houses ? Math.max(mine.length, 1) : Math.max(2, ...floors.map((f) => f.units.length));
    const at = { building, mine, houses, floors, x, width: perFloor * UNIT_W };
    x += at.width + GAP;
    return at;
  });
  const top = Math.max(4, ...buildings.map((b) => b.floorCount)) * FLOOR_H;

  return (
    <svg className="elevation" viewBox={`0 ${-14} ${x} ${top + 36}`} aria-hidden="true" preserveAspectRatio="xMidYMax meet">
      <line x1="0" x2={x} y1={top} y2={top} className="ground" />
      {drawn.map(({ building, mine, houses, floors, x: left, width }) => (
        <g key={building.buildingId}>
          {Array.from({ length: building.floorCount }, (_, floor) => {
            const y = top - (floor + 1) * FLOOR_H;
            // Row houses: every house on every storey. Other buildings: the units of this floor, spread over its width.
            const onFloor = houses ? mine : floors.find((f) => f.floor === floor)?.units || [];
            const w = width / Math.max(onFloor.length, 1);
            return (
              <g key={floor} className={floor < building.floorsBuilt ? "built" : "planned"}>
                <rect x={left} y={y} width={width} height={FLOOR_H} />
                {onFloor.map((u, i) => <rect key={u.unitId} className={"unit " + u.status} x={left + i * w + 2.5} y={y + 2.5} width={Math.max(w - 5, 2)} height={FLOOR_H - 5} />)}
              </g>
            );
          })}
          <text x={left + width / 2} y={top + 14}>{building.buildingName}</text>
        </g>
      ))}
    </svg>
  );
}
