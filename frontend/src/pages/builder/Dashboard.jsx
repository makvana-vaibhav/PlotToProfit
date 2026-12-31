import { Link } from "react-router-dom";
import { LandPlot, Plus } from "lucide-react";
import { get } from "../../lib/api.js";
import { profitName, SO_FAR_NOTE, stillBuilding } from "../../lib/costs.js";
import { getUser } from "../../lib/session.js";
import { greeting, inWords, longDate, money, percent, plural, sqyd, tidy } from "../../lib/format.js";
import { useLoad } from "../../lib/useLoad.js";
import Badge from "../../components/Badge.jsx";
import { Street } from "../../components/Elevation.jsx";
import Money from "../../components/Money.jsx";
import MoneyPicture from "../../components/MoneyPicture.jsx";
import MonthChart from "../../components/MonthChart.jsx";
import Status from "../../components/Status.jsx";
import TodoList, { officeTodos } from "../../components/TodoList.jsx";
import { UnitLegend } from "../../components/UnitGrid.jsx";

// Dashboard: the whole business at a glance. From top to bottom: the profit beside a drawing of every
// building, the money spent and sold, what needs attention, each project on one line, and who still has to pay or be paid.
// A new builder sees the first step instead: add a land, then start a project on it.
export default function Dashboard() {
  const user = getUser();

  // Everything the dashboard shows, loaded at the same time.
  const { data, loading, error } = useLoad(async () => {
    const [costs, buildings, units, lands, approvals, purchases, expenses, waitingRates, buyerDues, workerDues] = await Promise.all([
      get("/reports/project-cost"),
      get("/buildings"),
      get("/units"),
      get("/lands"),
      get("/approvals"),
      get("/purchases"),
      get("/expenses"),
      get("/purchases", { needsRate: true }),
      get("/reports/buyer-dues", { onlyDue: true }),
      get("/reports/worker-dues")
    ]);
    const projects = costs.map((p) => ({
      ...p,
      buildings: buildings.filter((b) => b.projectId === p.projectId),
      units: units.filter((u) => u.projectId === p.projectId)
    }));
    return { projects, lands, approvals, purchases, expenses, waitingRates, buyerDues, workerDues };
  }, []);

  if (!data) return <Status loading={loading} error={error} />;
  const { projects, lands, purchases, expenses, buyerDues, workerDues } = data;
  if (projects.length === 0) return <Welcome name={user.fullName.split(" ")[0]} land={lands[0]} />;

  const sum = (list, pick) => list.reduce((total, row) => total + pick(row), 0);
  const total = (field) => sum(projects, (p) => p[field] || 0);
  const profit = total("profit");
  const taken = (p) => p.units.filter((u) => u.status !== "Available").length;
  const selling = projects.filter((p) => taken(p) > 0); // the projects the profit comes from
  const drawn = projects.filter((p) => p.buildings.length > 0);
  // Workers paid ahead (a negative balance) don't reduce what the others are owed.
  const workersOwed = workerDues.filter((w) => w.balance > 0).sort((a, b) => b.balance - a.balance);

  // Land that is free for another project
  const freeLands = lands.filter((l) => l.leftSqYd > 0);
  const todos = [
    ...officeTodos(data),
    freeLands.length > 0 && {
      icon: LandPlot, title: `${sqyd(sum(freeLands, (l) => l.leftSqYd))} of land is free`, text: "Room for another project",
      to: freeLands.length === 1 ? "/builder/lands/" + freeLands[0].landId : "/builder/lands"
    }
  ].filter(Boolean);

  // Material and expenses are "bills"; a purchase without a rate has no amount yet
  const bills = [
    ...purchases.map((p) => ({ date: p.purchaseDate, amount: p.amount || 0 })),
    ...expenses.map((e) => ({ date: e.expenseDate, amount: e.amount }))
  ];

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

      {/* The one big drawing: the profit, and every building with its sold and booked units filled in */}
      <section className="blueprint site-print" aria-label="Profit and buildings">
        <div className="total">
          <div>
            <span>{profitName(selling, "Profit on units sold")}</span>
            <div className={"figure" + (profit < 0 ? " loss" : "")}><Money value={tidy(profit)} countUp /></div>
            <span>{selling.some(stillBuilding) ? SO_FAR_NOTE : "sale price − what each unit cost"}</span>
          </div>
          <UnitLegend units={projects.flatMap((p) => p.units)} />
        </div>
        {drawn.length > 0
          ? <Street projects={drawn} height={250} label={(p) => (
              <Link to={"/builder/projects/" + p.projectId}><span>{p.projectName}</span><span>{taken(p)} of {plural(p.units.length, "unit")}</span></Link>
            )} />
          : <p className="muted" style={{ padding: "26px 0" }}>Add a building to a project and it is drawn here.</p>}
      </section>

      <div className="two-col">
        <section className="card">
          <h2 className="section-title">Money</h2>
          <MoneyPicture sold={total("salesValue")} received={total("received")}
            cost={{ landCost: total("landCost"), materialCost: total("materialCost"), labourCost: total("labourCost"), otherCost: total("otherCost"), totalCost: total("totalCost") }} />
        </section>
        <section className="card">
          <h2 className="section-title">Needs attention</h2>
          <TodoList items={todos} done="Nothing is waiting for you." />
        </section>
      </div>

      <section className="card">
        <h2 className="section-title">Projects</h2>
        <div className="project-lines">
          {projects.map((p) => <ProjectLine key={p.projectId} project={p} taken={taken(p)} />)}
        </div>
      </section>

      <div className="thirds">
        <section className="card">
          <h3>Bills each month</h3>
          <MonthChart entries={bills} />
        </section>

        {/* Money to collect: buyers with a balance, biggest first */}
        <section className="card">
          <h3>Money to collect <Link to="/builder/reports?report=buyer-dues">Buyer dues</Link></h3>
          <div className="panel-total"><span className="muted">{plural(buyerDues.length, "buyer")}</span><b className={buyerDues.length > 0 ? "red-text" : ""}>{money(tidy(total("buyerDues")))}</b></div>
          {buyerDues.length === 0 && <p className="muted">Every buyer has paid in full.</p>}
          {[...buyerDues].sort((a, b) => b.balance - a.balance).slice(0, 3).map((b) => (
            <Link key={b.saleId} to={"/builder/sales/" + b.saleId} className="list-item">
              <div><b>{b.buyerName}</b><div className="muted small">{b.unitNumber}, {b.projectName}</div></div>
              <span className="num nowrap">{money(b.balance)}</span>
            </Link>
          ))}
        </section>

        {/* Wages to pay: workers whose earned is more than what they were given */}
        <section className="card">
          <h3>Wages to pay <Link to="/builder/wages">Wages</Link></h3>
          <div className="panel-total"><span className="muted">{plural(workersOwed.length, "worker")}</span><b className={workersOwed.length > 0 ? "red-text" : ""}>{money(sum(workersOwed, (w) => w.balance))}</b></div>
          {workersOwed.length === 0 && <p className="muted">No wages are due.</p>}
          {workersOwed.slice(0, 3).map((w) => (
            <Link key={w.workerId} to={"/builder/workers/" + w.workerId} className="list-item">
              <div><b>{w.fullName}</b><div className="muted small">{w.skill}</div></div>
              <span className="num nowrap">{money(w.balance)}</span>
            </Link>
          ))}
        </section>
      </div>
    </>
  );
}

