import { Link } from "react-router-dom";
import { CircleCheck, Stamp } from "lucide-react";
import { get } from "../../lib/api.js";
import { expiryFlag, needsWork } from "../../lib/approvals.js";
import { useFilters } from "../../lib/filters.js";
import { plural } from "../../lib/format.js";
import { inArea, isBuilder } from "../../lib/session.js";
import { useLoad } from "../../lib/useLoad.js";
import ApprovalList from "../../components/ApprovalList.jsx";
import Choice from "../../components/Choice.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import Status from "../../components/Status.jsx";

// Approvals: the government permissions of every land and project on one page, under the land or
// project each belongs to. It opens on what still needs work.
export default function Approvals() {
  const [filters, setFilter] = useFilters({ show: "work" });
  const { data, loading, error, reload } = useLoad(() => get("/approvals"), []);
  if (!data) return <Status loading={loading} error={error} />;

  const shows = {
    work: { label: "Still to do", rows: data.filter(needsWork) },
    applied: { label: "Waiting", rows: data.filter((a) => a.status === "Applied") },
    expiring: { label: "Running out", rows: data.filter(expiryFlag) },
    all: { label: "All", rows: data }
  };
  const show = shows[filters.show] || shows.work;

  // One group per project or land: { name, kind, to, rows, every }
  const groups = new Map();
  for (const a of show.rows) {
    const key = a.projectId ? "p" + a.projectId : "l" + a.landId;
    if (!groups.has(key)) {
      groups.set(key, {
        name: a.projectId ? a.projectName : a.landName, kind: a.projectId ? "Project" : "Land",
        to: a.projectId ? inArea(`/projects/${a.projectId}?tab=approvals`) : inArea("/lands/" + a.landId), rows: [],
        every: data.filter((x) => x.projectId === a.projectId && x.landId === a.landId) // also the ones not shown now
      });
    }
    groups.get(key).rows.push(a);
  }
  const approved = data.filter((a) => a.status === "Approved").length;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Approvals</h1>
          <span className="sub">{approved} of {plural(data.length, "approval")} in hand</span>
        </div>
      </div>

      {data.length === 0 ? (
        <div className="card">
          <EmptyState icon={Stamp} title="No approvals to follow yet"
            text="When a land or a project is added, the approvals it usually needs are listed here for you."
            action={isBuilder() && <Link className="btn" to="/builder/lands?add=1">Add land</Link>} />
        </div>
      ) : (
        <>
          <div className="toolbar">
            <Choice view label="Show">
              {Object.entries(shows).map(([key, s]) => (
                <button key={key} type="button" aria-pressed={s === show} onClick={() => setFilter("show", key)}>{s.label} <span className="count">{s.rows.length}</span></button>
              ))}
            </Choice>
          </div>

          {groups.size === 0 && (
            <div className="card">
              <EmptyState icon={CircleCheck} title={filters.show === "expiring" ? "Nothing is running out" : filters.show === "applied" ? "Nothing is waiting for an answer" : "Every approval is in hand"}
                text="Approvals that run out within 30 days show here by themselves." />
            </div>
          )}
          <div className="approval-groups">
            {[...groups.values()].map((g) => (
              <section key={g.to} className="card">
                <h3><span>{g.name} <span className="muted small">{g.every.filter((a) => a.status === "Approved").length} of {g.every.length} approved</span></span><Link to={g.to} aria-label={`Open ${g.name}`}>Open {g.kind.toLowerCase()}</Link></h3>
                {/* One step per approval, solid when it is in hand */}
                <div className="floors" aria-hidden="true">{[...g.every].sort((a, b) => (b.status === "Approved") - (a.status === "Approved")).map((a) => <i key={a.approvalId} className={a.status === "Approved" ? "built" : ""} />)}</div>
                <ApprovalList approvals={g.rows} onChanged={reload} />
              </section>
            ))}
          </div>
        </>
      )}
    </>
  );
}
