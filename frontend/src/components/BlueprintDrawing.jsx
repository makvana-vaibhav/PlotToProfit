// The drawing beside the login form: a plot is measured, two buildings are drawn on it floor by floor,
// the floors settle onto each other, and the flats of the finished one are booked and sold.
// The second building stays an outline: solid = done, dashed = still to come, as everywhere in the app.
// Only a picture: the three steps are timed in styles.css (".iso"). It is made of plain numbers, no 3D library.

const SCALE = 24; // one step on the ground, in pixels of the drawing
const FLOOR = 1.32; // height of a floor, in the same steps

// A point on the ground (x to the right, y to the left, both towards us) at a height, as a point on paper
const at = (x, y, z = 0) => `${((x - y) * 0.866 * SCALE).toFixed(1)} ${((x + y) * 0.5 * SCALE - z * SCALE).toFixed(1)}`;
const shape = (...points) => "M" + points.join("L") + "Z";
const line = (...points) => "M" + points.join("L");

// The block that is built: 6 floors, 3 flats on its right side and 2 on its left side
const BLOCK = { x: 7.8, y: 1.7, w: 5.1, d: 3.6, floors: 6 };
const STATUS = {
  right: [["Sold", "Sold", "Sold"], ["Sold", "Booked", "Sold"], ["Available", "Sold", "Booked"], ["Sold", "Available", "Available"], ["Available", "Booked", "Available"], ["Sold", "Available", "Available"]],
  left: [["Sold", "Sold"], ["Booked", "Sold"], ["Sold", "Available"], ["Available", "Sold"], ["Available", "Available"], ["Available", "Booked"]]
};
// The one still planned: 2 floors
const PLANNED = { x: 1.6, y: 1.7, w: 3.3, d: 3.6, floors: 2 };
const PLOT = { w: 14, d: 7.4 };

export default function BlueprintDrawing() {
  return (
    <svg className="iso" viewBox="-212 -76 520 374" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <Plot />
      <Planned {...PLANNED} />
      {Array.from({ length: BLOCK.floors }, (_, i) => <Level key={i} i={i} {...BLOCK} top={i === BLOCK.floors - 1} />)}
      <North />
    </svg>
  );
}

// The land: its edge, a path along the front, and its two sides measured
function Plot() {
  const { w, d } = PLOT, out = 1.15;
  return (
    <g style={{ "--i": 0 }}>
      <path className="ink site" pathLength="1" d={shape(at(0, 0), at(w, 0), at(w, d), at(0, d))} />
      <path className="ink thin" pathLength="1" d={line(at(0, d - 0.9), at(w - 0.9, d - 0.9), at(w - 0.9, 0))} />
      {/* The dimension lines, with a small slash where they start and end */}
      <g className="label">
        <path className="thin" d={line(at(0, d + out), at(w, d + out))} />
        <path className="thin" d={line(at(w + out, 0), at(w + out, d))} />
        {[[0, d + out], [w, d + out], [w + out, 0], [w + out, d]].map(([x, y]) => <path key={x + "-" + y} d={line(at(x - 0.18, y + 0.18, 0.1), at(x + 0.18, y - 0.18, -0.1))} />)}
        <path className="thin" d={line(at(0, d + 0.25), at(0, d + out + 0.3)) + line(at(w, d + 0.25), at(w, d + out + 0.3)) + line(at(w + 0.25, d), at(w + out + 0.3, d)) + line(at(w + 0.25, 0), at(w + out + 0.3, 0))} />
        <Words x={w / 2} y={d + out + 0.95} turn={30}>Frontage</Words>
        <Words x={w + out + 0.95} y={d / 2} turn={-30}>Depth</Words>
      </g>
    </g>
  );
}

const Words = ({ x, y, turn, children }) => {
  const [px, py] = at(x, y).split(" ");
  return <text transform={`translate(${px} ${py}) rotate(${turn})`} dy="4">{children}</text>;
};

