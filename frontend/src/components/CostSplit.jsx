import { useState } from "react";
import { money, percent } from "../lib/format.js";

// The four cost groups, in the order and colours the whole app uses (see styles.css, "Bars and charts").
export const COST_GROUPS = [
  { key: "landCost", name: "Land", className: "land", note: "land price and land charges" },
  { key: "materialCost", name: "Materials", className: "materials", note: "purchases" },
  { key: "labourCost", name: "Labour", className: "labour", note: "wages from attendance" },
  { key: "otherCost", name: "Other", className: "other", note: "all other expenses" }
];

// One bar split into Land, Materials, Labour and Other, then the same groups written out
// with their share and amount, closed by the total. The colours never carry the number alone.
// Pointing at a part of the bar, or at its line, dims the others.
//
//   <CostSplit cost={row} />   row has landCost, materialCost, labourCost, otherCost, totalCost
export default function CostSplit({ cost }) {
  const [focus, setFocus] = useState(null);
  const total = cost.totalCost;
  const point = (key) => ({ onPointerEnter: () => setFocus(key), onPointerLeave: () => setFocus(null) });
  return (
    <div className={focus ? "has-focus" : ""}>
      <div className="bar split-bar" role="img" aria-label={COST_GROUPS.map((g) => `${g.name} ${percent(cost[g.key], total)}`).join(", ")}>
        {COST_GROUPS.filter((g) => cost[g.key] > 0).map((g) => (
          <span key={g.key} className={g.className + (focus === g.key ? " focus" : "")} style={{ flexGrow: cost[g.key] }} {...point(g.key)} />
        ))}
      </div>
      <div className="sum-list">
        {COST_GROUPS.map((g) => (
          <div key={g.key} className={"split-line" + (focus === g.key ? " focus" : "")} {...point(g.key)}>
            <span><i className={"split-key " + g.className} aria-hidden="true" />{g.name} <span className="muted small hide-phone">{g.note}</span></span>
            <span className="nowrap"><span className="muted small">{percent(cost[g.key], total)}</span>&ensp;<b>{money(cost[g.key])}</b></span>
          </div>
        ))}
        <div className="total"><span>Total cost</span><b>{money(total)}</b></div>
      </div>
    </div>
  );
}
