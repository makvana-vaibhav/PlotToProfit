import { sqyd } from "../lib/format.js";

// How much of a land is used and left, as one bar: used by other projects, then this project
// (only on the project form), then what is left, still an outline. The numbers are always written under it.
//
//   <AreaBar total={4000} used={1500} />
//   <AreaBar total={4000} used={1500} mine={800} mineLabel="this project" />
export default function AreaBar({ total, used, mine = 0, mineLabel }) {
  const left = Math.max(total - used - mine, 0);
  return (
    <div>
      <div className="bar area-bar" role="img" aria-label={`${sqyd(used + mine)} used, ${sqyd(left)} left, of ${sqyd(total)}`}>
        {used > 0 && <span className="used" style={{ flexGrow: used }} />}
        {mine > 0 && <span className="mine" style={{ flexGrow: mine }} />}
        {left > 0 && <span className="left" style={{ flexGrow: left }} />}
      </div>
      <div className="area-key">
        {(used > 0 || mine === 0) && <span><i className="used" aria-hidden="true" /><b>{sqyd(used)}</b> used</span>}
        {mine > 0 && <span><i className="mine" aria-hidden="true" /><b>{sqyd(mine)}</b> {mineLabel}</span>}
        <span><i className="left" aria-hidden="true" /><b>{sqyd(left)}</b> left</span>
      </div>
    </div>
  );
}
