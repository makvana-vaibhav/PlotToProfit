import { useState } from "react";
import { CircleAlert, Trash2 } from "lucide-react";
import { del, get, post, put } from "../lib/api.js";
import { money, today } from "../lib/format.js";
import { useLoad } from "../lib/useLoad.js";
import { useToast } from "./Toast.jsx";
import Field from "./Field.jsx";

// Add or edit a material purchase. Used by the builder (S9, in a popup) and the supervisor (S21).
//   projects  - the builder's projects to pick from; leave it out for a supervisor (their project is fixed)
//   projectId - the supervisor's project, or the project to start with
//   purchase  - the purchase to edit, or nothing to add one
// The amount is worked out while the quantity and rate are typed. After adding, the form clears
// (but keeps the project and date), so the next entry is quick.
export default function PurchaseForm({ projects, projectId: fixedProjectId, materials, purchase, onSaved, onDeleted, onCancel }) {
  const toast = useToast();
  const start = {
    projectId: purchase?.projectId || fixedProjectId || projects?.[0]?.projectId || "",
    unitId: purchase?.unitId || "",
    materialId: purchase?.materialId || "",
    purchaseDate: purchase?.purchaseDate || today(),
    quantity: purchase?.quantity ?? "",
    rate: purchase?.rate ?? "",
    supplierName: purchase?.supplierName || "",
    notes: purchase?.notes || ""
  };
  const [form, setForm] = useState(start);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (name) => (e) => { setForm({ ...form, [name]: e.target.value }); setError(""); };

  // The units of the project, for a purchase that was for one unit only
  const { data: units } = useLoad(() => (form.projectId ? get("/units", { projectId: form.projectId }) : Promise.resolve([])), [form.projectId]);

  const material = materials.find((m) => String(m.materialId) === String(form.materialId));
  const amount = Number(form.quantity) * Number(form.rate);

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const result = purchase ? await put("/purchases/" + purchase.purchaseId, form) : await post("/purchases", form);
      toast(purchase ? "Purchase saved." : `${material?.materialName || "Purchase"} of ${money(amount)} saved.`);
      if (!purchase) setForm({ ...start, projectId: form.projectId, purchaseDate: form.purchaseDate });
      onSaved(purchase ? purchase.purchaseId : result.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm(`Delete this purchase of ${money(purchase.amount)}? This can't be undone.`)) return;
    try {
      await del("/purchases/" + purchase.purchaseId);
      toast("Purchase deleted.");
      onDeleted();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <form className="m-form" onSubmit={handleSubmit}>
      <div className="form-grid">
        {projects && (
          <Field label="Project" required>
            <select name="projectId" value={form.projectId} onChange={(e) => setForm({ ...form, projectId: e.target.value, unitId: "" })} required>
              {projects.map((p) => <option key={p.projectId} value={p.projectId}>{p.projectName}</option>)}
            </select>
          </Field>
        )}
        <Field label="For" hint="A unit only when it was bought for that unit alone">
          <select name="unitId" value={form.unitId} onChange={set("unitId")}>
            <option value="">Whole project</option>
            {units?.map((u) => <option key={u.unitId} value={u.unitId}>{u.unitNumber}</option>)}
          </select>
        </Field>
        <Field label="Material" required>
          <select name="materialId" value={form.materialId} onChange={set("materialId")} required>
            <option value="">Pick a material…</option>
            {materials.map((m) => <option key={m.materialId} value={m.materialId}>{m.materialName} ({m.measureUnit})</option>)}
          </select>
        </Field>
        <Field label="Date" required>
          <input type="date" name="purchaseDate" value={form.purchaseDate} onChange={set("purchaseDate")} max={today()} required />
        </Field>
        <Field label={material ? `Quantity (${material.measureUnit})` : "Quantity"} required>
          <input name="quantity" inputMode="decimal" value={form.quantity} onChange={set("quantity")} required autoComplete="off" />
        </Field>
        <Field label={material ? `Rate (₹ per ${material.measureUnit})` : "Rate (₹)"} required>
          <input name="rate" inputMode="decimal" value={form.rate} onChange={set("rate")} required autoComplete="off" />
        </Field>
      </div>

      {/* Quantity × rate, worked out while typing */}
      <div className="live-result" aria-live="polite">
        <span className="muted">Amount</span>
        <b>{amount > 0 ? money(amount) : "—"}</b>
      </div>

      <div className="form-grid">
        <Field label="Supplier">
          <input name="supplierName" value={form.supplierName} onChange={set("supplierName")} maxLength={150} autoComplete="off" />
        </Field>
        <Field label="Notes">
          <input name="notes" value={form.notes} onChange={set("notes")} maxLength={255} autoComplete="off" placeholder="e.g. bill number…" />
        </Field>
      </div>

      {error && <div className="error-text" role="alert"><CircleAlert size={17} aria-hidden="true" />{error}</div>}
      <div className="form-actions">
        {purchase && onDeleted && <button type="button" className="btn btn-danger" onClick={handleDelete}><Trash2 size={16} aria-hidden="true" />Delete</button>}
        <span style={{ flex: 1 }} />
        {onCancel && <button type="button" className="btn btn-light" onClick={onCancel}>Cancel</button>}
        <button className="btn" disabled={busy}>{busy ? "Saving…" : "Save purchase"}</button>
      </div>
    </form>
  );
}
