import { Link } from "react-router-dom";
import { Building2, HandCoins, HardHat, IndianRupee, MapPin, Plus, Receipt, TrendingUp, Wallet } from "lucide-react";
import { quotationNumber } from "../../lib/estimate.js";
import { get } from "../../lib/api.js";
import { getUser } from "../../lib/session.js";
import { greeting, inWords, longDate, money, plural } from "../../lib/format.js";
import { useLoad } from "../../lib/useLoad.js";
import Badge from "../../components/Badge.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import StatTile from "../../components/StatTile.jsx";
import Status from "../../components/Status.jsx";
import UnitGrid from "../../components/UnitGrid.jsx";

// S3 Dashboard: the whole business at a glance - what was spent, what was sold,
// what is still owed (by buyers, and to workers), and the profit on units sold.
export default function Dashboard() {
  const user = getUser();

  // Everything the dashboard shows, loaded at the same time.
  // Each project card also draws its unit wall, so the units of every project are loaded too.
  const { data, loading, error } = useLoad(async () => {
    const [dashboard, buyerDues, workerDues, quotations] = await Promise.all([
      get("/reports/dashboard"),
      get("/reports/buyer-dues", { onlyDue: true }),
      get("/reports/worker-dues"),
      get("/quotations")
    ]);
    const units = await Promise.all(dashboard.projects.map((p) => get("/units", { projectId: p.projectId })));
    const projects = dashboard.projects.map((p, i) => ({ ...p, units: units[i] }));
    return { projects, buyerDues, workerDues, quotations };
  }, []);

  if (!data) return <Status loading={loading} error={error} />;
  const { projects, buyerDues, workerDues, quotations } = data;
  // Quotations still being planned: not yet made into a project. Estimates only, never added to the figures above.
  const openQuotes = quotations.filter((q) => q.status !== "Converted");

  const sum = (list, pick) => list.reduce((total, row) => total + pick(row), 0);
  const spent = sum(projects, (p) => p.spent);
  const salesValue = sum(projects, (p) => p.salesValue);
  const received = sum(projects, (p) => p.received);
  const buyersOwe = sum(projects, (p) => p.buyerDues);
  const profit = sum(projects, (p) => p.profit);
  const sold = sum(projects, (p) => p.bookedCount + p.soldCount);
  // Workers paid ahead (a negative balance) don't reduce what the others are owed.
  const workersOwed = workerDues.filter((w) => w.balance > 0).sort((a, b) => b.balance - a.balance);
  const toPayWorkers = sum(workersOwed, (w) => w.balance);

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
        <StatTile label="Profit on units sold" icon={TrendingUp} value={profit} tone={profit < 0 ? "red" : "green"} closing countUp note="sale price − what each unit cost" />
      </div>

      <div className="two-col">
        <div>
          <h2 className="section-title">Projects</h2>
          {projects.length === 0 && (
            <div className="card">
              <EmptyState icon={Building2} title="No projects yet" text="Add your first project with its land, then its units."
                action={<Link className="btn" to="/builder/projects?add=1"><Plus size={16} aria-hidden="true" />Add project</Link>} />
            </div>
          )}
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
                  <div><span>Spent</span><b>{money(p.spent)}</b></div>
                  <div><span>Received</span><b>{money(p.received)}</b></div>
                  <div><span>Profit</span><b className={p.profit < 0 ? "red-text" : p.profit > 0 ? "green-text" : ""}>{money(p.profit)}</b></div>
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div>
          {/* Money to collect: buyers with a balance, biggest first */}
          <div className="card">
            <h3>Money to collect <Link to="/builder/reports?report=buyer-dues">Buyer dues</Link></h3>
            <div className="panel-total"><span className="muted">Buyers still owe</span><b className={buyersOwe > 0 ? "red-text" : ""}>{money(buyersOwe)}</b></div>
            {buyerDues.length === 0 && <p className="muted" style={{ marginTop: 12 }}>Every buyer has paid in full.</p>}
            {[...buyerDues].sort((a, b) => b.balance - a.balance).slice(0, 5).map((b) => (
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
            {workersOwed.slice(0, 5).map((w) => (
              <Link key={w.workerId} to={"/builder/workers/" + w.workerId} className="list-item">
                <div><b>{w.fullName}</b><div className="muted small">{w.skill}</div></div>
                <b className="num">{money(w.balance)}</b>
              </Link>
            ))}
          </div>

          {/* Planned projects: quotations not yet made into a project, with the profit each expects */}
          <div className="card">
            <h3>Planned projects <Link to="/builder/quotations">Quotations</Link></h3>
            <div className="panel-total"><span className="muted">{plural(openQuotes.length, "open quotation")}</span>
              <b>{plural(openQuotes.filter((q) => q.status === "Approved").length, "approved", "approved")}</b></div>
            {openQuotes.length === 0 && (
              <p className="muted" style={{ marginTop: 12 }}>
                No open quotations. <Link to="/builder/quotations/new">Estimate a new project</Link> before you buy the land.
              </p>
            )}
            {openQuotes.slice(0, 4).map((q) => (
              <Link key={q.quotationId} to={"/builder/quotations/" + q.quotationId} className="list-item">
                <div><b>{q.quotationName}</b><div className="muted small">{quotationNumber(q.quotationId)}, {q.status.toLowerCase()}, {plural(q.unitCount, "unit")}</div></div>
                <div className="right">
                  <b className={"num " + (q.expectedProfit < 0 ? "red-text" : "green-text")}>{money(q.expectedProfit)}</b>
                  <div className="muted small">expected {q.expectedProfit < 0 ? "loss" : "profit"}</div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
