import { Fragment } from "react";
import { Box, Building2, MapPin } from "lucide-react";
import { get } from "../../lib/api.js";
import { groupByFloor } from "../../lib/building.js";
import { useFilters } from "../../lib/filters.js";
import { floorName, plural, sqft, unitKind } from "../../lib/format.js";
import { useLoad } from "../../lib/useLoad.js";
import Badge from "../../components/Badge.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import Papers from "../../components/Papers.jsx";
import Status from "../../components/Status.jsx";
import Tabs from "../../components/Tabs.jsx";
import UnitGrid, { UnitLegend } from "../../components/UnitGrid.jsx";
import { ProjectExplorer } from "../../components/Views3D.jsx";

// The word in the address (?tab=3d) and the name on the tab, as on the builder's project page
const TABS = { units: "Units", "3d": "3D view", papers: "Drawings", workers: "Workers" };

// My project: what a supervisor may look at. The units, the building in 3D, the drawings to work
// from, and the workers. No prices, costs or buyers: the API leaves them out for this login anyway.
export default function MyProject() {
  // The open tab is in the address (?tab=), so Back and links keep it
  const [filters, setFilter] = useFilters({ tab: "units" });
  const tab = TABS[filters.tab] ? filters.tab : "units";
  const { data, loading, error } = useLoad(async () => {
    const [projects, workers] = await Promise.all([get("/projects"), get("/workers", { isActive: true })]);
    const project = projects[0];
    const [buildings, units] = await Promise.all([get("/buildings", { projectId: project.projectId }), get("/units", { projectId: project.projectId })]);
    return { project, buildings, units, workers };
  }, []);

  if (!data) return <Status loading={loading} error={error} />;
  const { project, buildings, units, workers } = data;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{project.projectName}<Badge text={project.status} /></h1>
          {project.location && <div className="meta"><span><MapPin size={16} aria-hidden="true" />{project.location}</span></div>}
        </div>
      </div>

      <Tabs tabs={Object.values(TABS)} value={TABS[tab]} onChange={(name) => setFilter("tab", Object.keys(TABS).find((key) => TABS[key] === name))}
        counts={{ Units: units.length, Workers: workers.length }} />

      {tab === "units" && (units.length === 0 ? (
        <div className="card"><EmptyState icon={Building2} title="No units yet" text="The builder adds the buildings and their units." /></div>
      ) : (
        <>
          <div className="card">
            <div className="wall-blocks">
              {buildings.filter((b) => b.unitCount > 0).map((b) => (
                <div key={b.buildingId} className="wall-block">
                  {buildings.length > 1 && <h4>{b.buildingName}</h4>}
                  <UnitGrid units={units.filter((u) => u.buildingId === b.buildingId)} legend={false} />
                </div>
              ))}
            </div>
            <UnitLegend units={units} />
          </div>
          <div className="table-wrap">
            <table className="stack">
              <thead><tr><th>Unit</th><th>Kind</th><th className="right">Area</th><th>Status</th></tr></thead>
              <tbody>
                {buildings.map((b) => groupByFloor(units.filter((u) => u.buildingId === b.buildingId)).map((group) => (
                  <Fragment key={b.buildingId + "-" + group.floor}>
                    <tr className="group"><th colSpan="4" scope="rowgroup">{[b.buildingName, group.floor != null && floorName(group.floor)].filter(Boolean).join(", ")}</th></tr>
                    {group.units.map((u) => (
                      <tr key={u.unitId}>
                        <td className="t-main"><b>{u.unitNumber}</b></td><td>{unitKind(u)}</td><td className="right t-side">{sqft(u.areaSqFt)}</td><td className="t-amount no-sign"><Badge text={u.status} /></td>
                      </tr>
                    ))}
                  </Fragment>
                )))}
                <tr className="total"><td colSpan="2">{plural(units.length, "unit")}</td><td className="right t-amount no-sign">{sqft(units.reduce((t, u) => t + u.areaSqFt, 0))}</td><td className="t-hide" /></tr>
              </tbody>
            </table>
          </div>
        </>
      ))}

      {tab === "3d" && (buildings.length > 0
        ? <ProjectExplorer project={project} buildings={buildings} units={units} />
        : <div className="card"><EmptyState icon={Box} title="Nothing to draw yet" text="The builder adds the buildings. They are drawn here at once." /></div>)}

      {tab === "papers" && (
        <div className="card narrow">
          <h3>Drawings and plans</h3>
          <Papers projectId={project.projectId} viewOnly empty="No drawings yet. The builder or the accountant uploads them." />
        </div>
      )}

      {tab === "workers" && (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Worker</th><th>Skill</th><th>Mobile</th></tr></thead>
            <tbody>
              {workers.length === 0 && <tr><td colSpan="3" className="empty">No workers yet. The builder adds them.</td></tr>}
              {workers.map((w) => (
                <tr key={w.workerId}>
                  <td><b>{w.fullName}</b></td><td>{w.skill}</td>
                  <td>{w.phoneNumber ? <a href={"tel:" + w.phoneNumber}>{w.phoneNumber}</a> : <span className="muted">—</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
