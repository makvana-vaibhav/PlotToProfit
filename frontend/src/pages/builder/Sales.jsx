import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { HandCoins, Plus, Search } from "lucide-react";
import { get } from "../../lib/api.js";
import { useAddParam, useFilters } from "../../lib/filters.js";
import { num, percent, plural, showDate } from "../../lib/format.js";
import { inArea, isBuilder } from "../../lib/session.js";
import { useLoad } from "../../lib/useLoad.js";
import { clickableRow } from "../../lib/rows.js";
import Badge from "../../components/Badge.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import MoreRows from "../../components/MoreRows.jsx";
import Modal from "../../components/Modal.jsx";
import NeedProject from "../../components/NeedProject.jsx";
import StatTile from "../../components/StatTile.jsx";
import Status from "../../components/Status.jsx";
import SaleForm from "./SaleForm.jsx";

// Sales: every sale with what the buyer has paid and still owes. The builder books units here;
// the accountant opens a sale to add the buyer's payment.
export default function Sales() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [filters, setFilter] = useFilters({ projectId: "", status: "", search: "" });
  const [adding, setAdding] = useAddParam("unitId");
  const builder = isBuilder();

  const { data, loading, error } = useLoad(async () => {
    const [sales, projects] = await Promise.all([get("/sales", { projectId: filters.projectId }), get("/projects")]);
    return { sales, projects };
  }, [filters.projectId]);

  if (!data) return <Status loading={loading} error={error} />;
  const { sales, projects } = data;

  // Filter as you type: buyer, phone or unit number; and by Booked / Sold / still owing
  const words = filters.search.trim().toLowerCase();
  const rows = sales.filter((s) =>
    (!filters.status || (filters.status === "Owing" ? s.balance > 0 : s.unitStatus === filters.status)) &&
    (!words || `${s.buyerName} ${s.buyerPhone} ${s.unitNumber}`.toLowerCase().includes(words)));
  const sum = (pick) => rows.reduce((t, s) => t + pick(s), 0);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Sales</h1>
          <span className="sub">{plural(sales.length, "unit")} booked or sold</span>
        </div>
        <span className="spacer" />
        {builder && (projects.length === 0
          ? <Link to="/builder/projects?add=1" className="btn btn-light">Add a project first</Link>
          : <button className="btn" onClick={() => setAdding(true)}><Plus size={16} aria-hidden="true" />New sale</button>)}
      </div>

      {/* What was sold, what came in and what is still to come, for the sales listed below */}
      {rows.length > 0 && (
        <div className="kpis">
          <StatTile lead label="Sold for" value={sum((s) => s.salePrice)} note={plural(rows.length, "unit")} />
          <StatTile label="Received" value={sum((s) => s.received)} tone="green" note={`${percent(sum((s) => s.received), sum((s) => s.salePrice))} of the price`} />
          <StatTile label="Buyers still owe" value={sum((s) => s.balance)} tone={sum((s) => s.balance) > 0 ? "red" : undefined} note={plural(rows.filter((s) => s.balance > 0).length, "buyer")} />
        </div>
      )}

      <div className="toolbar">
        <label className="search">Search
          <Search size={16} aria-hidden="true" />
          <input type="search" name="search" value={filters.search} onChange={(e) => setFilter("search", e.target.value)} placeholder="Buyer, mobile or unit…" autoComplete="off" />
        </label>
        <label>Project
          <select name="projectId" value={filters.projectId} onChange={(e) => setFilter("projectId", e.target.value)}>
            <option value="">All projects</option>
            {projects.map((p) => <option key={p.projectId} value={p.projectId}>{p.projectName}</option>)}
          </select>
        </label>
        <label>Show
          <select name="status" value={filters.status} onChange={(e) => setFilter("status", e.target.value)}>
            <option value="">All sales</option>
            <option value="Booked">Booked</option>
            <option value="Sold">Sold</option>
            <option value="Owing">Buyer still owes</option>
          </select>
        </label>
      </div>

      {sales.length === 0 ? (
        <div className="card">
          <EmptyState icon={HandCoins} title="No units sold yet" text={builder ? "Book a unit for a buyer. Add their payments as they come in." : "When the builder books a unit, the sale shows here and you add the payments."}
            action={builder && projects.length > 0 && <button className="btn" onClick={() => setAdding(true)}><Plus size={16} aria-hidden="true" />New sale</button>} />
        </div>
      ) : (
        <div className="table-wrap">
          <table className="stack">
            <thead><tr>
              <th>Unit</th><th>Buyer</th><th>Sale date</th><th>Status</th>
              <th className="right">Price (₹)</th><th className="right">Received (₹)</th><th className="right">Balance (₹)</th>
            </tr></thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan="7" className="empty">No sale matches. Clear the search or the filters.</td></tr>}
              <MoreRows rows={rows} columns={7}>{(s) => (
                <tr key={s.saleId} {...clickableRow(() => navigate(inArea("/sales/" + s.saleId)))} tabIndex={-1}>
                  <td className="t-main">
                    <Link className="row-link" to={inArea("/sales/" + s.saleId)} onClick={(e) => e.stopPropagation()}>{s.unitNumber}</Link>
                    <div className="muted small">{s.projectName}</div>
                  </td>
                  <td>{s.buyerName}<div className="muted small">{s.buyerPhone}</div></td>
                  <td className="nowrap t-hide">{showDate(s.saleDate)}</td>
                  <td><Badge text={s.unitStatus} /></td>
                  <td className="right t-amount">{num(s.salePrice)}</td>
                  <td className="right t-hide"><span className="green-text">{num(s.received)}</span>
                    {/* How much of the price has come in */}
                    <div className="bar thin row-bar" aria-hidden="true">
                      {s.received > 0 && <span className="received" style={{ flexGrow: s.received }} />}
                      {s.balance > 0 && <span className="to-come" style={{ flexGrow: s.balance }} />}
                    </div>
                  </td>
                  <td className={"right t-side " + (s.balance > 0 ? "red-text" : "")} data-label={s.balance > 0 ? "owes" : "balance"}>{num(s.balance)}</td>
                </tr>
              )}</MoreRows>
              {rows.length > 0 && (
                <tr className="total">
                  <td colSpan="4">Total, {plural(rows.length, "sale")}</td>
                  <td className="right t-amount">{num(sum((s) => s.salePrice))}</td>
                  <td className="right t-hide">{num(sum((s) => s.received))}</td>
                  <td className="right t-side" data-label="owed">{num(sum((s) => s.balance))}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {adding && builder && (
        <Modal title="New sale" wide onClose={() => setAdding(false)}>
          {projects.length === 0 ? <NeedProject /> : (
            <SaleForm projects={projects}
              startProjectId={params.get("projectId") || filters.projectId || undefined}
              startUnitId={params.get("unitId") || undefined}
              onCancel={() => setAdding(false)}
              onSaved={(id) => navigate(inArea("/sales/" + id))} />
          )}
        </Modal>
      )}
    </>
  );
}
