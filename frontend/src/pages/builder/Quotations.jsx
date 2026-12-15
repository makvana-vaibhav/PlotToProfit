import { Link, useNavigate } from "react-router-dom";
import { FileText, Plus, Search } from "lucide-react";
import { get } from "../../lib/api.js";
import { useFilters } from "../../lib/filters.js";
import { num, plural, showDate } from "../../lib/format.js";
import { preparedOn, quotationNumber } from "../../lib/estimate.js";
import { useLoad } from "../../lib/useLoad.js";
import { clickableRow } from "../../lib/rows.js";
import Badge from "../../components/Badge.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import Status from "../../components/Status.jsx";

export const QUOTATION_STATUSES = ["Draft", "Approved", "Converted"];

// S26 Quotations: the estimates made before a project starts, with what each would cost,
// sell for and earn. These numbers are estimates only: the real costs live on the projects.
export default function Quotations() {
  const navigate = useNavigate();
  const [filters, setFilter] = useFilters({ status: "", search: "" });
  const { data, loading, error } = useLoad(() => get("/quotations"), []);

  if (!data) return <Status loading={loading} error={error} />;

  const words = filters.search.trim().toLowerCase();
  const rows = data.filter((q) =>
    (!filters.status || q.status === filters.status) &&
    (!words || `${q.quotationName} ${q.location || ""} ${quotationNumber(q.quotationId)}`.toLowerCase().includes(words)));
  const open = (q) => "/builder/quotations/" + q.quotationId;
  const newButton = <Link className="btn" to="/builder/quotations/new"><Plus size={16} aria-hidden="true" />New quotation</Link>;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Quotations</h1>
          <span className="sub">Estimates before a project starts: {plural(data.length, "quotation")}</span>
        </div>
        <span className="spacer" />
        {newButton}
      </div>

      {data.length === 0 ? (
        <div className="card">
          <EmptyState icon={FileText} title="No quotations yet"
            text="Before you buy the land, estimate what the project will cost, what it will sell for and the profit. Approve it, then make it a project in one step."
            action={newButton} />
        </div>
      ) : (
        <>
          <div className="toolbar">
            <label className="search">Search
              <Search size={16} aria-hidden="true" />
              <input type="search" name="search" value={filters.search} onChange={(e) => setFilter("search", e.target.value)} placeholder="Name, place or Q-number…" autoComplete="off" />
            </label>
            <label>Status
              <select name="status" value={filters.status} onChange={(e) => setFilter("status", e.target.value)}>
                <option value="">All</option>
                {QUOTATION_STATUSES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
          </div>

          <div className="table-wrap">
            <table>
              <thead><tr>
                <th>Quotation</th><th>Status</th><th className="right">Units</th>
                <th className="right">Investment (₹)</th><th className="right">Expected sales (₹)</th><th className="right">Expected profit (₹)</th>
                <th>Prepared</th>
              </tr></thead>
              <tbody>
                {rows.length === 0 && <tr><td colSpan="7" className="empty">No quotation matches. Clear the search or the status.</td></tr>}
                {rows.map((q) => (
                  <tr key={q.quotationId} {...clickableRow(() => navigate(open(q)))} tabIndex={-1}>
                    <td>
                      <Link className="row-link" to={open(q)} onClick={(e) => e.stopPropagation()}>{q.quotationName}</Link>
                      <div className="muted small">{quotationNumber(q.quotationId)}, {q.projectType}{q.location ? `, ${q.location}` : ""}</div>
                    </td>
                    <td>
                      <Badge text={q.status} />
                      {q.projectName && <div className="muted small">into {q.projectName}</div>}
                    </td>
                    <td className="right">{q.unitCount}</td>
                    <td className="right">{num(q.totalInvestment)}</td>
                    <td className="right">{num(q.expectedRevenue)}</td>
                    <td className={"right " + (q.expectedProfit < 0 ? "red-text" : "green-text")}>{num(q.expectedProfit)}</td>
                    <td className="nowrap">{showDate(preparedOn(q))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted small" style={{ marginTop: 10 }}>
            These are estimates. They never count as a project’s real costs, which are entered as purchases, expenses and attendance.
          </p>
        </>
      )}
    </>
  );
}