// One floor of the block: its three faces, its windows, and the colour of each flat
function Level({ i, x, y, w, d, top }) {
  const z = i * FLOOR, h = FLOOR;
  const front = y + d, side = x + w; // the two walls we see: the left one (front) and the right one (side)
  const right = (from, to, low, high) => shape(at(side, front - from * d, z + low), at(side, front - to * d, z + low), at(side, front - to * d, z + high), at(side, front - from * d, z + high));
  const left = (from, to, low, high) => shape(at(x + from * w, front, z + low), at(x + to * w, front, z + low), at(x + to * w, front, z + high), at(x + from * w, front, z + high));
  const cells = [
    ...STATUS.right[i].map((status, n) => ({ status, dark: false, wall: left, from: n / 3, to: (n + 1) / 3 })),
    ...STATUS.left[i].map((status, n) => ({ status, dark: true, wall: right, from: n / 2, to: (n + 1) / 2 }))
  ];
  return (
    <g className="level" style={{ "--i": i }}>
      <g className="faces">
        <path className="face" d={left(0, 1, 0, h)} />
        <path className="face dark" d={right(0, 1, 0, h)} />
        <path className="face top" d={shape(at(x, y, z + h), at(side, y, z + h), at(side, front, z + h), at(x, front, z + h))} />
      </g>
      {cells.map((c, n) => {
        const gap = 0.035;
        const d1 = c.wall(c.from + gap, c.to - gap, 0.22, h - 0.2);
        return (
          <g key={n}>
            {c.status !== "Available" && <path className={`unit-face ${c.status}${c.dark ? " dark" : ""}`} style={{ "--i": i * 2 + (n % 3) }} d={d1} />}
            <path className="ink window" pathLength="1" d={d1} />
          </g>
        );
      })}
      <path className="ink" pathLength="1" d={left(0, 1, 0, h)} />
      <path className="ink" pathLength="1" d={right(0, 1, 0, h)} />
      <path className="ink" pathLength="1" d={line(at(x, front, z + h), at(x, y, z + h), at(side, y, z + h), at(side, front, z + h))} />
      {/* The stair room on the roof */}
      {top && <StairRoom x={x + 1.6} y={y + 0.9} z={z + h} />}
    </g>
  );
}

function StairRoom({ x, y, z }) {
  const w = 1.7, d = 1.3, h = 0.85;
  return (
    <>
      <g className="faces">
        <path className="face" d={shape(at(x, y + d, z), at(x + w, y + d, z), at(x + w, y + d, z + h), at(x, y + d, z + h))} />
        <path className="face dark" d={shape(at(x + w, y + d, z), at(x + w, y, z), at(x + w, y, z + h), at(x + w, y + d, z + h))} />
        <path className="face top" d={shape(at(x, y, z + h), at(x + w, y, z + h), at(x + w, y + d, z + h), at(x, y + d, z + h))} />
      </g>
      <path className="ink" pathLength="1" d={shape(at(x, y + d, z), at(x + w, y + d, z), at(x + w, y + d, z + h), at(x, y + d, z + h))} />
      <path className="ink" pathLength="1" d={line(at(x + w, y + d, z), at(x + w, y, z), at(x + w, y, z + h), at(x + w, y + d, z + h))} />
      <path className="ink" pathLength="1" d={line(at(x, y + d, z + h), at(x, y, z + h), at(x + w, y, z + h))} />
    </>
  );
}

// The building that is still to come: only dashed edges
function Planned({ x, y, w, d, floors }) {
  const front = y + d, side = x + w, h = floors * FLOOR;
  const ring = (z) => shape(at(x, y, z), at(side, y, z), at(side, front, z), at(x, front, z));
  return (
    <g className="label">
      <path className="dashed" d={ring(0)} />
      {Array.from({ length: floors }, (_, i) => <path key={i} className="dashed" d={line(at(x, front, (i + 1) * FLOOR), at(side, front, (i + 1) * FLOOR), at(side, y, (i + 1) * FLOOR))} />)}
      <path className="dashed" d={ring(h)} />
      {[[x, front], [side, front], [side, y]].map(([px, py]) => <path key={px + "-" + py} className="dashed" d={line(at(px, py, 0), at(px, py, h))} />)}
    </g>
  );
}

function North() {
  return (
    <g className="label" transform="translate(-150 214)">
      <circle className="thin" r="17" />
      <path d="M0 11V-25M-5 -14L0 -25L5 -14" />
      <text y="-32">N</text>
    </g>
  );
}
