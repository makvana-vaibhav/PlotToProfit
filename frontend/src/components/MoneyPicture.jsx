import { useState } from "react";
import { inWords, money, percent, tidy } from "../lib/format.js";
import { COST_GROUPS } from "./CostSplit.jsx";

// Two bars on one scale of rupees: what was spent, split into its four groups, and what was sold,
// split into the money that came in (solid) and the money still to come (dashed).
// Under them is the scale, drawn like the scale bar on a drawing. Every amount is also written out.
//
//   <MoneyPicture cost={{ landCost, materialCost, labourCost, otherCost, totalCost }} sold={...} received={...} />
export default function MoneyPicture({ cost, sold, received }) {
  const [focus, setFocus] = useState(null);
  const largest = Math.max(cost.totalCost, sold, 1);
  const rows = [
    { name: "Spent", total: cost.totalCost, parts: COST_GROUPS.map((g) => ({ name: g.name, className: g.className, value: cost[g.key] })) },
    { name: "Sold", total: sold, parts: [
      { name: "Received", className: "received", value: received },
      { name: "Still to come", className: "to-come", value: Math.max(sold - received, 0) }
    ] }
  ];
  const point = (name) => ({ onPointerEnter: () => setFocus(name), onPointerLeave: () => setFocus(null) });

  return (
    <div className="money-picture">
      {rows.map((row) => (
        <div key={row.name} className={"money-row" + (row.parts.some((p) => p.name === focus) ? " has-focus" : "")}>
          <div className="head"><span>{row.name}</span><b>{money(tidy(row.total))}</b></div>
          <div className="bar" style={{ width: `${(row.total / largest) * 100}%` }} role="img"
            aria-label={`${row.name} ${money(row.total)}: ` + row.parts.map((p) => `${p.name} ${percent(p.value, row.total)}`).join(", ")}>
            {row.parts.filter((p) => p.value > 0).map((p) => (
              <span key={p.name} className={p.className + (focus === p.name ? " focus" : "")} style={{ flexGrow: p.value }} {...point(p.name)} />
            ))}
          </div>
          <div className="money-key">
            {row.parts.map((p) => (
              <span key={p.name} className={focus === p.name ? "focus" : ""} {...point(p.name)}>
                <i className={"split-key " + p.className} aria-hidden="true" />{p.name}<b>{money(tidy(p.value))}</b>
              </span>
            ))}
          </div>
        </div>
      ))}
      <ScaleBar largest={largest} />
    </div>
  );
}

// 0, 1 crore, 2 crore… up to the largest amount, in about six round steps
function ScaleBar({ largest }) {
  const rough = largest / 6;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= rough) || power;
  const marks = Array.from({ length: Math.floor(largest / step) + 1 }, (_, i) => i * step);
  if (step < 1000) return null; // nothing to measure yet
  const at = (value) => (value / largest) * 100;
  return (
    <div aria-hidden="true">
      <div className="scale-bar" style={{ width: `${at(marks[marks.length - 1])}%` }}>{marks.slice(1).map((m) => <i key={m} style={{ width: `${100 / (marks.length - 1)}%` }} />)}</div>
      <div className="scale-marks">
        {marks.map((m) => <span key={m} className={at(m) > 96 ? "last" : ""} style={{ left: `${at(m)}%` }}>{m === 0 ? "₹0" : inWords(m) || money(m)}</span>)}
      </div>
    </div>
  );
}
