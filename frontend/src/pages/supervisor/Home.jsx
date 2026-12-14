import { Link } from "react-router-dom";
import { CircleCheck, ClipboardCheck, MapPin, PackageOpen, Receipt } from "lucide-react";
import { get } from "../../lib/api.js";
import { getUser } from "../../lib/session.js";
import { greeting, longDate, money, num, today } from "../../lib/format.js";
import { SUPERVISOR_JOBS } from "../../lib/menus.js";
import { useLoad } from "../../lib/useLoad.js";
import EmptyState from "../../components/EmptyState.jsx";
import Status from "../../components/Status.jsx";
import UnitGrid from "../../components/UnitGrid.jsx";

// S19 Supervisor home: their project, today's attendance, and big buttons for the four jobs.
// A supervisor never sees prices, sales or profit; the API leaves them out for this login.
export default function Home() {
  const user = getUser();

  const { data, loading, error } = useLoad(async () => {
    const day = today();
    const [projects, sheet, units, purchases, expenses] = await Promise.all([
      get("/projects"),
      get("/attendance/sheet", { date: day }),
      get("/units"),
      get("/purchases", { from: day, to: day }),
      get("/expenses", { from: day, to: day })
    ]);
    return { project: projects[0], sheet, units, purchases, expenses };
  }, []);

  if (!data) return <Status loading={loading} error={error} />;
  const { project, sheet, units, purchases, expenses } = data;

  // Workers marked here today; a worker marked at another project that day counts as done too.
  const marked = sheet.filter((w) => w.status || w.markedAtProjectId).length;
  const done = sheet.length > 0 && marked === sheet.length;
  const entries = [
    ...purchases.map((p) => ({ key: "p" + p.purchaseId, icon: PackageOpen, title: `${p.materialName}, ${num(p.quantity)} ${p.measureUnit}`, sub: p.unitNumber || "Whole project", amount: p.amount })),
    ...expenses.map((e) => ({ key: "e" + e.expenseId, icon: Receipt, title: e.description, sub: e.category + (e.unitNumber ? `, ${e.unitNumber}` : ""), amount: e.amount }))
  ];

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{greeting()}, {user.fullName.split(" ")[0]}</h1>
          <span className="sub">{longDate()}</span>
        </div>
      </div>

      {/* The main job of the day: ink panel while attendance is pending, green when done */}
      {done ? (
        <div className="hero-card done">
          <div className="hero-body">
            <div className="hero-title"><CircleCheck size={24} aria-hidden="true" />Today’s attendance is done</div>
            <div className="hero-text">{sheet.length === 1 ? "The worker is" : `All ${sheet.length} workers are`} marked. You can still change it today.</div>
          </div>
        </div>
      ) : (
        <div className="hero-card">
          <div className="hero-body">
            <div className="hero-title"><ClipboardCheck size={24} aria-hidden="true" />
              {sheet.length === 0 ? "No workers yet" : marked === 0 ? "Attendance not marked" : `${marked} of ${sheet.length} workers marked`}
            </div>
            <div className="hero-text">{sheet.length === 0 ? "Ask the builder to add the workers." : `${project.projectName}, today`}</div>
            {/* One small mark per worker, filled when marked */}
            {sheet.length > 0 && (
              <div className="tally" aria-hidden="true">{sheet.map((w) => <i key={w.workerId} className={w.status || w.markedAtProjectId ? "on" : ""} />)}</div>
            )}
          </div>
          {sheet.length > 0 && <Link className="btn" to="/supervisor/attendance">Mark attendance</Link>}
        </div>
      )}

      {/* The four jobs on site, as big buttons for a thumb */}
      <div className="quick-actions">
        {SUPERVISOR_JOBS.map((job) => (
          <Link key={job.to} to={job.to}>
            <span className="icon-tile"><job.icon size={22} aria-hidden="true" /></span>
            <span>{job.label}<span className="muted">{job.text}</span></span>
          </Link>
        ))}
      </div>

      <div className="two-col">
        <div className="card">
          <h3>Entered today</h3>
          {entries.length === 0
            ? <EmptyState title="Nothing entered yet today" text="Material that arrives and bills you pay show here." />
            : entries.map((e) => (
              <div key={e.key} className="list-item">
                <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                  <span className="icon-tile" style={{ width: 34, height: 34 }}><e.icon size={17} aria-hidden="true" /></span>
                  <div><b>{e.title}</b><div className="muted small">{e.sub}</div></div>
                </div>
                <b className="num">{money(e.amount)}</b>
              </div>
            ))}
        </div>

        <div className="card">
          <h3>{project.projectName} <Link to="/supervisor/project">Units and workers</Link></h3>
          {project.location && <div className="meta" style={{ marginTop: -6, marginBottom: 14 }}><span><MapPin size={15} aria-hidden="true" />{project.location}</span></div>}
          <UnitGrid units={units} compact />
        </div>
      </div>
    </>
  );
}
