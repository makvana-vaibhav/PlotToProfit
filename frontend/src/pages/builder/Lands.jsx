import { Link, useNavigate } from "react-router-dom";
import { FileCheck2, LandPlot, MapPin, Plus } from "lucide-react";
import { get } from "../../lib/api.js";
import { useAddParam } from "../../lib/filters.js";
import { money, plural, sqyd } from "../../lib/format.js";
import { inArea, isBuilder } from "../../lib/session.js";
import { useLoad } from "../../lib/useLoad.js";
import AreaBar from "../../components/AreaBar.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import Modal from "../../components/Modal.jsx";
import Status from "../../components/Status.jsx";
import LandForm from "./LandForm.jsx";

// Lands: every land the builder bought, how much of it is used by projects and how much is left.
// This is where the work starts: a project is always on a land.
export default function Lands() {
  const navigate = useNavigate();
  const [adding, setAdding] = useAddParam();
  const { data: lands, loading, error } = useLoad(() => get("/lands"), []);

  if (!lands) return <Status loading={loading} error={error} />;
  const sum = (pick) => lands.reduce((t, l) => t + pick(l), 0);
  const addButton = isBuilder() && <button className="btn" onClick={() => setAdding(true)}><Plus size={16} aria-hidden="true" />Add land</button>;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Land</h1>
          <span className="sub">{lands.length === 0 ? "Where every project starts" : `${plural(lands.length, "land")}, ${sqyd(sum((l) => l.leftSqYd))} left to build on`}</span>
        </div>
        <span className="spacer" />
        {lands.length > 0 && addButton}
      </div>

      {lands.length === 0 ? (
        <div className="card">
          <EmptyState icon={LandPlot} title="No land yet"
            text={isBuilder() ? "Add the land you bought: its size and what it cost. Then start a project on all or part of it." : "The builder adds the land. It shows here with its papers."} action={addButton} />
        </div>
      ) : (
        <div className="project-cards">
          {lands.map((l) => (
            <Link key={l.landId} to={inArea("/lands/" + l.landId)} className="project-card">
              <div className="top">
                <div>
                  <h3>{l.landName}</h3>
                  {l.location && <div className="meta"><span><MapPin size={14} aria-hidden="true" />{l.location}</span></div>}
                </div>
                <span className="card-figure">{sqyd(l.areaSqYd)}</span>
              </div>
              <AreaBar total={l.areaSqYd} used={l.usedSqYd} />
              <div className="figures">
                <div><span>Cost</span><b>{money(l.totalCost)}</b></div>
                <div><span>Projects</span><b>{l.projectCount}</b></div>
                <div><span>Papers checked</span><b className={l.papersTotal > 0 && l.papersVerified === l.papersTotal ? "green-text" : ""}>
                  {l.papersVerified} of {l.papersTotal}{l.papersTotal > 0 && l.papersVerified === l.papersTotal && <FileCheck2 size={15} aria-hidden="true" style={{ marginLeft: 5, verticalAlign: -2 }} />}
                </b></div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {adding && isBuilder() && (
        <Modal title="Add land" wide onClose={() => setAdding(false)}>
          <LandForm onCancel={() => setAdding(false)} onSaved={(id) => navigate(inArea("/lands/" + id))} />
        </Modal>
      )}
    </>
  );
}
