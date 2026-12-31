import { Link } from "react-router-dom";
import { HandCoins, HardHat, PackageOpen, Receipt, Wallet } from "lucide-react";
import { get } from "../../lib/api.js";
import { greeting, inWords, longDate, money, plural } from "../../lib/format.js";
import { getUser } from "../../lib/session.js";
import { useLoad } from "../../lib/useLoad.js";
import CashStatement, { cashFlow } from "../../components/CashStatement.jsx";
import RankBars from "../../components/RankBars.jsx";
import StatTile from "../../components/StatTile.jsx";
import Status from "../../components/Status.jsx";
import TodoList, { officeTodos } from "../../components/TodoList.jsx";

// The four things an accountant enters every day, as big buttons
const JOBS = [
  { label: "Purchase", icon: PackageOpen, to: "/accountant/purchases?add=1", text: "Material bought" },
  { label: "Expense", icon: Receipt, to: "/accountant/expenses?add=1", text: "Transport, contracts, bills" },
  { label: "Wages", icon: Wallet, to: "/accountant/wages", text: "Pay a worker" },
  { label: "Buyer payment", icon: HandCoins, to: "/accountant/sales?status=Owing", text: "Open the buyer's sale" }
];

// The accountant's home: what needs doing today and the cash in hand. There is no profit anywhere
// in the accountant's part of the app; the API leaves it out for this login too.
export default function Home() {
  const user = getUser();
  const { data, loading, error } = useLoad(async () => {
    const [cash, waitingRates, approvals, workerDues, buyerDues] = await Promise.all([
      get("/reports/cash"), get("/purchases", { needsRate: true }), get("/approvals"),
      get("/reports/worker-dues"), get("/reports/buyer-dues", { onlyDue: true })
    ]);
    return { cash, waitingRates, approvals, workerDues, buyerDues };
  }, []);

  if (!data) return <Status loading={loading} error={error} />;
  const { cash, buyerDues } = data;
  const workersOwed = data.workerDues.filter((w) => w.balance > 0);
  const wagesDue = workersOwed.reduce((t, w) => t + w.balance, 0);
  const buyersOwe = buyerDues.reduce((t, b) => t + b.balance, 0);

  const [rates, ...approvalItems] = data.waitingRates.length > 0 ? officeTodos(data) : [null, ...officeTodos(data)];
  const items = [
    rates,
    wagesDue > 0 && { icon: HardHat, title: `Wages of ${money(wagesDue)} to pay`, text: plural(workersOwed.length, "worker"), to: "/accountant/wages" },
    buyersOwe > 0 && { icon: HandCoins, title: `${money(buyersOwe)} to collect from buyers`, text: plural(buyerDues.length, "buyer"), to: "/accountant/sales?status=Owing" },
    ...approvalItems
  ].filter(Boolean);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{greeting()}, {user.fullName.split(" ")[0]}</h1>
          <span className="sub">{longDate()}</span>
        </div>
      </div>

      <div className="quick-actions">
        {JOBS.map((job) => (
          <Link key={job.label} to={job.to}>
            <job.icon size={26} strokeWidth={1.75} aria-hidden="true" />
            <span>{job.label}<span className="muted">{job.text}</span></span>
          </Link>
        ))}
      </div>

      <div className="two-col">
        <div className="card">
          <h3>What needs doing</h3>
          <TodoList items={items} done="Everything is up to date." />
        </div>
        <div>
          <div className="kpis">
            <StatTile label="Cash in hand" value={cash.cashInHand} tone={cash.cashInHand < 0 ? "red" : undefined} lead note={inWords(cash.cashInHand) || "worked out below"} />
          </div>
          <RankBars one rows={[["Came in", 1], ["Went out", -1]]} name={([name]) => name} value={([, sign]) => cashFlow(cash, sign)} />
          <details className="card more-fields" style={{ marginTop: 18 }}>
            <summary>How it is worked out</summary>
            <CashStatement cash={cash} />
          </details>
        </div>
      </div>
    </>
  );
}
