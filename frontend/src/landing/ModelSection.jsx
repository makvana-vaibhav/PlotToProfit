import { ProjectExplorer } from "../components/Views3D.jsx";
import { BLOCKS, PROJECT, UNITS } from "./example.js";
import Near from "./Near.jsx";

// "Walk round it before it stands": the app's real 3D view, with the example project in it.
export default function ModelSection() {
  return (
    <section id="model" className="lp-section lp-model" aria-labelledby="model-title">
      <div className="lp-wrap">
        <div className="lp-head">
          <h2 id="model-title">Walk round it before it stands</h2>
          <p>This is the app's own 3D view, so try it. Turn the model, tap a flat, lift the floors apart, or roll the blueprint down over it. All of it is drawn from your list of units.</p>
        </div>
      </div>
      <Near className="lp-explorer"><ProjectExplorer project={PROJECT} buildings={BLOCKS} units={UNITS} /></Near>
      <div className="lp-wrap">
        <p className="lp-model-note">Block A is finished. Block B is on its third floor, and the dashed lines are what is still to come. The drawings are for illustration, not approved plans.</p>
      </div>
    </section>
  );
}
