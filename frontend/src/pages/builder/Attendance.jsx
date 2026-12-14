import { useRef } from "react";
import { Link } from "react-router-dom";
import { ClipboardCheck } from "lucide-react";
import { get } from "../../lib/api.js";
import { useFilters } from "../../lib/filters.js";
import { addDays, money, showDate, today } from "../../lib/format.js";
import { attendanceByDay } from "../../lib/attendance.js";
import { useLoad } from "../../lib/useLoad.js";
import AttendanceSheet, { confirmLeave } from "../../components/AttendanceSheet.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import Status from "../../components/Status.jsx";

// S13 Attendance: pick a project and a date, then mark everyone (the same sheet as the supervisor's).
// Beside it, the last two weeks of that project, one line per day; a day opens its sheet.
export default function Attendance() {
  const { data: projects, loading, error } = useLoad(() => get("/projects"), []);
  const [filters, setFilter] = useFilters({ projectId: "", date: today() });
  const projectId = filters.projectId || projects?.[0]?.projectId || "";

  // Switching project or day with marks not saved yet asks first
  const unsaved = useRef(false);
  const pick = (name, value) => value !== filters[name] && confirmLeave(unsaved) && setFilter(name, value);

  const { data: days, error: daysError, reload } = useLoad(
    async () => (projectId ? attendanceByDay(await get("/attendance", { projectId, from: addDays(today(), -13), to: today() })) : []),
    [projectId]
  );

  if (!projects) return <Status loading={loading} error={error} />;
  if (projects.length === 0) {
    return (
      <>
        <div className="page-head"><h1>Attendance</h1></div>
        <div className="card">
          <EmptyState icon={ClipboardCheck} title="No projects yet" text="Add a project first, then mark its workers here."
            action={<Link to="/builder/projects?add=1" className="btn">Add project</Link>} />
        </div>
      </>
    );
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Attendance</h1>
          <span className="sub">{showDate(filters.date)}{filters.date === today() ? ", today" : ""}</span>
        </div>
      </div>

      <div className="toolbar">
        <label>Project
          <select name="projectId" value={projectId} onChange={(e) => pick("projectId", e.target.value)}>
            {projects.map((p) => <option key={p.projectId} value={p.projectId}>{p.projectName}</option>)}
          </select>
        </label>
        <label>Date
          <input type="date" name="date" value={filters.date} max={today()} onChange={(e) => pick("date", e.target.value || today())} />
        </label>
      </div>

      <div className="two-col">
        <div className="card">
          <AttendanceSheet projectId={projectId} date={filters.date} onSaved={reload} addWorkersLink="/builder/workers?add=1" unsavedRef={unsaved} />
        </div>

        <div className="card">
          <h3>Last two weeks</h3>
          {!days ? <Status loading={!daysError} error={daysError} /> : days.length === 0 ? (
            <p className="muted">Nothing marked in the last two weeks.</p>
          ) : days.map((d) => (
            <button key={d.date} type="button" className={"list-item" + (d.date === filters.date ? " current" : "")}
              onClick={() => pick("date", d.date)} aria-current={d.date === filters.date ? "date" : undefined}>
              <div>
                <b>{showDate(d.date)}</b>
                <div className="muted small">{d.present} present{d.half ? `, ${d.half} half day` : ""}{d.absent ? `, ${d.absent} absent` : ""}</div>
              </div>
              <b className="num">{money(d.wages)}</b>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
