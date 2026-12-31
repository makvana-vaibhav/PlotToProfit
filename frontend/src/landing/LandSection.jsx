import { useMemo, useState } from "react";
import { money, percent, sqyd } from "../lib/format.js";
import { LandPlan } from "../components/Views3D.jsx";
import { landCost, LAND, PROJECT } from "./example.js";
import Near from "./Near.jsx";

// The papers the app lists for every land (DOCS/06_Rebuild_Plan.md, M1)
const PAPERS = ["Sale deed", "7/12 and 8A extract", "Title clearance report", "NA order", "Property tax receipt", "Seller's ID proof"];

// "How much is left?": the app's own land plan with a slider, and a checklist of papers that can be ticked.
export default function LandSection() {
  const [used, setUsed] = useState(PROJECT.landAreaUsedSqYd);
  const [checked, setChecked] = useState(PAPERS.slice(0, 4));
  const projects = useMemo(() => [{ ...PROJECT, landAreaUsedSqYd: used }], [used]);
  const tick = (paper) => setChecked((before) => (before.includes(paper) ? before.filter((p) => p !== paper) : [...before, paper]));

  return (
    <section id="land" className="lp-section" aria-labelledby="land-title">
      <div className="lp-wrap">
        <div className="lp-head">
          <h2 id="land-title">I bought <span className="nowrap">{sqyd(LAND.areaSqYd)}.</span> How much is left to build on?</h2>
          <p>Give each project the part of the land it stands on. It carries that part of the price, and the rest stays free for your next one.</p>
        </div>

        <div className="lp-land">
          <div>
            <label className="lp-slider">
              <span>Land for {PROJECT.projectName}</span>
              <input type="range" name="land" min="200" max={LAND.areaSqYd} step="50" value={used} aria-valuetext={sqyd(used)}
                onChange={(e) => setUsed(Number(e.target.value))} style={{ "--at": ((used - 200) / (LAND.areaSqYd - 200)) * 100 + "%" }} />
            </label>
            <Near className="lp-land-plan"><LandPlan areaSqYd={LAND.areaSqYd} projects={projects} /></Near>
            <p className="lp-result">
              <span>Land cost of {PROJECT.projectName}<small>{percent(used, LAND.areaSqYd)} of the {money(landCost(LAND.areaSqYd))} you paid, with stamp duty and other charges</small></span>
              <output>{money(landCost(used))}</output>
            </p>
          </div>

          <fieldset className="lp-papers">
            <legend>Are its papers complete?</legend>
            <p aria-live="polite"><b>{checked.length} of {PAPERS.length}</b> {checked.length === PAPERS.length ? "checked, nothing is missing" : "checked"}</p>
            {PAPERS.map((paper) => (
              <label key={paper}>
                <input type="checkbox" name="paper" checked={checked.includes(paper)} onChange={() => tick(paper)} />
                {paper}
              </label>
            ))}
            <small>Keep a photo or PDF of each one here. The app stores them; your advocate says whether they are in order.</small>
          </fieldset>
        </div>
      </div>
    </section>
  );
}
