import { useLayoutEffect, useRef, useState } from "react";
import { floorName, num, plural, sqft } from "../lib/format.js";
import { prefersLessMotion } from "../three/hooks.js";
import { BLOCKS, unitsOf } from "./example.js";

const MOST = 6; // units on a floor, so that the drawing stays readable

// "Two flats on one floor, four on the next": a small version of the app's layout form. The form is the
// building itself: every floor of the drawing has its own line at the side, with what is on it.
export default function FloorsSection() {
  const [blockId, setBlockId] = useState(1);
  const [counts, setCounts] = useState(() => Object.fromEntries(BLOCKS.map((b) => [b.buildingId, b.floors.map((f) => f?.[0] || 0)])));

  const first = BLOCKS.find((b) => b.buildingId === blockId);
  const count = counts[blockId];
  const block = { ...first, floors: first.floors.map((f, i) => f && [count[i], f[1]]) };
  const units = unitsOf(block);
  const floorArea = (f) => (f ? f[0] * f[1].areaSqFt : 0);
  const widest = Math.max(...block.floors.slice(1).map(floorArea));
  // What a floor leaves open beside its units. The ground floor always fills the front, and a small gap is no terrace.
  const openBeside = (f, floor) => (floor === 0 || floorArea(f) > widest * 0.94 ? 0 : widest - floorArea(f));
  const changed = first.floors.some((f, i) => f && f[0] !== count[i]);

  const change = (floor, by) => setCounts({ ...counts, [blockId]: count.map((n, i) => (i === floor ? n + by : n)) });
  const putBack = () => setCounts({ ...counts, [blockId]: first.floors.map((f) => f?.[0] || 0) });

  return (
    <section id="floors" className="lp-section lp-floors" aria-labelledby="floors-title">
      <div className="lp-wrap">
        <div className="lp-floors-words">
          <h2 id="floors-title">Four flats on one floor, two on the next</h2>
          <p>No two floors have to be the same. Say how many units each one has, of what kind and size, and they are made and numbered together. Press + or − and the floor changes.</p>
          <div className="lp-choice" role="group" aria-label="Block">
            {BLOCKS.map((b) => <button key={b.buildingId} type="button" aria-pressed={b.buildingId === blockId} onClick={() => setBlockId(b.buildingId)}>{b.buildingName}</button>)}
          </div>
          <dl aria-live="polite">
            <div><dt>Units</dt><dd>{num(units.length)}</dd></div>
            <div><dt>To sell</dt><dd>{sqft(units.reduce((t, u) => t + u.areaSqFt, 0))}</dd></div>
            <div><dt>Numbered</dt><dd>{units[0].unitNumber} to {units[units.length - 1].unitNumber}</dd></div>
          </dl>
          <p className="lp-putback">{changed && <button type="button" className="btn-link" onClick={putBack}>Put it back as it was</button>}</p>
        </div>

        <ol className="lp-building" reversed>
          {block.floors.map((f, floor) => (
            <li key={blockId + "-" + floor}>
              <Floor line={f} units={units.filter((u) => u.floorNumber === floor)} open={openBeside(f, floor)} top={floor === block.floors.length - 1} />
              <div className="lp-level">
                <span><b>{floorName(floor)}</b><small>{f ? `${f[1].configuration || plural(2, f[1].unitType).slice(2)}, ${sqft(f[1].areaSqFt)}` : "Parking"}</small></span>
                {f && (
                  <span className="lp-count">
                    <button type="button" aria-label={`One less on ${floorName(floor).toLowerCase()}`} disabled={f[0] <= 1} onClick={() => change(floor, -1)}>−</button>
                    <b>{f[0]}</b>
                    <button type="button" aria-label={`One more on ${floorName(floor).toLowerCase()}`} disabled={f[0] >= MOST} onClick={() => change(floor, 1)}>+</button>
                  </span>
                )}
              </div>
            </li>
          )).reverse()}
        </ol>
      </div>
    </section>
  );
}

// One floor from the front: each unit as wide as its size, with a window for every room and a balcony.
function Floor({ line, units, open, top }) {
  const rowRef = useRef(null), before = useRef(null);

  // When the number of units changes, the ones that stay move over from where they were, and a new one is
  // uncovered. Only transform and clip-path change on the way, so the page is laid out once.
  useLayoutEffect(() => {
    const now = new Map([...rowRef.current.children].map((e) => [e.dataset.unit, { e, x: e.offsetLeft, w: e.offsetWidth }]));
    if (before.current && !prefersLessMotion()) {
      const how = { duration: 320, easing: "cubic-bezier(0.22, 1, 0.36, 1)" };
      for (const [key, { e, x, w }] of now) {
        const old = before.current.get(key);
        if (old && w && (old.x !== x || old.w !== w)) e.animate([{ transform: `translateX(${old.x - x}px) scaleX(${old.w / w})` }, { transform: "none" }], how);
        else if (!old) e.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0)" }], how);
      }
    }
    before.current = now;
  }, [units.length, open]);

  if (!line) return <div className="lp-front parking" ref={rowRef} aria-hidden="true">{[1, 2, 3, 4, 5].map((i) => <i key={i} />)}</div>;
  const [, { unitType, configuration, areaSqFt }] = line;
  const rooms = unitType === "Shop" ? 0 : parseInt(configuration);
  return (
    <div className={"lp-front" + (top ? " top" : "")} ref={rowRef} aria-hidden="true">
      {units.map((u) => (
        <div key={u.unitNumber} data-unit={u.unitNumber} className={rooms ? "flat" : "shop"} style={{ flexGrow: areaSqFt }}>
          <span>{Array.from({ length: rooms + (rooms ? 1 : 0) }, (_, i) => <i key={i} className={i === 1 ? "door" : ""} />)}</span>
          <b>{u.unitNumber}</b>
        </div>
      ))}
      {open > 0 && <div className="open" data-unit="open" style={{ flexGrow: open }} />}
    </div>
  );
}
