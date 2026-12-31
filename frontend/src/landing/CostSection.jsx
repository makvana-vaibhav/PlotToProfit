import { useState } from "react";
import { money, num, percent, sqft, unitKind } from "../lib/format.js";
import { BLOCK_AREA, PROJECT, PROJECT_AREA, unitCalled, unitCost } from "./example.js";

const CHOICES = ["A-302", "A-203", "A-001"];

// "What did one flat really cost?": the app's cost rule, for a big flat, a smaller one and a shop.
// Each amount is a bar that starts where the one above it ended, so they add up in front of your eyes; what is
// left between the last one and the sale price is the profit.
export default function CostSection() {
  const [number, setNumber] = useState(CHOICES[0]);
  const unit = unitCalled(number), cost = unitCost(unit), price = unit.salePrice;
  const steps = [
    ["Its own bills", `Bought for ${number} alone`, 0, cost.own, "part"],
    ["Its share of Block A", `${percent(unit.areaSqFt, BLOCK_AREA[1])} of the lift, the pump and the entrance`, cost.own, cost.blockShare, "part"],
    [`Its share of ${PROJECT.projectName}`, `${percent(unit.areaSqFt, PROJECT_AREA)} of the land, the common bills and all wages`, cost.own + cost.blockShare, cost.projectShare, "part"],
    [`What ${number} cost`, "", 0, cost.totalCost, "cost"],
    ["Sold for", "", 0, price, "price"],
    ["Profit", "", cost.totalCost, unit.profit, "profit"],
  ];

  return (
    <section id="cost" className="lp-section lp-cost" aria-labelledby="cost-title">
      <div className="lp-wrap">
        <div className="lp-head">
          <h2 id="cost-title">So what did one flat really cost?</h2>
          <p>Three things, added up: its own bills, its share of its block, and its share of the whole project. The shares go by size, so a small shop never pays for a big flat. Wages count once, from attendance.</p>
        </div>

        <div className="lp-cost-top">
          <div className="lp-choice" role="group" aria-label="Unit">
            {CHOICES.map((c) => <button key={c} type="button" aria-pressed={c === number} onClick={() => setNumber(c)}>{c}<span className="hide-phone">, {unitKind(unitCalled(c)).toLowerCase().replace("bhk", "BHK")}</span></button>)}
          </div>
          <Shares unit={unit} />
        </div>

        <dl className="lp-steps" aria-live="polite">
          {steps.map(([name, note, from, amount, kind]) => (
            <div key={kind + note.length + name.slice(0, 9)} className={kind}>
              <dt>{name}{note && <small>{note}</small>}</dt>
              <dd>{money(amount)}</dd>
              <span aria-hidden="true"><i style={{ transform: `translateX(${(from / price) * 100}%) scaleX(${amount / price})` }} /></span>
            </div>
          ))}
        </dl>
        <p className="lp-small">Example figures, worked out with the same rule the app uses.</p>
      </div>
    </section>
  );
}

// The unit in its block in the project, each as large as its size: that is all "a share by size" means
function Shares({ unit }) {
  const size = (area) => ({ transform: `scale(${Math.sqrt(area / PROJECT_AREA)})` });
  return (
    <div className="lp-shares">
      <div aria-hidden="true">
        <i />
        <i style={size(BLOCK_AREA[1])} />
        <i style={size(unit.areaSqFt)} />
      </div>
      <ul>
        <li><b>{unit.unitNumber}</b> {sqft(unit.areaSqFt)}</li>
        <li><b>Block A</b> {num(BLOCK_AREA[1])}</li>
        <li><b>{PROJECT.projectName}</b> {num(PROJECT_AREA)}</li>
      </ul>
    </div>
  );
}
