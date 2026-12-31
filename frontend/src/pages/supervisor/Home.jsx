import { Link } from "react-router-dom";
import { CircleCheck, ClipboardCheck } from "lucide-react";
import { get } from "../../lib/api.js";
import { getUser } from "../../lib/session.js";
import { greeting, longDate, num, today } from "../../lib/format.js";
import { SUPERVISOR_JOBS } from "../../lib/menus.js";
import { useLoad } from "../../lib/useLoad.js";
import BlueprintCard from "../../components/BlueprintCard.jsx";
import { costFor } from "../../components/CostFor.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import Status from "../../components/Status.jsx";

// Supervisor home: today's attendance, big buttons for what they do, and what came to site today.
// A supervisor never sees money; the API leaves it out for this login.
export default function Home() {
  const user = getUser();

  const { data, loading, error } = useLoad(async () => {
    const day = today();
    const [projects, sheet, buildings, units, received] = await Promise.all([
      get("/projects"),
      get("/attendance/sheet", { date: day }),
      get("/buildings"),
      get("/units"),
      get("/purchases", { from: day, to: day })
    ]);
    return { project: projects[0], sheet, buildings, units, received };
  }, []);

  if (!data) return <Status loading={loading} error={error} />;
  const { project, sheet, buildings, units, received } = data;

  // Workers marked here today; a worker marked at another project that day counts as done too.
  const marked = sheet.filter((w) => w.status || w.markedAtProjectId).length;
  const done = sheet.length > 0 && marked === sheet.length;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{greeting()}, {user.fullName.split(" ")[0]}</h1>
          <span className="sub">{longDate()}</span>
        </div>
      </div>

      {/* The main job of the day: a blueprint blue panel while attendance is pending, a quiet one when done */}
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

      {/* What they do on site, as big buttons for a thumb */}
      <div className="quick-actions three">
        {SUPERVISOR_JOBS.map((job) => (
          <Link key={job.to} to={job.to}>
            <job.icon size={26} strokeWidth={1.75} aria-hidden="true" />
            <span>{job.label}<span className="muted">{job.text}</span></span>
          </Link>
        ))}
      </div>

      <section className="card">
        <h3>Material that came today</h3>
        {received.length === 0
          ? <EmptyState title="Nothing entered yet today" text="Enter each load when it comes, so it isn't forgotten." action={<Link className="btn btn-light" to="/supervisor/material">Enter material</Link>} />
          : received.map((p) => (
            <div key={p.purchaseId} className="list-item">
              <div><b>{p.materialName}</b><div className="muted small">{costFor(p)}{p.supplierName ? `, from ${p.supplierName}` : ""}</div></div>
              <b className="num">{num(p.quantity)} {p.measureUnit}</b>
            </div>
          ))}
      </section>

      {buildings.length > 0 && <BlueprintCard name={project.projectName} to="/supervisor/project?tab=3d" buildings={buildings} units={units} />}
    </>
  );
}
