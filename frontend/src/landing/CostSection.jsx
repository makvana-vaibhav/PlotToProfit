import { useState } from "react";
import { money, num, percent, sqft, unitKind } from "../lib/format.js";
import { BLOCK_AREA, PROJECT, PROJECT_AREA, unitCalled, unitCost } from "./example.js";

const CHOICES = ["A-302", "A-203", "A-001"];

// "What did one flat really cost?": the app's cost rule worked out, for a big flat, a smaller one and a shop
export default function CostSection() {
  const [number, setNumber] = useState(CHOICES[0]);
  const unit = unitCalled(number), cost = unitCost(unit);
  const steps = [
    ["Its own bills", `bought for ${number} alone`, cost.own],
    ["Its share of Block A", `${percent(unit.areaSqFt, BLOCK_AREA[1])} of the lift, the pump and what else the block needed`, cost.blockShare],
    [`Its share of ${PROJECT.projectName}`, `${percent(unit.areaSqFt, PROJECT_AREA)} of the land, the common bills and all wages`, cost.projectShare],
  ];

  return (
    <section id="cost" className="lp-section" aria-labelledby="cost-title">
      <div className="lp-wrap lp-cost">
        <div className="lp-side">
          <h2 id="cost-title">So what did one flat really cost?</h2>
          <p>Three things added up: its own bills, its share of what its block needed, and its share of everything else. The shares go by size, so a small shop never pays for a big flat.</p>
          <p>Wages count once, from attendance. Paying a worker only settles what you owe them, so labour is never counted twice.</p>
        </div>

        <div className="lp-panel">
          <div className="choice" role="group" aria-label="Unit">
            {CHOICES.map((c) => <button key={c} type="button" aria-pressed={c === number} onClick={() => setNumber(c)}>{unitKind(unitCalled(c))}</button>)}
          </div>
          <dl className="lp-sum" aria-live="polite">
            {steps.map(([name, note, amount]) => <div key={name}><dt>{name}<small>{note}</small></dt><dd>{money(amount)}</dd></div>)}
            <div className="total"><dt>{number} cost</dt><dd>{money(cost.totalCost)}</dd></div>
            <div><dt>Sold for</dt><dd>{money(unit.salePrice)}</dd></div>
            <div className="profit"><dt>Profit</dt><dd>{money(unit.profit)}</dd></div>
          </dl>
          <p className="lp-panel-foot"><span>Example: {num(unit.areaSqFt)} sq ft, in a block of {num(BLOCK_AREA[1])} and a project of {sqft(PROJECT_AREA)}</span></p>
        </div>
      </div>
    </section>
  );
}
