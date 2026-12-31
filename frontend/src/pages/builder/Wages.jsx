import { useState } from "react";
import { Link } from "react-router-dom";
import { Wallet } from "lucide-react";
import { get } from "../../lib/api.js";
import { useFilters } from "../../lib/filters.js";
import { addDays, money, num, plural, showDate, today, weekStart } from "../../lib/format.js";
import { inArea } from "../../lib/session.js";
import { useLoad } from "../../lib/useLoad.js";
import Choice from "../../components/Choice.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import Modal from "../../components/Modal.jsx";
import PayForm from "../../components/PayForm.jsx";
import StatTile from "../../components/StatTile.jsx";
import Status from "../../components/Status.jsx";

// Wages: for a date range (this week to start with), each worker's earned and paid on those dates,
// and their balance now (everything earned − everything paid, whatever the dates).
// Pay opens a small form whose amount starts at the balance, so a week is paid one row at a time.
export default function Wages() {
  const [filters, setFilter] = useFilters({ from: weekStart(), to: today(), show: "owed" });
  const [paying, setPaying] = useState(null);
  const { data, loading, error, reload } = useLoad(
    () => get("/reports/worker-dues", { from: filters.from, to: filters.to }),
    [filters.from, filters.to]
  );

  // Quick ranges: this week, last week, this month
  const lastWeek = addDays(weekStart(), -7);
  const ranges = [
    { label: "This week", from: weekStart(), to: today() },
    { label: "Last week", from: lastWeek, to: addDays(lastWeek, 6) },
    { label: "This month", from: today().slice(0, 8) + "01", to: today() }
  ];

  if (!data) return <Status loading={loading} error={error} />;
  const rows = data.filter((w) => filters.show === "all" || w.balance > 0 || (filters.show === "worked" && w.earned > 0));
  const sum = (pick) => rows.reduce((t, w) => t + pick(w), 0);
  const owed = data.reduce((t, w) => t + Math.max(w.balance, 0), 0);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Wages</h1>
          <span className="sub">{showDate(filters.from)} to {showDate(filters.to)}</span>
        </div>
      </div>

      <div className="toolbar">
        <Choice view label="Dates">
          {ranges.map((r) => (
            <button key={r.label} type="button" aria-pressed={filters.from === r.from && filters.to === r.to}
              onClick={() => { setFilter("from", r.from); setFilter("to", r.to); }}>{r.label}</button>
          ))}
        </Choice>
        <label>From
          <input type="date" name="from" value={filters.from} max={filters.to} onChange={(e) => setFilter("from", e.target.value || weekStart())} />
        </label>
        <label>To
          <input type="date" name="to" value={filters.to} max={today()} onChange={(e) => setFilter("to", e.target.value || today())} />
        </label>
        <label>Show
          <select name="show" value={filters.show} onChange={(e) => setFilter("show", e.target.value)}>
            <option value="owed">Still owed</option>
            <option value="worked">Worked or owed</option>
            <option value="all">Everyone</option>
          </select>
        </label>
      </div>

      <div className="kpis">
        <StatTile label="Still to pay" value={owed} tone={owed > 0 ? "red" : undefined} lead note={`${plural(data.filter((w) => w.balance > 0).length, "worker")}, counting every date`} />
        <StatTile label="Earned" value={data.reduce((t, w) => t + w.earned, 0)} note="from attendance on these dates" />
        <StatTile label="Paid" value={data.reduce((t, w) => t + w.paid, 0)} note="advances and wages on these dates" />
      </div>

      {rows.length === 0 ? (
        <div className="card">
          <EmptyState icon={Wallet} title={filters.show === "owed" ? "Nobody is owed wages for these dates" : "Nobody worked on these dates"}
            text="Pick other dates, or show everyone." />
        </div>
      ) : (
        <div className="table-wrap">
          <table className="stack">
            <thead><tr>
              <th>Worker</th><th className="right">Days</th><th className="right">Earned (₹)</th>
              <th className="right">Advances (₹)</th><th className="right">Wages paid (₹)</th><th className="right">Balance now (₹)</th><th><span className="visually-hidden">Pay</span></th>
            </tr></thead>
            <tbody>
              {rows.map((w) => (
                <tr key={w.workerId}>
                  <td className="t-main">
                    <Link className="row-link" to={inArea("/workers/" + w.workerId)}>{w.fullName}</Link>
                    <div className="muted small">{w.skill}, {money(w.dailyWage)} a day</div>
                  </td>
                  <td className="right t-hide">{num(w.presentDays + w.halfDays / 2)}</td>
                  <td className="right" data-label="Earned">{num(w.earned)}</td>
                  <td className="right t-hide">{num(w.advances)}</td>
                  <td className="right t-hide">{num(w.wagesPaid)}</td>
                  <td className={"right t-amount " + (w.balance > 0 ? "red-text" : "")}>{num(w.balance)}</td>
                  <td className="right t-side">
                    {w.balance > 0 && <button className="btn btn-light btn-sm" onClick={() => setPaying(w)} aria-label={`Pay ${w.fullName}`}>Pay</button>}
                  </td>
                </tr>
              ))}
              <tr className="total">
                <td>Total, {plural(rows.length, "worker")}</td>
                <td className="right t-hide">{num(sum((w) => w.presentDays + w.halfDays / 2))}</td>
                <td className="right t-hide">{num(sum((w) => w.earned))}</td>
                <td className="right t-hide">{num(sum((w) => w.advances))}</td>
                <td className="right t-hide">{num(sum((w) => w.wagesPaid))}</td>
                <td className="right t-amount">{num(sum((w) => w.balance))}</td>
                <td className="t-hide" />
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {paying && (
        <Modal title={"Pay " + paying.fullName} onClose={() => setPaying(null)}>
          <PayForm worker={paying} onCancel={() => setPaying(null)} onSaved={() => { setPaying(null); reload(); }} />
        </Modal>
      )}
    </>
  );
}
