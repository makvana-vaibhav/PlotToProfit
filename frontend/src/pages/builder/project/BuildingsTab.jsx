import { useState } from "react";
import { Link } from "react-router-dom";
import { Building2, Pencil, Plus } from "lucide-react";
import { plural, sqft } from "../../../lib/format.js";
import { isBuilder } from "../../../lib/session.js";
import Badge from "../../../components/Badge.jsx";
import EmptyState from "../../../components/EmptyState.jsx";
import Modal from "../../../components/Modal.jsx";
import UnitGrid from "../../../components/UnitGrid.jsx";
import BuildingForm from "./BuildingForm.jsx";

// Every building of the project: how high it is by now, and how many of its units are sold.
export default function BuildingsTab({ project, buildings, units, reload }) {
  const [editing, setEditing] = useState(null);
  const newBuilding = `/builder/projects/${project.projectId}/buildings/new`;

  if (buildings.length === 0) {
    return (
      <div className="card">
        <EmptyState icon={Building2} title="No buildings yet"
          text={isBuilder() ? "Say how many floors a building has and what is on each. All its units are made and numbered for you." : "The builder adds the buildings and their units."}
          action={isBuilder() && <Link className="btn" to={newBuilding}><Plus size={16} aria-hidden="true" />Add a building</Link>} />
      </div>
    );
  }

  return (
    <>
      <div className="building-cards">
        {buildings.map((b) => {
          const mine = units.filter((u) => u.buildingId === b.buildingId);
          return (
            <section key={b.buildingId} className="building-card">
              <FloorStack built={b.floorsBuilt} floors={b.floorCount} />
              <div className="building-body">
                <div className="top">
                  <div>
                    <h3>{b.buildingName}</h3>
                    <span className="muted small">{b.buildingType}, {b.floorsBuilt} of {plural(b.floorCount, b.buildingType === "Row Houses" ? "storey" : "floor")} built</span>
                  </div>
                  <Badge text={b.status} />
                </div>
                {mine.length > 0 ? (
                  <>
                    <UnitGrid units={mine} compact legend={false} />
                    <div className="figures">
                      <div><span>Units</span><b>{b.unitCount}</b></div>
                      <div><span>Booked or sold</span><b>{b.bookedCount + b.soldCount}</b></div>
                      <div><span>Area</span><b>{sqft(b.totalAreaSqFt)}</b></div>
                    </div>
                  </>
                ) : <p className="muted small" style={{ margin: 0 }}>No units in it yet.</p>}
                <div className="card-actions">
                  {mine.length > 0 && <Link className="btn btn-light btn-sm" to={`?tab=units&building=${b.buildingId}`} replace>See units</Link>}
                  {isBuilder() && (
                    <>
                      <button type="button" className="btn btn-light btn-sm" onClick={() => setEditing(b)} aria-label={`Update ${b.buildingName}`}><Pencil size={14} aria-hidden="true" />Update</button>
                      <Link className="btn btn-light btn-sm" to={`/builder/projects/${project.projectId}/buildings/${b.buildingId}/units`}><Plus size={14} aria-hidden="true" />Add units</Link>
                    </>
                  )}
                </div>
              </div>
            </section>
          );
        })}
      </div>

      {editing && (
        <Modal title={"Update " + editing.buildingName} onClose={() => setEditing(null)}>
          <BuildingForm building={editing} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />
        </Modal>
      )}
    </>
  );
}

// The building from the side: a solid bar for each floor built, a dashed one for each still to come.
// A very tall building shows at most 16 bars, in the right proportion.
function FloorStack({ built, floors }) {
  const bars = Math.min(floors, 16);
  const solid = built === floors ? bars : Math.min(Math.round((built / floors) * bars), bars - 1);
  return (
    <div className="floor-stack" aria-hidden="true">
      {Array.from({ length: bars }, (_, i) => <i key={i} className={bars - i <= solid ? "built" : ""} />)}
    </div>
  );
}
