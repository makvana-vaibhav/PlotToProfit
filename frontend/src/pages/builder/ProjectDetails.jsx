import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Box, Building2, CalendarDays, LandPlot, MapPin, Pencil, Plus } from "lucide-react";
import { get } from "../../lib/api.js";
import { projectCosts } from "../../lib/costs.js";
import { showDate, sqyd } from "../../lib/format.js";
import { inArea, isBuilder } from "../../lib/session.js";
import { useLoad } from "../../lib/useLoad.js";
import { ApprovalPanel } from "../../components/ApprovalList.jsx";
import Badge from "../../components/Badge.jsx";
import Choice from "../../components/Choice.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import Modal from "../../components/Modal.jsx";
import Papers from "../../components/Papers.jsx";
import Status from "../../components/Status.jsx";
import Tabs from "../../components/Tabs.jsx";
import { ProjectExplorer } from "../../components/Views3D.jsx";
import BuildingsTab from "./project/BuildingsTab.jsx";
import { AttendanceTab, ExpensesTab, PurchasesTab, SalesTab } from "./project/LedgerTabs.jsx";
import Overview from "./project/Overview.jsx";
import UnitsTab from "./project/UnitsTab.jsx";
import ProjectForm from "./ProjectForm.jsx";

// A project has ten things to look at. They are grouped into six tabs, so the row stays short on a
// phone; a tab with more than one part shows a second, smaller row of buttons.
// The open part is kept in the address (?tab=units), so Back from a unit returns to it.
const TABS = [
  { name: "Overview", parts: [{ key: "overview" }] },
  { name: "Buildings", parts: [{ key: "buildings", name: "Buildings" }, { key: "units", name: "Units" }] },
  { name: "3D view", parts: [{ key: "3d" }] },
  { name: "Approvals", parts: [{ key: "approvals", name: "Approvals" }, { key: "papers", name: "Papers and drawings" }] },
  { name: "Costs", parts: [{ key: "purchases", name: "Purchases" }, { key: "expenses", name: "Expenses" }, { key: "attendance", name: "Attendance" }] },
  { name: "Sales", parts: [{ key: "sales" }] }
];

export default function ProjectDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [editing, setEditing] = useState(false);
  const builder = isBuilder();

  const tab = TABS.find((t) => t.parts.some((p) => p.key === params.get("tab"))) || TABS[0];
  const part = tab.parts.find((p) => p.key === params.get("tab")) || tab.parts[0];
  const open = (key) => setParams(key === "overview" ? {} : { tab: key }, { replace: true });

  // Everything about this one project, loaded together.
  const { data, loading, error, reload } = useLoad(async () => {
    const [project, report, buildings, units, purchases, expenses, attendance, sales] = await Promise.all([
      get("/projects/" + id),
      builder ? get("/reports/project-cost", { projectId: id }) : [],
      get("/buildings", { projectId: id }),
      get("/units", { projectId: id }),
      get("/purchases", { projectId: id }),
      get("/expenses", { projectId: id }),
      get("/attendance", { projectId: id }),
      get("/sales", { projectId: id })
    ]);
    // The report with the profit is the builder's; for the accountant the costs are added up here
    const cost = builder ? report[0] : projectCosts({ project, purchases, expenses, attendance });
    return { project, cost, buildings, units, purchases, expenses, attendance, sales };
  }, [id]);

  if (!data) return <Status loading={loading} error={error} />;
  const { project, buildings, units, purchases, expenses, attendance, sales } = data;
  const addBuilding = `/builder/projects/${project.projectId}/buildings/new`;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{project.projectName}<Badge text={project.status} /></h1>
          <div className="meta">
            <span><Building2 size={16} aria-hidden="true" />{project.projectType}</span>
            {project.location && <span><MapPin size={16} aria-hidden="true" />{project.location}</span>}
            <span><LandPlot size={16} aria-hidden="true" /><span>{sqyd(project.landAreaUsedSqYd)} of <Link to={inArea("/lands/" + project.landId)}>{project.landName}</Link></span></span>
            {project.startDate && <span className="hide-phone"><CalendarDays size={16} aria-hidden="true" />Started {showDate(project.startDate)}</span>}
          </div>
        </div>
        <span className="spacer" />
        {builder && (
          <>
            <button type="button" className="btn btn-light" onClick={() => setEditing(true)}><Pencil size={16} aria-hidden="true" />Edit</button>
            {/* Light on the overview of a new project, where the next step has the cobalt button */}
            <Link className={"btn" + (project.unitCount === 0 ? " btn-light" : "")} to={addBuilding}><Plus size={16} aria-hidden="true" />Add building</Link>
          </>
        )}
      </div>

      <Tabs tabs={TABS.map((t) => t.name)} value={tab.name} onChange={(name) => open(TABS.find((t) => t.name === name).parts[0].key)}
        counts={{ Buildings: buildings.length, Sales: sales.length }} />
      {tab.parts.length > 1 && (
        <Choice view className="sub-tabs" label={tab.name}>
          {tab.parts.map((p) => <button key={p.key} type="button" aria-pressed={p === part} onClick={() => open(p.key)}>{p.name}</button>)}
        </Choice>
      )}

      {part.key === "overview" && <Overview data={data} />}
      {part.key === "buildings" && <BuildingsTab project={project} buildings={buildings} units={units} reload={reload} />}
      {part.key === "units" && <UnitsTab project={project} buildings={buildings} units={units} reload={reload} />}
      {part.key === "3d" && (buildings.length > 0
        ? <ProjectExplorer project={project} buildings={buildings} units={units} unitPath={(u) => inArea("/units/" + u.unitId)} />
        : <div className="card"><EmptyState icon={Box} title="Nothing to draw yet" text="Add a building with its floors and units. It is drawn here at once."
            action={builder && <Link className="btn" to={addBuilding}><Plus size={16} aria-hidden="true" />Add a building</Link>} /></div>)}
      {part.key === "approvals" && (
        <div className="card narrow">
          <h3>Government approvals <span className="muted small">{project.approvalsApproved} of {project.approvalsTotal} approved</span></h3>
          {project.approvalsTotal > 0 && <div className="floors" style={{ marginBottom: 14 }} aria-hidden="true">{Array.from({ length: project.approvalsTotal }, (_, i) => <i key={i} className={i < project.approvalsApproved ? "built" : ""} />)}</div>}
          <ApprovalPanel projectId={project.projectId} onChanged={reload} />
        </div>
      )}
      {part.key === "papers" && (
        <div className="card narrow">
          <h3>Papers and drawings</h3>
          <p className="muted small">The architect's plans, the structure drawings and anything else for this project. The supervisor can open them on site.</p>
          <Papers projectId={project.projectId} empty="No drawings yet. Add the approved plan first." />
        </div>
      )}
      {part.key === "purchases" && <PurchasesTab project={project} purchases={purchases} />}
      {part.key === "expenses" && <ExpensesTab project={project} expenses={expenses} />}
      {part.key === "attendance" && <AttendanceTab project={project} attendance={attendance} />}
      {part.key === "sales" && <SalesTab project={project} sales={sales} />}

      {editing && (
        <Modal title="Edit project" wide onClose={() => setEditing(false)}>
          <ProjectForm project={project} onCancel={() => setEditing(false)}
            onSaved={() => { setEditing(false); reload(); }} onDeleted={() => navigate(inArea("/projects"))} />
        </Modal>
      )}
    </>
  );
}
