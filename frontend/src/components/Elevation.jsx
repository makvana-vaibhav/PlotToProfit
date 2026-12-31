import { groupByFloor } from "../lib/building.js";

// Sizes in the drawing's own units; the whole drawing is scaled to fit its place
const UNIT_W = 20, FLOOR_H = 15, GAP = 24, ROOF = 14, SOIL = 9;

// Buildings from the front, drawn from their floors and units like an architect's elevation:
// one window per unit, an outline when it is available, marigold when booked and cobalt when sold.
// A shop is a wide shop front under its awning, an office a band of glass, a home an ordinary window.
// Floors that are built have solid lines, floors still to come are dashed.
// It is only a picture: the numbers are always written next to it.
//
//   <Elevation buildings={buildings} units={units} build />           on blueprint blue; it is built up when the page opens
//   <Elevation buildings={[building]} units={units} here={unitId} />  the key plan of one unit, on the white sheet
//
// top (optional) = the floors of the tallest building next to it, so drawings side by side have one scale.
export default function Elevation({ buildings, units, build, here, top }) {
  const { drawn, width, height } = placeBuildings(buildings, units, top);
  return (
    <svg className={"elevation" + (build ? " build" : "") + (here ? " on-sheet" : "")} viewBox={`0 0 ${width} ${height + SOIL}`}
      aria-hidden="true" preserveAspectRatio="xMidYMax meet">
      {drawn.map((b, i) => <Building key={b.building.buildingId} {...b} ground={height} index={i} here={here} />)}
      <line x1="0" x2={width} y1={height} y2={height} className="ground" />
    </svg>
  );
}

// Where every building stands, left to right, and how big the whole drawing is.
export function placeBuildings(buildings, units, top = 0) {
  let x = GAP / 2;
  const drawn = buildings.map((building) => {
    const mine = units.filter((u) => u.buildingId === building.buildingId);
    const houses = building.buildingType === "Row Houses";
    const floors = houses ? [] : groupByFloor(mine);
    const across = houses ? Math.max(mine.length, 1) : Math.max(2, ...floors.map((f) => f.units.length));
    const at = { building, mine, houses, floors, x, width: across * UNIT_W };
    x += at.width + GAP;
    return at;
  });
  const floors = Math.max(3, top, ...buildings.map((b) => b.floorCount));
  return { drawn, width: x - GAP / 2, height: floors * FLOOR_H + ROOF };
}

function Building({ building, mine, houses, floors, x, width, ground, index, here }) {
  const { floorCount, floorsBuilt } = building;
  const roof = ground - floorCount * FLOOR_H;
  // The little stair room on the roof: one on a block, one on every house of a row
  const stairs = houses ? mine.map((_, i) => x + i * UNIT_W + 11) : [x + width / 2 - 9];
  return (
    <g style={{ "--b": index }}>
      {Array.from({ length: floorCount }, (_, floor) => {
        const y = ground - (floor + 1) * FLOOR_H;
        // Row houses: every house on every storey. Other buildings: the units of this floor, spread over its width.
        const onFloor = houses ? mine : floors.find((f) => f.floor === floor)?.units || [];
        const w = width / Math.max(onFloor.length, 1);
        return (
          <g key={floor} className={"floor " + (floor < floorsBuilt ? "built" : "planned")} style={{ "--i": floor }}>
            <rect className="frame" x={x} y={y} width={width} height={FLOOR_H} />
            {onFloor.map((u, i) => <Unit key={u.unitId} unit={u} here={u.unitId === here} x={x + i * w} y={y} w={w} />)}
            {houses && onFloor.slice(1).map((u, i) => <line key={u.unitId} className="frame" x1={x + (i + 1) * w} x2={x + (i + 1) * w} y1={y} y2={y + FLOOR_H} />)}
          </g>
        );
      })}
      <g className={"floor " + (floorsBuilt >= floorCount ? "built" : "planned")} style={{ "--i": floorCount }}>
        {stairs.map((left) => <path key={left} className="frame" d={`M${left} ${roof}v-${houses ? 7 : 9}h${houses ? 7 : 18}v${houses ? 7 : 9}`} />)}
      </g>
    </g>
  );
}

// Where the opening of each kind of unit is inside its part of the floor: from the sides, the top and the bottom
const OPENING = { Shop: [2, 5.5, 0], Office: [1.5, 4, 4] };
const HOME = [3, 3.5, 3.5];

function Unit({ unit, here, x, y, w }) {
  const [side, top, bottom] = OPENING[unit.unitType] || HOME;
  return (
    <>
      <rect className={"cell " + unit.status + (here ? " here" : "")} x={x + side} y={y + top} width={Math.max(w - 2 * side, 2)} height={FLOOR_H - top - bottom} rx="0.8" />
      {unit.unitType === "Shop" && <path className="awning" d={`M${x + 2.6} ${y + 2.5}h${Math.max(w - 5.2, 1)}l1.6 3h-${Math.max(w - 2, 4.2)}z`} />}
    </>
  );
}

// All the builder's projects side by side on one ground line, in one scale, each with its name under a
// dimension line. With many buildings it gets wider than its place and scrolls sideways.
//
//   <Street projects={[{ projectId, projectName, buildings, units }]} height={300} label={(p) => <Link ...>} />
export function Street({ projects, height, label }) {
  const top = Math.max(...projects.flatMap((p) => p.buildings.map((b) => b.floorCount)), 0);
  const drawn = projects.map((p) => ({ ...p, size: placeBuildings(p.buildings, p.units, top) }));
  const width = drawn.reduce((t, p) => t + p.size.width, 0);
  const tall = drawn[0].size.height + SOIL;
  return (
    <div className="street-scroll">
      {/* As wide as there is room for, but never higher than height, and never so small that a window can't be seen (.street-line) */}
      <div className="street-line" style={{ gridTemplateColumns: drawn.map((p) => p.size.width + "fr").join(" "), maxWidth: width * (height / tall), "--w": width }}>
        {drawn.map((p) => <div key={p.projectId} className="street-plot"><Elevation buildings={p.buildings} units={p.units} top={top} build /></div>)}
        {drawn.map((p) => <div key={p.projectId} className="street-name">{label(p)}</div>)}
      </div>
    </div>
  );
}
