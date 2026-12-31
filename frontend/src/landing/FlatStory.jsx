import { useEffect, useState } from "react";

// The scroll story on a device that can't show 3D: the same building from the front, as a flat drawing.
// It listens to the same calls as the 3D scene (setProgress, setSheet), so Story.jsx sees no difference.

const FLOORS = 7, UNITS = 3, GROUND = 492, LEFT = 128, WIDTH = 384, HEIGHT = 52;
const part = (p, from, to) => Math.min(1, Math.max(0, (p - from) / (to - from)));

export default function FlatStory({ sceneRef, onReady, onShow }) {
  const [{ p, sheet }, setPicture] = useState({ p: 0, sheet: true });

  useEffect(() => {
    const change = (next) => setPicture((before) => (Object.keys(next).every((k) => before[k] === next[k]) ? before : { ...before, ...next }));
    sceneRef.current = {
      setProgress(value) { change({ p: Math.round(value * 200) / 200 }); onShow(value); },
      setSheet(covered) { change({ sheet: covered > 0.5 }); },
      setPlace() {},
    };
    onReady();
    return () => { sceneRef.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const built = sheet ? 0 : Math.floor(part(p, 0.24, 0.56) * (FLOORS + 1));
  const top = GROUND - FLOORS * HEIGHT, ready = !sheet && p > 0.5;
  return (
    <svg className={"lp-flat" + (sheet ? " sheet" : "")} viewBox="0 0 640 540" aria-hidden="true">
      <path className="ground" d={`M24 ${GROUND + 1}H616`} />
      <g className={"step" + (ready ? " on" : "")}>
        {[[62, 30], [98, 22], [548, 24], [588, 32]].map(([x, r]) => <g key={x}><path className="trunk" d={`M${x} ${GROUND}v${-r * 1.6}`} /><circle className="tree" cx={x} cy={GROUND - r * 2.1} r={r} /></g>)}
      </g>
      {Array.from({ length: FLOORS }, (_, floor) => {
        const y = GROUND - (floor + 1) * HEIGHT, up = floor < built;
        return (
          <g key={floor} className={up ? "" : "plan"}>
            {floor === 0 ? <Shops y={y} /> : Array.from({ length: UNITS }, (_, i) => <Flat key={i} x={LEFT + (i * WIDTH) / UNITS} y={y} state={stateOf(floor, i, sheet ? 0 : p, sheet)} />)}
            <rect className="slab" x={LEFT - 6} y={y - 3} width={WIDTH + 12} height="6" />
          </g>
        );
      })}
      <g className={built > FLOORS ? "" : "plan"}>
        <rect className="slab" x="284" y={top - 37} width="72" height="34" />
      </g>
    </svg>
  );
}

// The marked flat is the middle one on floor 3. Booked first, then sold, one flat after the other; a few stay free.
function stateOf(floor, i, p, sheet) {
  const mine = floor === 3 && i === 1;
  if (sheet || p < 0.24) return mine ? "booked" : "";
  if (p > 0.85) return mine ? "sold" : "";
  const n = floor * UNITS + i, start = mine ? 0.58 : 0.6 + ((n * 37) % 28) / 300;
  if (p < start || (!mine && n % 8 === 5)) return "";
  return p > start + 0.05 && (mine || n % 5 !== 2) ? "sold" : "booked";
}

function Flat({ x, y, state }) {
  return (
    <>
      <rect className={"wall " + state} x={x} y={y} width={WIDTH / UNITS} height={HEIGHT} />
      <path className="glass" d={`M${x + 14} ${y + 14}h19v20h-19ZM${x + 95} ${y + 14}h19v20h-19ZM${x + 52} ${y + 12}h26v37h-26Z`} />
      <path className="rail" d={`M${x + 46} ${y + 34}h38v15h-38Z`} />
    </>
  );
}

function Shops({ y }) {
  return Array.from({ length: 5 }, (_, i) => {
    const x = LEFT + (i * WIDTH) / 5;
    return (
      <g key={i}>
        <rect className="wall" x={x} y={y} width={WIDTH / 5} height={HEIGHT} />
        <rect className="glass" x={x + 7} y={y + 20} width={WIDTH / 5 - 14} height={HEIGHT - 20} />
        <path className="rail" d={`M${x + 4} ${y + 9}h${WIDTH / 5 - 8}l4 12h${-WIDTH / 5}Z`} />
      </g>
    );
  });
}
