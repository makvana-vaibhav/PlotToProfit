import { Link } from "react-router-dom";
import { Box } from "lucide-react";
import Elevation from "./Elevation.jsx";

// The way into the 3D view of a project: its buildings on blueprint blue, with a button.
//
//   <BlueprintCard name="Shivam Heights" to="?tab=3d" buildings={buildings} units={units} />
export default function BlueprintCard({ name, to, buildings, units }) {
  return (
    <Link to={to} className="blueprint blueprint-card">
      <div>
        <b>See {name} in 3D</b>
        <span>Turn it around, open a floor, or switch to the blueprint.</span>
        <span className="btn"><Box size={17} aria-hidden="true" />Open the 3D view</span>
      </div>
      <div className="drawing"><Elevation buildings={buildings} units={units} build /></div>
    </Link>
  );
}
