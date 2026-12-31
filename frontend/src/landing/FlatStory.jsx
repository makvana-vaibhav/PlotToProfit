// The scroll story on a device that can't show 3D: the same building from the front, as an elevation
// drawing. It follows the same `progress` (0 to 1) as the 3D model: plot, plan, floors, sales.

const FLOORS = 7, UNITS = 4, GROUND = 492, LEFT = 128, WIDTH = 384, HEIGHT = 52;
const part = (p, from, to) => Math.min(1, Math.max(0, (p - from) / (to - from)));

export default function FlatStory({ progress: p }) {
  const drawn = Math.ceil(part(p, 0.08, 0.28) * FLOORS);
  const built = Math.floor(part(p, 0.33, 0.7) * (FLOORS + 1));
  const top = GROUND - FLOORS * HEIGHT;
  return (
    <svg className="lp-flat" viewBox="0 0 640 600">
      {/* the plot between its pegs, and the road in front */}
      <rect className="road" x="0" y={GROUND + 14} width="640" height="44" />
      <path className="lane" d={`M20 ${GROUND + 36}H640`} />
      <rect className="ground" x="24" y={GROUND} width="592" height="14" />
      <g className={"step" + (p > 0.62 ? "" : " on")}>
        <path className="string" d={`M52 ${GROUND - 30}H588`} />
        {[52, 186, 320, 454, 588].map((x) => <rect key={x} className="peg" x={x - 4} y={GROUND - 42} width="8" height="42" />)}
      </g>
      <g className={"step" + (p > 0.62 ? " on" : "")}>
        {[[62, 30], [98, 22], [548, 24], [588, 32]].map(([x, r]) => <g key={x}><path className="trunk" d={`M${x} ${GROUND}v${-r * 1.6}`} /><circle className="tree" cx={x} cy={GROUND - r * 2.1} r={r} /></g>)}
      </g>

      {Array.from({ length: FLOORS }, (_, floor) => {
        const y = GROUND - (floor + 1) * HEIGHT;
        return (
          <g key={floor}>
            <path className={"step plan" + (floor < drawn && floor >= built ? " on" : "")} d={`M${LEFT} ${y}h${WIDTH}v${HEIGHT}h${-WIDTH}Z` + [1, 2, 3].map((i) => `M${LEFT + (i * WIDTH) / 4} ${y}v${HEIGHT}`).join("")} />
            <g className={"step floor" + (floor < built ? " on" : "")}>
              {floor === 0 ? <Shops y={y} /> : Array.from({ length: UNITS }, (_, i) => <Flat key={i} x={LEFT + (i * WIDTH) / UNITS} y={y} state={stateOf(floor * UNITS + i, p)} />)}
              <rect className="slab" x={LEFT - 6} y={y - 3} width={WIDTH + 12} height="6" />
            </g>
          </g>
        );
      })}
      {/* the roof: the stair cabin and two water tanks */}
      <g className={"step floor" + (built > FLOORS ? " on" : "")}>
        <rect className="cabin" x="284" y={top - 37} width="72" height="34" />
        <path className="tank" d={`M392 ${top - 3}v-22h20v22ZM418 ${top - 3}v-22h20v22Z`} />
      </g>
    </svg>
  );
}

// Booked first, then sold, one flat after the other; a few stay free
function stateOf(i, p) {
  const luck = (i * 37) % 28, start = 0.72 + luck / 230;
  if (p < start || i % 11 === 5) return "";
  return p > start + 0.09 && i % 5 !== 2 ? "sold" : "booked";
}

function Flat({ x, y, state }) {
  return (
    <>
      <rect className={"wall " + state} x={x} y={y} width={WIDTH / UNITS} height={HEIGHT} />
      <path className="glass" d={`M${x + 12} ${y + 14}h17v18h-17ZM${x + 66} ${y + 14}h17v18h-17ZM${x + 38} ${y + 12}h20v37h-20Z`} />
      <path className="rail" d={`M${x + 33} ${y + 34}h30v15h-30Z`} />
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
