import { useState } from "react";
import { floorName, plural, sqft } from "../lib/format.js";
import { BLOCKS, unitsOf } from "./example.js";

const MOST = 6; // units on a floor, so that the drawing stays readable

// "Two flats on one floor, four on the next": a small version of the app's layout form. Every line of the
// form is a floor of the building drawn beside it, so changing a number changes that floor.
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
    <section id="floors" className="lp-section" aria-labelledby="floors-title">
      <div className="lp-wrap lp-floors">
        <div className="lp-side">
          <h2 id="floors-title">Four flats on one floor, two on the next. Can it do that?</h2>
          <p>Yes. Every floor has its own line: how many, what kind and what size. And one block can be all 2BHK while the next is all 3BHK.</p>
          <p>Press + or − and the floor changes. When you save, all the units are made and numbered together.</p>
        </div>

        <div className="lp-panel">
          <div className="lp-panel-head">
            <div className="choice" role="group" aria-label="Block">
              {BLOCKS.map((b) => <button key={b.buildingId} type="button" aria-pressed={b.buildingId === blockId} onClick={() => setBlockId(b.buildingId)}>{b.buildingName}</button>)}
            </div>
            <p aria-live="polite"><b>{plural(units.length, "unit")}</b> {sqft(units.reduce((t, u) => t + u.areaSqFt, 0))} to sell</p>
          </div>

          <ol className="lp-building" reversed>
            {block.floors.map((f, floor) => (
              <li key={blockId + "-" + floor}>
                <div className="lp-floor-form">
                  <span><b>{floor === 0 ? "Ground" : floorName(floor)}</b><small>{f ? `${f[1].configuration || f[1].unitType}, ${sqft(f[1].areaSqFt)}` : "Parking"}</small></span>
                  {f && (
                    <span className="lp-count">
                      <button type="button" aria-label={`One less on ${floorName(floor).toLowerCase()}`} disabled={f[0] <= 1} onClick={() => change(floor, -1)}>−</button>
                      <b>{f[0]}</b>
                      <button type="button" aria-label={`One more on ${floorName(floor).toLowerCase()}`} disabled={f[0] >= MOST} onClick={() => change(floor, 1)}>+</button>
                    </span>
                  )}
                </div>
                <Floor line={f} units={units.filter((u) => u.floorNumber === floor)} open={openBeside(f, floor)} />
              </li>
            )).reverse()}
          </ol>

          <p className="lp-panel-foot">
            <span>Numbered {units[0].unitNumber} to {units[units.length - 1].unitNumber}</span>
            {changed ? <button type="button" className="btn-link" onClick={putBack}>Put it back</button> : <span>Example</span>}
          </p>
        </div>
      </div>
    </section>
  );
}

// One floor from the front: each unit as wide as its size, with a window for every room.
function Floor({ line, units, open }) {
  if (!line) return <div className="lp-front parking" aria-hidden="true">{[1, 2, 3, 4].map((i) => <i key={i} />)}</div>;
  const [, { unitType, configuration, areaSqFt }] = line;
  const windows = unitType === "Shop" ? 0 : parseInt(configuration) + 1;
  return (
    <div className="lp-front" aria-hidden="true">
      {units.map((u) => (
        <div key={u.unitNumber} className={windows ? "flat" : "shop"} style={{ flexGrow: areaSqFt }}>
          <span>{Array.from({ length: windows }, (_, i) => <i key={i} />)}</span>
          <b>{u.unitNumber}</b>
        </div>
      ))}
      {open > 0 && <div className="open" style={{ flexGrow: open }} />}
    </div>
  );
}
