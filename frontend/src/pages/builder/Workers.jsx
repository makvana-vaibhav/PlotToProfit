import { Link, useNavigate } from "react-router-dom";
import { ClipboardCheck, HardHat, Plus, Search } from "lucide-react";
import { get } from "../../lib/api.js";
import { useAddParam, useFilters } from "../../lib/filters.js";
import { num, plural, showDate } from "../../lib/format.js";
import { inArea, isBuilder } from "../../lib/session.js";
import { useLoad } from "../../lib/useLoad.js";
import { clickableRow } from "../../lib/rows.js";
import Badge from "../../components/Badge.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import Modal from "../../components/Modal.jsx";
import Status from "../../components/Status.jsx";
import WorkerForm from "./WorkerForm.jsx";

// Workers: everyone on the builder's sites, with what they earned, were paid and are owed.
// The builder adds and changes them; the accountant looks them up and pays them.
export default function Workers() {
  const navigate = useNavigate();
  const [filters, setFilter] = useFilters({ show: "active", search: "" });
  const [adding, setAdding] = useAddParam();
  const builder = isBuilder();
  const { data, loading, error } = useLoad(() => get("/workers"), []);

  if (!data) return <Status loading={loading} error={error} />;

  const words = filters.search.trim().toLowerCase();
  const rows = data.filter((w) =>
    (filters.show === "all" || (filters.show === "active") === w.isActive) &&
    (!words || `${w.fullName} ${w.skill} ${w.phoneNumber || ""}`.toLowerCase().includes(words)));
  const sum = (pick) => rows.reduce((t, w) => t + pick(w), 0);
  const active = data.filter((w) => w.isActive).length;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Workers</h1>
          <span className="sub">{active} working now</span>
        </div>
        <span className="spacer" />
        <Link className="btn btn-light" to={inArea("/attendance")}><ClipboardCheck size={16} aria-hidden="true" />Attendance</Link>
        {builder && <button className="btn" onClick={() => setAdding(true)}><Plus size={16} aria-hidden="true" />Add worker</button>}
      </div>

      {data.length === 0 ? (
        <div className="card">
          <EmptyState icon={HardHat} title="No workers yet" text={builder ? "Add each worker with their skill and daily wage. Then mark their attendance." : "The builder adds the workers, with their daily wage."}
            action={builder && <button className="btn" onClick={() => setAdding(true)}><Plus size={16} aria-hidden="true" />Add worker</button>} />
        </div>
      ) : (
        <>
          <div className="toolbar">
            <label className="search">Search
              <Search size={16} aria-hidden="true" />
              <input type="search" name="search" value={filters.search} onChange={(e) => setFilter("search", e.target.value)} placeholder="Name, skill or mobile…" autoComplete="off" />
            </label>
            <label>Show
              <select name="show" value={filters.show} onChange={(e) => setFilter("show", e.target.value)}>
                <option value="active">Working now</option>
                <option value="inactive">Left</option>
                <option value="all">Everyone</option>
              </select>
            </label>
          </div>

          <div className="table-wrap">
            <table className="stack">
              <thead><tr>
                <th>Worker</th><th>Skill</th><th className="right">Daily wage (₹)</th><th>Last worked</th>
                <th className="right">Earned (₹)</th><th className="right">Paid (₹)</th><th className="right">Balance (₹)</th>
              </tr></thead>
              <tbody>
                {rows.length === 0 && <tr><td colSpan="7" className="empty">No worker matches. Clear the search or show everyone.</td></tr>}
                {rows.map((w) => (
                  <tr key={w.workerId} {...clickableRow(() => navigate(inArea("/workers/" + w.workerId)))} tabIndex={-1}>
                    <td className="t-main">
                      <Link className="row-link" to={inArea("/workers/" + w.workerId)} onClick={(e) => e.stopPropagation()}>{w.fullName}</Link>
                      {!w.isActive && <> <Badge text="Inactive" /></>}
                      {w.phoneNumber && <div className="muted small">{w.phoneNumber}</div>}
                    </td>
                    <td>{w.skill}</td>
                    <td className="right t-hide">{num(w.dailyWage)}</td>
                    <td className="nowrap t-hide">{w.lastWorkedOn ? showDate(w.lastWorkedOn) : <span className="muted">—</span>}</td>
                    <td className="right t-hide">{num(w.earned)}</td>
                    <td className="right t-hide">{num(w.paid)}</td>
                    <td className={"right t-amount " + (w.balance > 0 ? "red-text" : "")}>{num(w.balance)}</td>
                  </tr>
                ))}
                {rows.length > 1 && (
                  <tr className="total">
                    <td colSpan="4">Total, {plural(rows.length, "worker")}</td>
                    <td className="right t-hide">{num(sum((w) => w.earned))}</td>
                    <td className="right t-hide">{num(sum((w) => w.paid))}</td>
                    <td className="right t-amount">{num(sum((w) => w.balance))}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {adding && builder && (
        <Modal title="Add worker" onClose={() => setAdding(false)}>
          <WorkerForm onCancel={() => setAdding(false)} onSaved={(id) => navigate(inArea("/workers/" + id))} />
        </Modal>
      )}
    </>
  );
}