// One project: how many floors are up, how many units are taken, how much of the money came in, and what it made
function ProjectLine({ project: p, taken }) {
  const floors = p.buildings.reduce((t, b) => t + b.floorCount, 0);
  const built = p.buildings.reduce((t, b) => t + b.floorsBuilt, 0);
  const count = (status) => p.units.filter((u) => u.status === status).length;
  return (
    <Link to={"/builder/projects/" + p.projectId} className="project-line">
      <div>
        <h3>{p.projectName}</h3>
        <Badge text={p.status} />
      </div>
      <div>
        <div className="label"><span>Floors built</span><b>{built} of {floors}</b></div>
        <div className="floors" aria-hidden="true">{p.buildings.flatMap((b) => Array.from({ length: b.floorCount }, (_, i) => <i key={b.buildingId + "-" + i} className={i < b.floorsBuilt ? "built" : ""} />))}</div>
      </div>
      <div>
        <div className="label"><span>Booked or sold</span><b>{taken} of {plural(p.units.length, "unit")}</b></div>
        <div className="bar thin" aria-hidden="true">
          {count("Sold") > 0 && <span className="is-sold" style={{ flexGrow: count("Sold") }} />}
          {count("Booked") > 0 && <span className="is-booked" style={{ flexGrow: count("Booked") }} />}
          {count("Available") > 0 && <span className="to-come" style={{ flexGrow: count("Available") }} />}
        </div>
      </div>
      <div>
        <div className="label"><span>Received</span><b>{p.salesValue > 0 ? `${percent(p.received, p.salesValue)} of ${inWords(p.salesValue) || money(p.salesValue)}` : "no sales yet"}</b></div>
        <div className="bar thin" aria-hidden="true">
          {p.received > 0 && <span className="received" style={{ flexGrow: p.received }} />}
          {(p.salesValue > p.received || p.salesValue === 0) && <span className="to-come" style={{ flexGrow: p.salesValue - p.received || 1 }} />}
        </div>
      </div>
      <div className="result">
        <div className="label"><span>{profitName([p])}</span></div>
        <b className={"num " + (p.profit < 0 ? "red-text" : p.profit > 0 ? "green-text" : "")}>{money(tidy(p.profit))}</b>
      </div>
    </Link>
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
