import { useState } from "react";
import { PackageOpen, Plus } from "lucide-react";
import { get } from "../../lib/api.js";
import { useAddParam, useFilters } from "../../lib/filters.js";
import { money, num, plural, showDate, today } from "../../lib/format.js";
import { useLoad } from "../../lib/useLoad.js";
import { clickableRow } from "../../lib/rows.js";
import EmptyState from "../../components/EmptyState.jsx";
import Modal from "../../components/Modal.jsx";
import PurchaseForm from "../../components/PurchaseForm.jsx";
import Status from "../../components/Status.jsx";

// S9 Purchases: every material bought, filtered by project, material and dates.
// Click a row to edit it. Add opens the same form; the amount works itself out from quantity × rate.
export default function Purchases() {
  const [filters, setFilter] = useFilters({ projectId: "", materialId: "", from: "", to: "" });
  const [adding, setAdding] = useAddParam();
  const [editing, setEditing] = useState(null);
  const [justAdded, setJustAdded] = useState(null);

  // The lists for the filters load once; the purchases again whenever a filter changes
  const { data: lists, error: listsError } = useLoad(async () => {
    const [projects, materials] = await Promise.all([get("/projects"), get("/materials")]);
    return { projects, materials };
  }, []);
  const { data: purchases, loading, error, reload } = useLoad(
    () => get("/purchases", filters),
    [filters.projectId, filters.materialId, filters.from, filters.to]
  );

  if (!lists || !purchases) return <Status loading={(loading || !lists) && !listsError} error={error || listsError} />;
  const { projects, materials } = lists;
  const total = purchases.reduce((t, p) => t + p.amount, 0);
  const saved = (id) => { setAdding(false); setEditing(null); setJustAdded(id); reload(); };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Purchases</h1>
          <span className="sub">{plural(purchases.length, "purchase")}, {money(total)}</span>
        </div>
        <span className="spacer" />
        <button className="btn" onClick={() => setAdding(true)} disabled={projects.length === 0}><Plus size={16} aria-hidden="true" />Add purchase</button>
      </div>

      <div className="toolbar">
        <label>Project
          <select name="projectId" value={filters.projectId} onChange={(e) => setFilter("projectId", e.target.value)}>
            <option value="">All projects</option>
            {projects.map((p) => <option key={p.projectId} value={p.projectId}>{p.projectName}</option>)}
          </select>
        </label>
        <label>Material
          <select name="materialId" value={filters.materialId} onChange={(e) => setFilter("materialId", e.target.value)}>
            <option value="">All materials</option>
            {materials.map((m) => <option key={m.materialId} value={m.materialId}>{m.materialName}</option>)}
          </select>
        </label>
        <label>From
          <input type="date" name="from" value={filters.from} onChange={(e) => setFilter("from", e.target.value)} max={today()} />
        </label>
        <label>To
          <input type="date" name="to" value={filters.to} onChange={(e) => setFilter("to", e.target.value)} max={today()} />
        </label>
      </div>

      {purchases.length === 0 && !filters.projectId && !filters.materialId && !filters.from && !filters.to ? (
        <div className="card">
          <EmptyState icon={PackageOpen} title="No purchases yet" text="Add the cement, steel and bricks bought for a project."
            action={projects.length > 0 && <button className="btn" onClick={() => setAdding(true)}><Plus size={16} aria-hidden="true" />Add purchase</button>} />
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr>
              <th>Date</th><th>Material</th><th>For</th><th className="right">Quantity</th><th className="right">Rate (₹)</th>
              <th>Supplier</th><th className="right">Amount (₹)</th>
            </tr></thead>
            <tbody>
              {purchases.length === 0 && <tr><td colSpan="7" className="empty">No purchase matches these filters.</td></tr>}
              {purchases.map((p) => (
                <tr key={p.purchaseId} {...clickableRow(() => setEditing(p))} tabIndex={-1} className={"clickable" + (p.purchaseId === justAdded ? " just-added" : "")}>
                  <td className="nowrap">{showDate(p.purchaseDate)}</td>
                  <td><button type="button" className="row-link" onClick={(ev) => { ev.stopPropagation(); setEditing(p); }}><span className="visually-hidden">Edit </span>{p.materialName}</button></td>
                  <td>{p.unitNumber || "Whole project"}<div className="muted small">{p.projectName}</div></td>
                  <td className="right nowrap">{num(p.quantity)} {p.measureUnit}</td>
                  <td className="right">{num(p.rate)}</td>
                  <td>{p.supplierName || <span className="muted">—</span>}</td>
                  <td className="right">{num(p.amount)}</td>
                </tr>
              ))}
              {purchases.length > 0 && (
                <tr className="total"><td colSpan="6">Total, {plural(purchases.length, "purchase")}</td><td className="right">{num(total)}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {adding && (
        <Modal title="Add purchase" wide onClose={() => setAdding(false)}>
          <PurchaseForm projects={projects} materials={materials} projectId={filters.projectId || undefined}
            onCancel={() => setAdding(false)} onSaved={saved} />
        </Modal>
      )}
      {editing && (
        <Modal title="Edit purchase" wide onClose={() => setEditing(null)}>
          <PurchaseForm projects={projects} materials={materials} purchase={editing}
            onCancel={() => setEditing(null)} onSaved={saved} onDeleted={() => { setEditing(null); reload(); }} />
        </Modal>
      )}
    </>
  );
}
