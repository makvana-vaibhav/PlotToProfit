import { useRef, useState } from "react";
import { money, num, percent, sqyd } from "../lib/format.js";
import { useWidth } from "../three/hooks.js";
import { landCost, LAND, PROJECT } from "./example.js";

// The papers the app lists for every land (DOCS/06_Rebuild_Plan.md, M1)
const PAPERS = ["Sale deed", "7/12 and 8A extract", "Title clearance report", "NA order", "Property tax receipt", "Seller's ID proof"];
const LEAST = 700; // sq yd: the two blocks don't fit on less

// "How much is left to build on?": a survey drawing of the plot. Its dividing line can be pulled along, in the
// drawing itself or with the slider under it, and the land cost of the project follows.
export default function LandSection() {
  const [used, setUsed] = useState(PROJECT.landAreaUsedSqYd);
  const [checked, setChecked] = useState(PAPERS.slice(0, 4));
  const tick = (paper) => setChecked((before) => (before.includes(paper) ? before.filter((p) => p !== paper) : [...before, paper]));

  return (
    <section id="land" className="lp-section lp-land" aria-labelledby="land-title">
      <div className="lp-wrap">
        <div className="lp-land-head">
          <h2 id="land-title">How much of the land is still yours to build on?</h2>
          <p>Give each project the part it stands on. That part of the price becomes its first cost, and the rest stays free for the next one. Pull the line and see.</p>
        </div>

        <Survey used={used} onChange={setUsed} />

        <div className="lp-land-result" aria-live="polite">
          <p><b>{money(landCost(used))}</b><span>land cost of {PROJECT.projectName}, {percent(used, LAND.areaSqYd)} of the {money(landCost(LAND.areaSqYd))} you paid with stamp duty and other charges</span></p>
          <p><b>{num(LAND.areaSqYd - used)}<small> sq yd</small></b><span>{used < LAND.areaSqYd ? "left for your next project" : "left, the whole plot is used"}</span></p>
        </div>

        <fieldset className="lp-papers">
          <legend>And are its papers complete?</legend>
          <p aria-live="polite">{checked.length === PAPERS.length ? "All six are here." : `${checked.length} of ${PAPERS.length} are here.`} Keep a photo or PDF of each one. The app stores them; your advocate says whether they are in order.</p>
          <div>
            {PAPERS.map((paper) => (
              <label key={paper}>
                <input type="checkbox" name="paper" checked={checked.includes(paper)} onChange={() => tick(paper)} />
                <svg viewBox="0 0 20 20" aria-hidden="true"><path pathLength="1" d="M4 10.5l4 4 8-9" /></svg>
                {paper}
              </label>
            ))}
          </div>
        </fieldset>
      </div>
    </section>
  );
}

// ---------- The survey drawing ----------

// The plot isn't quite square, as plots are. Its corners, as parts of the drawing: top left, top right, bottom right, bottom left
const CORNERS = [[0.025, 0.12], [0.95, 0.02], [1, 0.9], [0, 1]];
const between = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const areaOf = (points) => Math.abs(points.reduce((sum, [x, y], i) => { const [nx, ny] = points[(i + 1) % points.length]; return sum + x * ny - nx * y; }, 0)) / 2;

// Where the dividing line stands (0 to 1 along the plot) so that exactly this part of the land is left of it
function lineFor(part) {
  const whole = areaOf(CORNERS), [a, b, c, d] = CORNERS;
  let low = 0, high = 1;
  for (let i = 0; i < 24; i++) {
    const t = (low + high) / 2;
    if (areaOf([a, between(a, b, t), between(d, c, t), d]) / whole < part) low = t; else high = t;
  }
  return high;
}

