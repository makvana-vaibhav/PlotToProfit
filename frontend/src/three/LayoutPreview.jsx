import { useEffect, useMemo, useRef } from "react";
import { RotateCcw, RotateCw } from "lucide-react";
import { plural } from "../lib/format.js";
import FlatElevation from "./FlatElevation.jsx";
import { prefersLessMotion, useScene } from "./hooks.js";
import { unitKey } from "./plan.js";
import "./three.css";

// A small model of the building that is being typed in the layout form. It follows the form while you type:
// a new unit grows into its place, a removed one sinks away, the others move over.
//
//   <LayoutPreview buildingType="Residential Block" floorCount={5} units={units} />
//
// The units don't need an id yet: [{ unitNumber, unitType, configuration, floorNumber, areaSqFt }].
export default function LayoutPreview({ buildingType, floorCount, units = [] }) {
  const boxRef = useRef(null);
  const [scene, state] = useScene(boxRef, (engine, box) => engine.createSiteScene(box, { still: prefersLessMotion(), compact: true }));

  // Only what changes the picture. Typing a price, for instance, leaves the model alone.
  const signature = JSON.stringify([buildingType, floorCount, units.map((u) => [unitKey(u), u.unitType, u.configuration, u.floorNumber, u.areaSqFt])]);
  const buildings = useMemo(() => [{ buildingType, floorCount: Number(floorCount) || 1, buildingName: "" }], [buildingType, floorCount]);

  useEffect(() => {
    if (!scene) return;
    // A short wait, so that typing "1050" doesn't draw 1, 10, 105 and 1050 one after the other
    const timer = setTimeout(() => scene.setData({ buildings, units, landSqFt: 0 }), 90);
    return () => clearTimeout(timer);
  }, [scene, signature]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="d3-preview">
      <div className="d3-box" ref={boxRef} role="img" aria-label={`Preview: ${plural(units.length, "unit")} on ${plural(Number(floorCount) || 1, "floor")}`} hidden={state === "none"} />
      {state === "loading" && <p className="d3-wait">Setting up the model…</p>}
      {state === "none" && <FlatElevation buildings={buildings} units={units} />}
      {state === "ready" && (
        <div className="d3-tools" role="group" aria-label="Turn the model">
          <button type="button" aria-label="Turn left" title="Turn left" onClick={() => scene.turn(-0.6)}><RotateCw size={16} aria-hidden="true" /></button>
          <button type="button" aria-label="Turn right" title="Turn right" onClick={() => scene.turn(0.6)}><RotateCcw size={16} aria-hidden="true" /></button>
        </div>
      )}
    </div>
  );
}
