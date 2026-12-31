import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Plus, Receipt, Search } from "lucide-react";
import { get } from "../../lib/api.js";
import { useAddParam, useFilters } from "../../lib/filters.js";
import { num, plural, showDate, today } from "../../lib/format.js";
import { isBuilder } from "../../lib/session.js";
import { useLoad } from "../../lib/useLoad.js";
import { clickableRow } from "../../lib/rows.js";
import { costFor } from "../../components/CostFor.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import MoreRows from "../../components/MoreRows.jsx";
import ExpenseForm, { EXPENSE_CATEGORIES } from "../../components/ExpenseForm.jsx";
import Modal from "../../components/Modal.jsx";
import NeedProject from "../../components/NeedProject.jsx";
import RankBars from "../../components/RankBars.jsx";
import StatTile from "../../components/StatTile.jsx";
import Status from "../../components/Status.jsx";

// Expenses: everything paid that is not a material purchase or a wage,
// filtered by project, kind and dates, with a search over what it was for and who was paid.
// "Record the fee" of an approval comes here with ?add=1&projectId=3&category=Approvals&what=RERA registration fee
export default function Expenses() {
  const [filters, setFilter] = useFilters({ projectId: "", category: "", from: "", to: "", search: "" });
  const [adding, setAdding] = useAddParam("what");
  const [params] = useSearchParams();
  const [editing, setEditing] = useState(null);
  const [justAdded, setJustAdded] = useState(null);

  const { data: projects, error: projectsError } = useLoad(() => get("/projects"), []);
  const { data: expenses, loading, error, reload } = useLoad(
    () => get("/expenses", { projectId: filters.projectId, category: filters.category, from: filters.from, to: filters.to }),
    [filters.projectId, filters.category, filters.from, filters.to]
  );

  if (!projects || !expenses) return <Status loading={(loading || !projects) && !projectsError} error={error || projectsError} />;

  const words = filters.search.trim().toLowerCase();
  const rows = expenses.filter((e) => !words || `${e.description} ${e.paidTo || ""} ${costFor(e)}`.toLowerCase().includes(words));
  const total = rows.reduce((t, e) => t + e.amount, 0);
  const filtered = filters.projectId || filters.category || filters.from || filters.to || filters.search;
  const saved = (id) => { setAdding(false); setEditing(null); setJustAdded(id); reload(); };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Expenses</h1>
          <span className="sub">Everything paid that is not material or a wage</span>
        </div>
        <span className="spacer" />
        <button className="btn" onClick={() => setAdding(true)}><Plus size={16} aria-hidden="true" />Add expense</button>
      </div>

      {/* The total of what is listed below, and what kind of expense it was */}
      {total > 0 && (
        <div className="breakdown">
          <div className="kpis"><StatTile lead label="Paid" value={total} note={plural(rows.length, "expense")} /></div>
          <RankBars rows={rows} name={(e) => e.category} value={(e) => e.amount} />
        </div>
      )}

      <div className="toolbar">
        <label className="search">Search
          <Search size={16} aria-hidden="true" />
          <input type="search" name="search" value={filters.search} onChange={(e) => setFilter("search", e.target.value)} placeholder="What for or paid to…" autoComplete="off" />
        </label>
        <label>Project
          <select name="projectId" value={filters.projectId} onChange={(e) => setFilter("projectId", e.target.value)}>
            <option value="">All projects</option>
            {projects.map((p) => <option key={p.projectId} value={p.projectId}>{p.projectName}</option>)}
          </select>
        </label>
        <label>Kind
          <select name="category" value={filters.category} onChange={(e) => setFilter("category", e.target.value)}>
            <option value="">All kinds</option>
            {EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label>From
          <input type="date" name="from" value={filters.from} onChange={(e) => setFilter("from", e.target.value)} max={today()} />
        </label>
        <label>To
          <input type="date" name="to" value={filters.to} onChange={(e) => setFilter("to", e.target.value)} max={today()} />
        </label>
      </div>

      {expenses.length === 0 && !filtered ? (
        <div className="card">
          <EmptyState icon={Receipt} title="No expenses yet" text="Add transport, labour contracts, government fees and bills."
            action={<button className="btn" onClick={() => setAdding(true)}><Plus size={16} aria-hidden="true" />Add expense</button>} />
        </div>
      ) : (
        <div className="table-wrap">
          <table className="stack">
            <thead><tr>
              <th>Date</th><th>Kind</th><th>What for</th><th>For</th><th>Paid to</th><th className="right">Amount (₹)</th>
            </tr></thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan="6" className="empty">No expense matches. Clear the search or the filters.</td></tr>}
              <MoreRows rows={rows} columns={6}>{(e) => (
                <tr key={e.expenseId} {...clickableRow(() => setEditing(e))} tabIndex={-1} className={"clickable" + (e.expenseId === justAdded ? " just-added" : "")}>
                  <td className="nowrap">{showDate(e.expenseDate)}</td>
                  <td>{e.category}</td>
                  <td className="t-main"><button type="button" className="row-link" onClick={(ev) => { ev.stopPropagation(); setEditing(e); }}><span className="visually-hidden">Edit </span>{e.description}</button></td>
                  <td>{costFor(e)}<div className="muted small">{e.projectName}</div></td>
                  <td className={e.paidTo ? "" : "t-hide"}>{e.paidTo || <span className="muted">—</span>}</td>
                  <td className="right t-amount">{num(e.amount)}</td>
                </tr>
              )}</MoreRows>
              {rows.length > 0 && (
                <tr className="total"><td colSpan="5">Total, {plural(rows.length, "expense")}</td><td className="right t-amount">{num(total)}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {adding && (
        <Modal title="Add expense" wide onClose={() => setAdding(false)}>
          {projects.length === 0 ? <NeedProject /> : (
            <ExpenseForm projects={projects} projectId={filters.projectId} category={filters.category} description={params.get("what")}
              onCancel={() => setAdding(false)} onSaved={saved} />
          )}
        </Modal>
      )}
      {editing && (
        <Modal title="Edit expense" wide onClose={() => setEditing(null)}>
          <ExpenseForm projects={projects} expense={editing}
            onCancel={() => setEditing(null)} onSaved={saved} onDeleted={isBuilder() && (() => { setEditing(null); reload(); })} />
        </Modal>
      )}
    </>
  );
}