function Survey({ used, onChange }) {
  const boxRef = useRef(null), dragging = useRef(false);
  const width = useWidth(boxRef, 1100);
  const phone = width < 560;
  const pad = { x: phone ? 20 : 54, top: 34 };
  const high = Math.min(430, Math.max(250, width * 0.36)), wide = width - 2 * pad.x;
  const at = ([x, y]) => [pad.x + x * wide, pad.top + y * high];
  const [a, b, c, d] = CORNERS.map(at);
  const t = lineFor(used / LAND.areaSqYd);
  const top = between(a, b, t), bottom = between(d, c, t);
  const path = (points) => "M" + points.map((p) => p.map((n) => n.toFixed(1)).join(" ")).join("L") + "Z";
  const full = used >= LAND.areaSqYd;

  // Pulling the line: the place of the finger becomes a part of the land, in steps of 50 sq yd
  function pull(e) {
    if (!dragging.current) return;
    const box = boxRef.current.getBoundingClientRect(), y = (e.clientY - box.top - pad.top) / high;
    const x = (e.clientX - box.left - pad.x) / wide, clampY = Math.min(1, Math.max(0, y));
    const from = between(CORNERS[0], CORNERS[3], clampY)[0], to = between(CORNERS[1], CORNERS[2], clampY)[0];
    const part = (x - from) / (to - from), [p, q, r, s] = CORNERS;
    const area = areaOf([p, between(p, q, part), between(s, r, part), s]) / areaOf(CORNERS);
    onChange(Math.min(LAND.areaSqYd, Math.max(LEAST, Math.round((part <= 0 ? 0 : area) * LAND.areaSqYd / 50) * 50)));
  }

  // The two blocks from above, as large as fits left of the line
  const mid = [(a[0] + top[0] + bottom[0] + d[0]) / 4, (a[1] + top[1] + bottom[1] + d[1]) / 4];
  const room = (top[0] + bottom[0] - a[0] - d[0]) / 2, size = Math.min(1, (room - 36) / 230, high / 330);
  const showBlocks = room > 130;

  return (
    <div className="lp-survey" ref={boxRef}>
      <svg width={width} height={pad.top + high + 46} aria-hidden="true"
        onPointerMove={pull} onPointerUp={() => { dragging.current = false; }} onPointerCancel={() => { dragging.current = false; }}>
        <defs>
          <pattern id="lp-free" width="11" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V11" /></pattern>
        </defs>
        {/* the neighbours' boundaries, and the road in front */}
        <path className="faint" d={`M${a[0]} ${a[1]}L${a[0] + 6} 0M${b[0]} ${b[1]}L${b[0] - 4} 0M${a[0]} ${a[1]}L0 ${a[1] + 4}M${b[0]} ${b[1]}L${width} ${b[1] - 5}`} />
        <path className="faint" d={`M0 ${d[1] + 12}L${width} ${c[1] + 12}M0 ${d[1] + 42}L${width} ${c[1] + 42}`} />
        <text className="small" x={pad.x + 34} y={d[1] + 31} transform={`rotate(${(Math.atan2(c[1] - d[1], width) * 180) / Math.PI} ${pad.x} ${d[1] + 31})`}>Road</text>

        {!full && <path className="free" d={path([top, b, c, bottom])} fill="url(#lp-free)" />}
        <path className="used" d={path([a, top, bottom, d])} />
        {showBlocks && (
          <g transform={`translate(${mid[0]} ${mid[1] + (phone ? 20 : 26)}) scale(${size})`} className="blocks">
            <path className="shadow" d="M-18 -38l14 14v64h-84l-14 -14zM100 -54l14 14v56h-88l-14 -14z" />
            <path d="M-102 -38h84v64h-84zM12 -54h88v56h-88z" />
            <path className="thin" d="M-97 -33h74v54h-74zM-66 -33v20h22v-20M17 -49h78v46h-78zM45 -49v18h22v-18" />
            {[[-88, 62, 10], [-62, 66, 8], [30, 38, 8], [54, 40, 10], [80, 38, 7]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}
          </g>
        )}
        <path className="edge" d={path([a, b, c, d])} />
        {[a, b, c, d].map(([x, y], i) => <g key={i} className="peg"><circle cx={x} cy={y} r="6" /><circle cx={x} cy={y} r="1.6" className="dot" /></g>)}

        <text className="name" x={mid[0]} y={a[1] + (phone ? 40 : 52)}>{room > 116 ? PROJECT.projectName : ""}</text>
        <text x={mid[0]} y={a[1] + (phone ? 59 : 74)}>{room > 80 ? sqyd(used) : ""}</text>
        {b[0] - top[0] > (phone ? 90 : 170) && (
          <>
            <text className="name" x={(top[0] + c[0]) / 2} y={mid[1] - 2}>{phone ? "Free" : "Free to build on"}</text>
            <text x={(top[0] + c[0]) / 2} y={mid[1] + 20}>{sqyd(LAND.areaSqYd - used)}</text>
          </>
        )}

        {/* the dividing line, with its handle */}
        <g className="line" onPointerDown={(e) => { dragging.current = true; e.currentTarget.ownerSVGElement.setPointerCapture(e.pointerId); }}>
          <path className="catch" d={`M${top}L${bottom}`} />
          <path d={`M${top}L${bottom}`} />
          <g transform={`translate(${between(top, bottom, 0.5)})`}><rect x="-13" y="-22" width="26" height="44" rx="8" /><path d="M-3.5 -7v14M3.5 -7v14" /></g>
        </g>
      </svg>
      <label className="lp-slider">
        <span>Land for {PROJECT.projectName}</span>
        <input type="range" name="land" min={LEAST} max={LAND.areaSqYd} step="50" value={used} aria-valuetext={sqyd(used)}
          onChange={(e) => onChange(Number(e.target.value))} style={{ "--at": ((used - LEAST) / (LAND.areaSqYd - LEAST)) * 100 + "%" }} />
        <output>{sqyd(used)}</output>
      </label>
    </div>
  );
}
