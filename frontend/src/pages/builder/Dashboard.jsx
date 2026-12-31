import { Link } from "react-router-dom";
import { Building2, HandCoins, HardHat, IndianRupee, LandPlot, MapPin, Plus, Receipt, TrendingUp, Wallet } from "lucide-react";
import { get } from "../../lib/api.js";
import { profitName, SO_FAR_NOTE, stillBuilding } from "../../lib/costs.js";
import { getUser } from "../../lib/session.js";
import { greeting, inWords, longDate, money, plural, sqyd, tidy } from "../../lib/format.js";
import { useLoad } from "../../lib/useLoad.js";
import Badge from "../../components/Badge.jsx";
import StatTile from "../../components/StatTile.jsx";
import Status from "../../components/Status.jsx";
import TodoList, { officeTodos } from "../../components/TodoList.jsx";
import UnitGrid from "../../components/UnitGrid.jsx";

// Dashboard: the whole business at a glance - what was spent, what was sold, what is still owed
// (by buyers, and to workers), the profit on the units sold, and what needs attention.
// A new builder sees the first step instead: add a land, then start a project on it.
export default function Dashboard() {
  const user = getUser();

  // Everything the dashboard shows, loaded at the same time.
  // Each project card also draws its unit wall, so the units of every project are loaded too.
  const { data, loading, error } = useLoad(async () => {
    const [dashboard, lands, approvals, waitingRates, buyerDues, workerDues] = await Promise.all([
      get("/reports/dashboard"),
      get("/lands"),
      get("/approvals"),
      get("/purchases", { needsRate: true }),
      get("/reports/buyer-dues", { onlyDue: true }),
      get("/reports/worker-dues")
    ]);
    const units = await Promise.all(dashboard.projects.map((p) => get("/units", { projectId: p.projectId })));
    const projects = dashboard.projects.map((p, i) => ({ ...p, units: units[i] }));
    return { projects, lands, approvals, waitingRates, buyerDues, workerDues };
  }, []);

  if (!data) return <Status loading={loading} error={error} />;
  const { projects, lands, buyerDues, workerDues } = data;
  if (projects.length === 0) return <Welcome name={user.fullName.split(" ")[0]} land={lands[0]} />;

  const sum = (list, pick) => list.reduce((total, row) => total + pick(row), 0);
  const spent = sum(projects, (p) => p.spent);
  const salesValue = sum(projects, (p) => p.salesValue);
  const received = sum(projects, (p) => p.received);
  const buyersOwe = sum(projects, (p) => p.buyerDues);
  const profit = sum(projects, (p) => p.profit);
  const sold = sum(projects, (p) => p.bookedCount + p.soldCount);
  const selling = projects.filter((p) => p.bookedCount + p.soldCount > 0); // the projects the profit comes from
  // Workers paid ahead (a negative balance) don't reduce what the others are owed.
  const workersOwed = workerDues.filter((w) => w.balance > 0).sort((a, b) => b.balance - a.balance);
  const toPayWorkers = sum(workersOwed, (w) => w.balance);

  // Land that is free for another project
  const freeLands = lands.filter((l) => l.leftSqYd > 0);
  const todos = [
    ...officeTodos(data),
    freeLands.length > 0 && {
      icon: LandPlot, title: `${sqyd(sum(freeLands, (l) => l.leftSqYd))} of land is free`, text: "Room for another project",
      to: freeLands.length === 1 ? "/builder/lands/" + freeLands[0].landId : "/builder/lands"
    }
  ].filter(Boolean);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{greeting()}, {user.fullName.split(" ")[0]}</h1>
          <span className="sub">{longDate()}</span>
        </div>
        <span className="spacer" />
        <Link className="btn btn-light" to="/builder/purchases?add=1"><Plus size={16} aria-hidden="true" />Purchase</Link>
        <Link className="btn btn-light" to="/builder/expenses?add=1"><Plus size={16} aria-hidden="true" />Expense</Link>
        <Link className="btn" to="/builder/sales?add=1"><Plus size={16} aria-hidden="true" />New sale</Link>
      </div>

      {/* The money, read left to right like a statement: spent, sold, received, owed, then the profit */}
      <div className="kpis">
        <StatTile label="Spent" icon={Receipt} value={spent} countUp note={inWords(spent) || "land, material, labour and bills"} />
        <StatTile label="Sales value" icon={IndianRupee} value={salesValue} countUp note={plural(sold, "unit") + " booked or sold"} />
        <StatTile label="Received" icon={Wallet} value={received} tone="green" countUp note="from buyers" />
        <StatTile label="Buyers still owe" icon={HandCoins} value={buyersOwe} tone={buyersOwe > 0 ? "red" : undefined} countUp note={plural(buyerDues.length, "buyer")} />
        <StatTile label="Wages to pay" icon={HardHat} value={toPayWorkers} tone={toPayWorkers > 0 ? "red" : undefined} countUp note={plural(workersOwed.length, "worker")} />
        <StatTile label={profitName(selling, "Profit on units sold")} icon={TrendingUp} value={profit} tone={profit < 0 ? "red" : "green"} closing countUp
          note={selling.some(stillBuilding) ? SO_FAR_NOTE : "sale price − what each unit cost"} />
      </div>

      <div className="two-col">
        <div>
          <h2 className="section-title">Projects</h2>
          <div className="project-cards">
            {projects.map((p) => (
              <Link key={p.projectId} to={"/builder/projects/" + p.projectId} className="project-card">
                <div className="top">
                  <div>
                    <h3>{p.projectName}</h3>
                    <div className="meta">
                      <span><Building2 size={14} aria-hidden="true" />{p.projectType}</span>
                      {p.location && <span><MapPin size={14} aria-hidden="true" />{p.location}</span>}
                    </div>
                  </div>
                  <Badge text={p.status} />
                </div>
                {p.units.length > 0
                  ? <UnitGrid units={p.units} compact />
                  : <span className="muted small">No units added yet</span>}
                <div className="figures">
                  <div><span>Spent</span><b>{money(tidy(p.spent))}</b></div>
                  <div><span>Received</span><b>{money(tidy(p.received))}</b></div>
                  <div><span>{profitName([p])}</span><b className={p.profit < 0 ? "red-text" : p.profit > 0 ? "green-text" : ""}>{money(tidy(p.profit))}</b></div>
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div>
          <div className="card">
            <h3>Needs attention</h3>
            <TodoList items={todos} done="Nothing is waiting for you." />
          </div>

          {/* Money to collect: buyers with a balance, biggest first */}
          <div className="card">
            <h3>Money to collect <Link to="/builder/reports?report=buyer-dues">Buyer dues</Link></h3>
            <div className="panel-total"><span className="muted">Buyers still owe</span><b className={buyersOwe > 0 ? "red-text" : ""}>{money(buyersOwe)}</b></div>
            {buyerDues.length === 0 && <p className="muted" style={{ marginTop: 12 }}>Every buyer has paid in full.</p>}
            {[...buyerDues].sort((a, b) => b.balance - a.balance).slice(0, 4).map((b) => (
              <Link key={b.saleId} to={"/builder/sales/" + b.saleId} className="list-item">
                <div><b>{b.buyerName}</b><div className="muted small">{b.unitNumber}, {b.projectName}</div></div>
                <b className="num">{money(b.balance)}</b>
              </Link>
            ))}
          </div>

          {/* Wages to pay: workers whose earned is more than what they were given */}
          <div className="card">
            <h3>Wages to pay <Link to="/builder/wages">Wages</Link></h3>
            <div className="panel-total"><span className="muted">Owed to workers</span><b className={toPayWorkers > 0 ? "red-text" : ""}>{money(toPayWorkers)}</b></div>
            {workersOwed.length === 0 && <p className="muted" style={{ marginTop: 12 }}>No wages are due.</p>}
            {workersOwed.slice(0, 4).map((w) => (
              <Link key={w.workerId} to={"/builder/workers/" + w.workerId} className="list-item">
                <div><b>{w.fullName}</b><div className="muted small">{w.skill}</div></div>
                <b className="num">{money(w.balance)}</b>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

// The first visit: the four steps from land to profit, with a button on the one to do now.
function Welcome({ name, land }) {
  const steps = [
    { name: "Add your land", text: "Its size, what it cost, and its papers", done: !!land },
    { name: "Start a project on it", text: "Use all of the land, or keep a part for later" },
    { name: "Lay out the buildings", text: "Say what is on each floor and see it in 3D" },
    { name: "Record costs and sales", text: "Then every unit shows what it cost and what it earned" }
  ];
  const now = steps.findIndex((s) => !s.done);
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Welcome, {name}</h1>
          <span className="sub">{land ? `${land.landName} is added. Now start a project on it.` : "Everything starts with the land. Add the one you are building on."}</span>
        </div>
      </div>
      <section className="card welcome">
        <ol className="steps down">
          {steps.map((s, i) => (
            <li key={s.name} className={s.done ? "done" : i === now ? "now" : ""} aria-current={i === now ? "step" : undefined}>
              <span className="step-mark" aria-hidden="true">{i + 1}</span>
              <div>
                <b>{s.name}{s.done && <span className="visually-hidden">, done</span>}</b>
                <span className="muted">{s.text}</span>
                {i === now && (land
                  ? <Link className="btn" to={"/builder/projects?add=1&landId=" + land.landId}><Plus size={16} aria-hidden="true" />Start your first project</Link>
                  : <Link className="btn" to="/builder/lands?add=1"><Plus size={16} aria-hidden="true" />Add your first land</Link>)}
              </div>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
