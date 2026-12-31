import { useState } from "react";
import { FileClock, PackageOpen, Plus } from "lucide-react";
import { get, put } from "../../lib/api.js";
import { useAddParam, useFilters } from "../../lib/filters.js";
import { money, num, plural, showDate, today } from "../../lib/format.js";
import { clickableRow } from "../../lib/rows.js";
import { isBuilder } from "../../lib/session.js";
import { useLoad } from "../../lib/useLoad.js";
import { useToast } from "../../components/Toast.jsx";
import { costFor } from "../../components/CostFor.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import MoreRows from "../../components/MoreRows.jsx";
import Field from "../../components/Field.jsx";
import FormError from "../../components/FormError.jsx";
import Modal from "../../components/Modal.jsx";
import NeedProject from "../../components/NeedProject.jsx";
import PurchaseForm from "../../components/PurchaseForm.jsx";
import RankBars from "../../components/RankBars.jsx";
import StatTile from "../../components/StatTile.jsx";
import Status from "../../components/Status.jsx";

// Purchases: every material bought, filtered by project, material and dates. Click a row to edit it.
// What a supervisor received has no rate yet: those rows are marked, and "Add rate" fills one in
// from the bill with a single box. Until then the purchase counts as ₹0.
export default function Purchases() {
  const [filters, setFilter] = useFilters({ projectId: "", materialId: "", from: "", to: "", needsRate: "" });
  const [adding, setAdding] = useAddParam();
  const [editing, setEditing] = useState(null);
  const [rating, setRating] = useState(null);     // the purchase getting its rate
  const [justAdded, setJustAdded] = useState(null);

  // The lists for the filters load once; the purchases again whenever a filter changes
  const { data: lists, error: listsError } = useLoad(async () => {
    const [projects, materials] = await Promise.all([get("/projects"), get("/materials")]);
    return { projects, materials };
  }, []);
  const { data, loading, error, reload } = useLoad(async () => {
    const [purchases, waiting] = await Promise.all([get("/purchases", filters), get("/purchases", { needsRate: true })]);
    return { purchases, waiting };
  }, [filters.projectId, filters.materialId, filters.from, filters.to, filters.needsRate]);

  if (!lists || !data) return <Status loading={(loading || !lists) && !listsError} error={error || listsError} />;
  const { projects, materials } = lists;
  const { purchases, waiting } = data;
  const total = purchases.reduce((t, p) => t + (p.amount || 0), 0);
  const filtered = Object.values(filters).some((v) => v !== "");
  const saved = (id) => { setAdding(false); setEditing(null); setRating(null); setJustAdded(id); reload(); };
  const addButton = <button className="btn" onClick={() => setAdding(true)}><Plus size={16} aria-hidden="true" />Add purchase</button>;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Purchases</h1>
          <span className="sub">The material bought for every project</span>
        </div>
        <span className="spacer" />
        {addButton}
      </div>

      {waiting.length > 0 && (
        <div className="notice">
          <FileClock size={18} aria-hidden="true" />
          <span><b>{plural(waiting.length, "purchase")} waiting for a rate.</b> {waiting.length === 1 ? "It counts" : "They count"} as ₹0 until the bill's rate is filled in.</span>
          <button type="button" className="btn btn-light btn-sm" onClick={() => setFilter("needsRate", filters.needsRate ? "" : "true")}>{filters.needsRate ? "Show all purchases" : "Show them"}</button>
        </div>
      )}

      {/* The total of what is listed below, and which materials it went to */}
      {total > 0 && !filters.needsRate && (
        <div className="breakdown">
          <div className="kpis"><StatTile lead label="Bought" value={total} note={plural(purchases.length, "purchase")} /></div>
          <RankBars rows={purchases} name={(p) => p.materialName} value={(p) => p.amount} />
        </div>
      )}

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

      {purchases.length === 0 && !filtered ? (
        <div className="card">
          <EmptyState icon={PackageOpen} title="No purchases yet" text="Add the cement, steel and bricks bought for a project." action={addButton} />
        </div>
      ) : (
        <div className="table-wrap">
          <table className="stack">
            <thead><tr>
              <th>Date</th><th>Material</th><th>For</th><th className="right">Quantity</th><th className="right">Rate (₹)</th>
              <th>Supplier</th><th className="right">Amount (₹)</th>
            </tr></thead>
            <tbody>
              {purchases.length === 0 && <tr><td colSpan="7" className="empty">{filters.needsRate ? "Every purchase has its rate." : "No purchase matches these filters."}</td></tr>}
              <MoreRows rows={purchases} columns={7}>{(p) => (
                <tr key={p.purchaseId} {...clickableRow(() => setEditing(p))} tabIndex={-1} className={"clickable" + (p.purchaseId === justAdded ? " just-added" : "")}>
                  <td className="nowrap">{showDate(p.purchaseDate)}</td>
                  <td className="t-main"><button type="button" className="row-link" onClick={(ev) => { ev.stopPropagation(); setEditing(p); }}><span className="visually-hidden">Edit </span>{p.materialName}</button></td>
                  <td>{costFor(p)}<div className="muted small">{p.projectName}</div></td>
                  <td className="right nowrap t-side">{num(p.quantity)} {p.measureUnit}</td>
                  {p.rate == null ? (
                    // The rate is still to come: a button in its place
                    <td className="right t-amount no-sign"><button type="button" className="btn-rate" onClick={(ev) => { ev.stopPropagation(); setRating(p); }} aria-label={`Add the rate of ${p.materialName}, ${showDate(p.purchaseDate)}`}>Add rate</button></td>
                  ) : <td className="right t-hide">{num(p.rate)}</td>}
                  <td className={p.supplierName ? "" : "t-hide"}>{p.supplierName || <span className="muted">—</span>}</td>
                  <td className={"right " + (p.amount == null ? "t-hide" : "t-amount")}>{p.amount == null ? <span className="muted">—</span> : num(p.amount)}</td>
                </tr>
              )}</MoreRows>
              {purchases.length > 0 && (
                <tr className="total"><td colSpan="6">Total, {plural(purchases.length, "purchase")}</td><td className="right t-amount">{num(total)}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {adding && (
        <Modal title="Add purchase" wide onClose={() => setAdding(false)}>
          {projects.length === 0 ? <NeedProject /> : (
            <PurchaseForm projects={projects} materials={materials} projectId={filters.projectId || undefined}
              onCancel={() => setAdding(false)} onSaved={saved} />
          )}
        </Modal>
      )}
      {editing && (
        <Modal title="Edit purchase" wide onClose={() => setEditing(null)}>
          <PurchaseForm projects={projects} materials={materials} purchase={editing}
            onCancel={() => setEditing(null)} onSaved={saved} onDeleted={isBuilder() && (() => { setEditing(null); reload(); })} />
        </Modal>
      )}
      {rating && (
        <Modal title={"Rate of " + rating.materialName} onClose={() => setRating(null)}>
          <RateForm purchase={rating} onCancel={() => setRating(null)} onSaved={saved} />
        </Modal>
      )}
    </>
  );
}

// Fills in the rate of one purchase from its bill. Everything else about it stays as it is.
function RateForm({ purchase: p, onSaved, onCancel }) {
  const toast = useToast();
  const [rate, setRate] = useState("");
  const [supplierName, setSupplierName] = useState(p.supplierName || "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const amount = p.quantity * Number(rate);

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await put("/purchases/" + p.purchaseId, {
        projectId: p.projectId, buildingId: p.unitId ? null : p.buildingId, unitId: p.unitId, materialId: p.materialId,
        purchaseDate: p.purchaseDate, quantity: p.quantity, rate, supplierName, notes: p.notes
      });
      toast(`${p.materialName}: ${money(amount)} saved.`);
      onSaved(p.purchaseId);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form className="m-form" onSubmit={handleSubmit}>
      <p className="muted" style={{ margin: 0 }}>{num(p.quantity)} {p.measureUnit} came to {p.projectName} on {showDate(p.purchaseDate)}{p.supplierName ? ` from ${p.supplierName}` : ""}.{p.notes ? ` Note: ${p.notes}` : ""}</p>
      <div className="form-grid">
        <Field label={`Rate (₹ per ${p.measureUnit})`} required hint="From the bill">
          <input name="rate" inputMode="decimal" value={rate} onChange={(e) => { setRate(e.target.value); setError(""); }} required autoComplete="off" />
        </Field>
        <Field label="Supplier">
          <input name="supplierName" value={supplierName} onChange={(e) => setSupplierName(e.target.value)} maxLength={150} autoComplete="off" />
        </Field>
      </div>
      <div className="live-result" aria-live="polite"><span className="muted">Amount</span><b>{amount > 0 ? money(amount) : "—"}</b></div>
      <FormError>{error}</FormError>
      <div className="form-actions">
        <button type="button" className="btn btn-light" onClick={onCancel}>Cancel</button>
        <button className="btn" disabled={busy}>{busy ? "Saving…" : "Save rate"}</button>
      </div>
    </form>
  );
}
