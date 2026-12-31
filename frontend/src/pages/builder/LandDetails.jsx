import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Building2, CalendarDays, Hash, MapPin, Pencil, Phone, Plus, UserRound } from "lucide-react";
import { get } from "../../lib/api.js";
import { inWords, money, percent, plural, showDate, sqyd } from "../../lib/format.js";
import { inArea, isBuilder } from "../../lib/session.js";
import { useLoad } from "../../lib/useLoad.js";
import { ApprovalPanel } from "../../components/ApprovalList.jsx";
import Badge from "../../components/Badge.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import Modal from "../../components/Modal.jsx";
import Papers from "../../components/Papers.jsx";
import StatTile from "../../components/StatTile.jsx";
import Status from "../../components/Status.jsx";
import { LandPlan } from "../../components/Views3D.jsx";
import LandForm from "./LandForm.jsx";

// Land details: how the land is shared between projects, what it cost, its papers and its NA permission.
export default function LandDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const { data, loading, error, reload } = useLoad(async () => {
    const [land, projects] = await Promise.all([get("/lands/" + id), get("/projects")]);
    return { land, projects: projects.filter((p) => p.landId === land.landId) };
  }, [id]);

  if (!data) return <Status loading={loading} error={error} />;
  const { land, projects } = data;
  const projectPath = (p) => inArea("/projects/" + p.projectId);
  const full = land.leftSqYd <= 0;
  const startLink = isBuilder() && !full && (
    <Link className="btn" to={inArea("/projects?add=1&landId=" + land.landId)}><Plus size={16} aria-hidden="true" />Start a project here</Link>
  );

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{land.landName}</h1>
          <div className="meta">
            {land.location && <span><MapPin size={16} aria-hidden="true" />{land.location}</span>}
            {land.surveyNumber && <span><Hash size={16} aria-hidden="true" />Survey number {land.surveyNumber}</span>}
            {land.sellerName && <span><UserRound size={16} aria-hidden="true" />Bought from {land.sellerName}</span>}
            {land.sellerPhone && <span><Phone size={16} aria-hidden="true" /><a href={"tel:" + land.sellerPhone}>{land.sellerPhone}</a></span>}
            {land.purchaseDate && <span><CalendarDays size={16} aria-hidden="true" />{showDate(land.purchaseDate)}</span>}
          </div>
        </div>
        <span className="spacer" />
        {isBuilder() && <button className="btn btn-light" onClick={() => setEditing(true)}><Pencil size={16} aria-hidden="true" />Edit</button>}
        {projects.length > 0 && startLink /* with no project yet, the button is in the panel below */}
      </div>

      <div className="kpis">
        <StatTile label="The land cost" value={land.totalCost}
          note={land.otherCharges > 0 ? `${money(land.price)} price + ${money(land.otherCharges)} charges` : inWords(land.totalCost) || "price and charges"} />
        <StatTile label="Size" count={sqyd(land.areaSqYd)} note={`${money(Math.round(land.totalCost / land.areaSqYd))} per sq yd`} />
        <StatTile label="Left to build on" count={sqyd(land.leftSqYd)} note={full ? "all of it is used" : `${percent(land.leftSqYd, land.areaSqYd)} of the land`} />
        <StatTile label="Papers checked" count={`${land.papersVerified} of ${land.papersTotal}`} tone={land.papersTotal > 0 && land.papersVerified === land.papersTotal ? "green" : undefined}
          note={land.papersVerified === land.papersTotal ? "all in order" : `${land.papersTotal - land.papersVerified} still to check`} />
      </div>

      <div className="two-col">
        <div>
          <div className="card">
            <h3>How the land is used</h3>
            <LandPlan areaSqYd={land.areaSqYd} projects={projects} projectPath={projectPath} />
          </div>
          <div className="card">
            <h3>Papers</h3>
            <p className="muted small">Keep each paper here and tick it once you have checked it. The app stores them; ask your advocate whether they are in order.</p>
            <Papers landId={land.landId} onChanged={reload} />
          </div>
        </div>
        <div>
          <div className="card">
            <h3>Projects on it</h3>
            {projects.length === 0
              ? <EmptyState icon={Building2} title="Nothing planned here yet" text={isBuilder() ? "Use all of the land, or a part and keep the rest for later." : undefined} action={startLink} />
              : projects.map((p) => (
                <Link key={p.projectId} to={projectPath(p)} className="list-item">
                  <div><b>{p.projectName}</b><div className="muted small">{sqyd(p.landAreaUsedSqYd)}, {plural(p.unitCount, "unit")}, land cost {money(p.landCost)}</div></div>
                  <Badge text={p.status} />
                </Link>
              ))}
          </div>
          <div className="card">
            <h3>Approvals for the land</h3>
            <ApprovalPanel landId={land.landId} />
          </div>
          {land.notes && <div className="card"><h3>Notes</h3><p style={{ margin: 0, whiteSpace: "pre-line" }}>{land.notes}</p></div>}
        </div>
      </div>

      {editing && (
        <Modal title={"Edit " + land.landName} wide onClose={() => setEditing(false)}>
          <LandForm land={land} onCancel={() => setEditing(false)}
            onSaved={() => { setEditing(false); reload(); }} onDeleted={() => navigate(inArea("/lands"))} />
        </Modal>
      )}
    </>
  );
}
