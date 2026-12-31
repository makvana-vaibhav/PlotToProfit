import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Building2, LandPlot, Plus, Search } from "lucide-react";
import { get } from "../../lib/api.js";
import { profitName } from "../../lib/costs.js";
import { useAddParam, useFilters } from "../../lib/filters.js";
import { num, plural, sqyd, tidy } from "../../lib/format.js";
import { inArea, isBuilder } from "../../lib/session.js";
import { useLoad } from "../../lib/useLoad.js";
import { clickableRow } from "../../lib/rows.js";
import Badge from "../../components/Badge.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import Modal from "../../components/Modal.jsx";
import Status from "../../components/Status.jsx";
import ProjectForm, { PROJECT_STATUSES } from "./ProjectForm.jsx";

// Projects: every project with its units and approvals, and for the builder its cost and profit.
export default function Projects() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [filters, setFilter] = useFilters({ status: "", search: "" });
  const [adding, setAdding] = useAddParam("landId");
  const builder = isBuilder();

  // The list itself and, for the builder, the cost report for the money columns (one row per project).
  const { data, loading, error } = useLoad(async () => {
    const [projects, costs, lands] = await Promise.all([
      get("/projects"), builder ? get("/reports/project-cost") : [], get("/lands")
    ]);
    return { lands, projects: projects.map((p) => ({ ...p, cost: costs.find((c) => c.projectId === p.projectId) })) };
  }, []);

  if (!data) return <Status loading={loading} error={error} />;
  const { projects, lands } = data;

  // Filter as you type: by name or location, and by status
  const words = filters.search.trim().toLowerCase();
  const rows = projects.filter((p) =>
    (!filters.status || p.status === filters.status) &&
    (!words || `${p.projectName} ${p.location || ""} ${p.landName || ""}`.toLowerCase().includes(words)));
  const sum = (pick) => rows.reduce((t, p) => t + (pick(p) || 0), 0);
  const columns = builder ? 8 : 5;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Projects</h1>
          <span className="sub">{plural(projects.length, "project")}, {plural(projects.reduce((t, p) => t + p.unitCount, 0), "unit")}</span>
        </div>
        <span className="spacer" />
        {builder && projects.length > 0 && <button className="btn" onClick={() => setAdding(true)}><Plus size={16} aria-hidden="true" />Add project</button>}
      </div>

      {projects.length === 0 ? (
        <div className="card">
          {!builder ? <EmptyState icon={Building2} title="No projects yet" text="The builder adds the projects. They show here with their units." />
            : lands.length === 0
              ? <EmptyState icon={LandPlot} title="Start with the land" text="Add the land you bought. Then you can start a project on all or part of it."
                  action={<Link className="btn" to="/builder/lands?add=1"><Plus size={16} aria-hidden="true" />Add your first land</Link>} />
              : <EmptyState icon={Building2} title="No projects yet" text="Pick a land and how much of it to use. Then add its buildings."
                  action={<button className="btn" onClick={() => setAdding(true)}><Plus size={16} aria-hidden="true" />Add project</button>} />}
        </div>
      ) : (
        <>
          <div className="toolbar">
            <label className="search">Search
              <Search size={16} aria-hidden="true" />
              <input type="search" name="search" value={filters.search} onChange={(e) => setFilter("search", e.target.value)} placeholder="Name, location or land…" autoComplete="off" />
            </label>
            <label>Status
              <select name="status" value={filters.status} onChange={(e) => setFilter("status", e.target.value)}>
                <option value="">All</option>
                {PROJECT_STATUSES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
          </div>

          <div className="table-wrap">
            <table className="stack">
              <thead><tr>
                <th>Project</th><th>Land</th><th>Status</th><th className="right">Units</th><th className="right">Approvals</th>
                {builder && <><th className="right">Total cost (₹)</th><th className="right">Received (₹)</th><th className="right">{profitName(rows)} (₹)</th></>}
              </tr></thead>
              <tbody>
                {rows.length === 0 && <tr><td colSpan={columns} className="empty">No project matches. Clear the search or the status.</td></tr>}
                {rows.map((p) => (
                  <tr key={p.projectId} {...clickableRow(() => navigate(inArea("/projects/" + p.projectId)))} tabIndex={-1}>
                    <td className="t-main">
                      <Link className="row-link" to={inArea("/projects/" + p.projectId)} onClick={(e) => e.stopPropagation()}>{p.projectName}</Link>
                      <div className="muted small">{[p.projectType, p.location].filter(Boolean).join(", ")}</div>
                    </td>
                    <td className="t-hide">{p.landName}<div className="muted small">{sqyd(p.landAreaUsedSqYd)}</div></td>
                    <td><Badge text={p.status} /></td>
                    <td className="right nowrap t-hide">{p.unitCount}<div className="muted small">{p.unitCount > 0 ? `${p.availableCount} to sell` : "none yet"}</div></td>
                    <td className="right nowrap t-hide">{p.approvalsApproved} of {p.approvalsTotal}</td>
                    {builder && (
                      <>
                        <td className="right t-hide">{num(tidy(p.cost?.totalCost))}</td>
                        <td className="right green-text t-hide">{num(tidy(p.cost?.received))}</td>
                        <td className={"right t-amount " + (p.cost?.profit < 0 ? "red-text" : p.cost?.profit > 0 ? "green-text" : "")}>{num(tidy(p.cost?.profit))}</td>
                      </>
                    )}
                  </tr>
                ))}
                {rows.length > 1 && (
                  <tr className="total">
                    <td colSpan="3">Total, {plural(rows.length, "project")}</td>
                    <td className="right t-hide">{sum((p) => p.unitCount)}</td>
                    <td className="right t-hide">{sum((p) => p.approvalsApproved)} of {sum((p) => p.approvalsTotal)}</td>
                    {builder && (
                      <>
                        <td className="right t-hide">{num(tidy(sum((p) => p.cost?.totalCost)))}</td>
                        <td className="right t-hide">{num(tidy(sum((p) => p.cost?.received)))}</td>
                        <td className="right t-amount">{num(tidy(sum((p) => p.cost?.profit)))}</td>
                      </>
                    )}
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {adding && builder && (
        <Modal title="Add project" wide onClose={() => setAdding(false)}>
          <ProjectForm startLandId={params.get("landId")} onCancel={() => setAdding(false)} onSaved={(id) => navigate(inArea("/projects/" + id))} />
        </Modal>
      )}
    </>
  );
}
