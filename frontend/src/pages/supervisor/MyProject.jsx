import { MapPin } from "lucide-react";
import { useFilters } from "../../lib/filters.js";
import { get } from "../../lib/api.js";
import { plural, sqft } from "../../lib/format.js";
import { useLoad } from "../../lib/useLoad.js";
import Badge from "../../components/Badge.jsx";
import Status from "../../components/Status.jsx";
import Tabs from "../../components/Tabs.jsx";
import UnitGrid from "../../components/UnitGrid.jsx";

const TABS = ["Units", "Workers"];

// S24 My project: read-only. The project's units (number, type, size, status) and the workers.
// No prices, costs or buyers: the API leaves them out for a supervisor anyway.
export default function MyProject() {
  // The open tab is in the address (?tab=), so Back and links keep it
  const [{ tab }, setFilter] = useFilters({ tab: "Units" });
  const setTab = (value) => setFilter("tab", value);
  const { data, loading, error } = useLoad(async () => {
    const [projects, units, workers] = await Promise.all([get("/projects"), get("/units"), get("/workers", { isActive: true })]);
    return { project: projects[0], units, workers };
  }, []);

  if (!data) return <Status loading={loading} error={error} />;
  const { project, units, workers } = data;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{project.projectName}<Badge text={project.status} /></h1>
          {project.location && <div className="meta"><span><MapPin size={16} aria-hidden="true" />{project.location}</span></div>}
        </div>
      </div>

      <Tabs tabs={TABS} value={tab} onChange={setTab} counts={{ Units: units.length, Workers: workers.length }} />

      {tab === "Units" && (
        <>
          <div className="card"><UnitGrid units={units} /></div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Unit</th><th>Type</th><th>Wing / floor</th><th className="right">Area</th><th>Status</th></tr></thead>
              <tbody>
                {units.map((u) => (
                  <tr key={u.unitId}>
                    <td><b>{u.unitNumber}</b></td><td>{u.unitType}</td>
                    <td>{[u.wing, u.floorNumber != null && `Floor ${u.floorNumber}`].filter(Boolean).join(", ") || <span className="muted">—</span>}</td>
                    <td className="right">{sqft(u.areaSqFt)}</td><td><Badge text={u.status} /></td>
                  </tr>
                ))}
                <tr className="total">
                  <td colSpan="3">{plural(units.length, "unit")}</td>
                  <td className="right">{sqft(units.reduce((t, u) => t + u.areaSqFt, 0))}</td><td />
                </tr>
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === "Workers" && (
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
