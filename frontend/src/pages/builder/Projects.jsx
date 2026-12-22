import { Link, useNavigate } from "react-router-dom";
import { Building2, FileText, Plus, Search } from "lucide-react";
import { get } from "../../lib/api.js";
import { useAddParam, useFilters } from "../../lib/filters.js";
import { money, num, plural } from "../../lib/format.js";
import { quotationNumber } from "../../lib/estimate.js";
import { useLoad } from "../../lib/useLoad.js";
import { clickableRow } from "../../lib/rows.js";
import Badge from "../../components/Badge.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import Modal from "../../components/Modal.jsx";
import Status from "../../components/Status.jsx";
import ProjectForm, { PROJECT_STATUSES } from "./ProjectForm.jsx";

// S4 Projects: every project with its units, cost and profit. Add a project with its land.
export default function Projects() {
  const navigate = useNavigate();
  const [filters, setFilter] = useFilters({ status: "", search: "" });
  const [adding, setAdding] = useAddParam();

  // The list itself, and the cost report for the money columns (one row per project).
  // Approved quotations are the quickest start: making one a project also makes its units.
  const { data: all, loading, error } = useLoad(async () => {
    const [projects, costs, approved] = await Promise.all([get("/projects"), get("/reports/project-cost"), get("/quotations", { status: "Approved" })]);
    return { approved, projects: projects.map((p) => ({ ...p, cost: costs.find((c) => c.projectId === p.projectId) })) };
  }, []);

  if (!all) return <Status loading={loading} error={error} />;
  const data = all.projects;

  // Filter as you type: by name or location, and by status
  const words = filters.search.trim().toLowerCase();
  const rows = data.filter((p) =>
    (!filters.status || p.status === filters.status) &&
    (!words || (p.projectName + " " + (p.location || "")).toLowerCase().includes(words)));
  const sum = (pick) => rows.reduce((t, p) => t + (pick(p) || 0), 0);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Projects</h1>
          <span className="sub">{plural(data.length, "project")}, {plural(sum((p) => p.unitCount), "unit")}</span>
        </div>
        <span className="spacer" />
        <button className="btn" onClick={() => setAdding(true)}><Plus size={16} aria-hidden="true" />Add project</button>
      </div>

      {data.length === 0 ? (
        <div className="card">
          <EmptyState icon={Building2} title="No projects yet" text="Start from a quotation and its units are made for you, or add a project with its land and then its units."
            action={<button className="btn" onClick={() => setAdding(true)}><Plus size={16} aria-hidden="true" />Add project</button>} />
        </div>
      ) : (
        <>
          <div className="toolbar">
            <label className="search">Search
              <Search size={16} aria-hidden="true" />
              <input type="search" name="search" value={filters.search} onChange={(e) => setFilter("search", e.target.value)} placeholder="Name or location…" autoComplete="off" />
            </label>
            <label>Status
              <select name="status" value={filters.status} onChange={(e) => setFilter("status", e.target.value)}>
                <option value="">All</option>
                {PROJECT_STATUSES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
          </div>

          <div className="table-wrap">
            <table>
              <thead><tr>
                <th>Project</th><th>Type</th><th>Status</th>
                <th className="right">Units</th><th className="right">Available</th><th className="right">Booked</th><th className="right">Sold</th>
                <th className="right">Total cost (₹)</th><th className="right">Received (₹)</th><th className="right">Profit (₹)</th>
              </tr></thead>
              <tbody>
                {rows.length === 0 && <tr><td colSpan="10" className="empty">No project matches. Clear the search or the status.</td></tr>}
                {rows.map((p) => (
                  <tr key={p.projectId} {...clickableRow(() => navigate("/builder/projects/" + p.projectId))} tabIndex={-1}>
                    <td>
                      <Link className="row-link" to={"/builder/projects/" + p.projectId} onClick={(e) => e.stopPropagation()}>{p.projectName}</Link>
                      {p.location && <div className="muted small">{p.location}</div>}
                    </td>
                    <td>{p.projectType}</td>
                    <td><Badge text={p.status} /></td>
                    <td className="right">{p.unitCount}</td>
                    <td className="right">{p.availableCount}</td>
                    <td className="right">{p.bookedCount}</td>
                    <td className="right">{p.soldCount}</td>
                    <td className="right">{num(p.cost?.totalCost)}</td>
                    <td className="right green-text">{num(p.cost?.received)}</td>
                    <td className={"right " + (p.cost?.profit < 0 ? "red-text" : p.cost?.profit > 0 ? "green-text" : "")}>{num(p.cost?.profit)}</td>
                  </tr>
                ))}
                {rows.length > 1 && (
                  <tr className="total">
                    <td colSpan="3">Total, {plural(rows.length, "project")}</td>
                    <td className="right">{sum((p) => p.unitCount)}</td>
                    <td className="right">{sum((p) => p.availableCount)}</td>
                    <td className="right">{sum((p) => p.bookedCount)}</td>
                    <td className="right">{sum((p) => p.soldCount)}</td>
                    <td className="right">{num(sum((p) => p.cost?.totalCost))}</td>
                    <td className="right">{num(sum((p) => p.cost?.received))}</td>
                    <td className="right">{num(sum((p) => p.cost?.profit))}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {adding && (
        <Modal title="Add project" wide onClose={() => setAdding(false)}>
          <StartFromQuotation approved={all.approved} />
          <h3 className="form-section" style={{ marginBottom: 16 }}>Or add a project with its land</h3>
          <ProjectForm onCancel={() => setAdding(false)} onSaved={(id) => navigate("/builder/projects/" + id + "?tab=units")} />
        </Modal>
      )}
    </>
  );
}

// The first choice when adding a project: an approved quotation already has the land and every unit,
// so making it a project needs no separate step for the units.
function StartFromQuotation({ approved }) {
  return (
    <div className="start-plan">
      <h3><FileText size={18} aria-hidden="true" />Start from a quotation</h3>
      {approved.length > 0 ? (
        <>
          <p className="muted small">Its land and units are copied in one step. The estimated costs are not.</p>
          <ul>
            {approved.map((q) => (
              <li key={q.quotationId}>
                <Link to={`/builder/quotations/${q.quotationId}?convert=1`}>{quotationNumber(q.quotationId)} {q.quotationName}</Link>
                <span className="muted small">{plural(q.unitCount, "unit")}, expected profit {money(q.expectedProfit)}</span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="muted small">
          No approved quotation yet. <Link to="/builder/quotations/new">Make a quotation</Link> to see the expected profit first;
          once it is approved, its units are made for you when it becomes a project.
        </p>
      )}
    </div>
  );
}
