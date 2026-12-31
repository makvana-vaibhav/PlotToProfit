import { useState } from "react";
import { Trash2 } from "lucide-react";
import { del, post, put } from "../lib/api.js";
import { money, today } from "../lib/format.js";
import { useToast } from "./Toast.jsx";
import CostFor from "./CostFor.jsx";
import Field from "./Field.jsx";
import FormError from "./FormError.jsx";
import MoreFields from "./MoreFields.jsx";

// Add or edit a material purchase. Used by the builder and the accountant (in a popup),
// and by the supervisor, who records what came to site without any money.
//   projects  - the projects to pick from; leave it out for a supervisor (their project is fixed)
//   projectId - the supervisor's project, or the project to start with
//   purchase  - the purchase to edit, or nothing to add one
//   noRate    - true for a supervisor: no rate and no amount. The office fills in the rate from the bill.
// The amount is worked out while the quantity and rate are typed. After adding, the form clears
// (but keeps the project and date), so the next entry is quick.
export default function PurchaseForm({ projects, projectId: fixedProjectId, materials, purchase, noRate, onSaved, onDeleted, onCancel }) {
  const toast = useToast();
  const start = {
    projectId: purchase?.projectId || fixedProjectId || projects?.[0]?.projectId || "",
    // A purchase for one unit also comes with the unit's building; only one of the two is saved
    buildingId: purchase?.unitId ? "" : purchase?.buildingId || "",
    unitId: purchase?.unitId || "",
    materialId: purchase?.materialId || "",
    purchaseDate: purchase?.purchaseDate || today(),
    quantity: purchase?.quantity ?? "",
    rate: purchase?.rate ?? "",
    supplierName: purchase?.supplierName || "",
    notes: purchase?.notes || ""
  };
  const [form, setForm] = useState(start);
  const [saves, setSaves] = useState(0); // a new number clears the "what was it for" part too
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (name) => (e) => { setForm({ ...form, [name]: e.target.value }); setError(""); };

  const material = materials.find((m) => String(m.materialId) === String(form.materialId));
  const amount = Number(form.quantity) * Number(form.rate);

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const { rate, ...withoutRate } = form;
      const body = noRate ? withoutRate : form;
      const result = purchase ? await put("/purchases/" + purchase.purchaseId, body) : await post("/purchases", body);
      const name = material?.materialName || "Purchase";
      toast(purchase ? "Purchase saved." : amount > 0 ? `${name} of ${money(amount)} saved.` : `${name}, ${form.quantity} ${material?.measureUnit || ""} saved.`);
      if (!purchase) {
        setForm({ ...start, projectId: form.projectId, purchaseDate: form.purchaseDate });
        setSaves(saves + 1);
      }
      onSaved(purchase ? purchase.purchaseId : result.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm(`Delete this purchase of ${purchase.materialName}? This can't be undone.`)) return;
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
            <select name="projectId" value={form.projectId} onChange={(e) => setForm({ ...form, projectId: e.target.value, buildingId: "", unitId: "" })} required>
              {projects.map((p) => <option key={p.projectId} value={p.projectId}>{p.projectName}</option>)}
            </select>
          </Field>
        )}
        <Field label="Material" required>
          <select name="materialId" value={form.materialId} onChange={set("materialId")} required>
            <option value="">Pick a material…</option>
            {materials.map((m) => <option key={m.materialId} value={m.materialId}>{m.materialName} ({m.measureUnit})</option>)}
          </select>
        </Field>
        <Field label={material ? `Quantity (${material.measureUnit})` : "Quantity"} required>
          <input name="quantity" inputMode="decimal" value={form.quantity} onChange={set("quantity")} required autoComplete="off" />
        </Field>
        {!noRate && (
          <Field label={material ? `Rate (₹ per ${material.measureUnit})` : "Rate (₹)"} hint="Leave empty if the bill has not come yet">
            <input name="rate" inputMode="decimal" value={form.rate} onChange={set("rate")} autoComplete="off" />
          </Field>
        )}
        <Field label="Date" required>
          <input type="date" name="purchaseDate" value={form.purchaseDate} onChange={set("purchaseDate")} max={today()} required />
        </Field>
        {noRate && (
          <Field label="From (supplier)">
            <input name="supplierName" value={form.supplierName} onChange={set("supplierName")} maxLength={150} autoComplete="off" />
          </Field>
        )}
      </div>

      {/* Quantity × rate, worked out while typing */}
      {!noRate && (
        <div className="live-result" aria-live="polite">
          <span className="muted">Amount</span>
          {amount > 0 ? <b>{money(amount)}</b> : <span className="muted">{form.rate === "" ? "Counts as ₹0 until the rate is filled in" : "—"}</span>}
        </div>
      )}

      <CostFor key={`${form.projectId}-${saves}`} projectId={form.projectId} buildingId={form.buildingId} unitId={form.unitId}
        onChange={(picked) => { setForm({ ...form, ...picked }); setError(""); }} />

      <MoreFields label={noRate ? "Add a note" : "Supplier and notes"} open={!!(purchase?.supplierName || purchase?.notes)}>
        <div className="form-grid">
          {!noRate && (
            <Field label="Supplier">
              <input name="supplierName" value={form.supplierName} onChange={set("supplierName")} maxLength={150} autoComplete="off" />
            </Field>
          )}
          <Field label="Notes">
            <input name="notes" value={form.notes} onChange={set("notes")} maxLength={255} autoComplete="off" placeholder={noRate ? "e.g. 2 bags were wet…" : "e.g. bill number…"} />
          </Field>
        </div>
      </MoreFields>

      <FormError>{error}</FormError>
      <div className="form-actions">
        {purchase && onDeleted && <button type="button" className="btn btn-danger" onClick={handleDelete}><Trash2 size={16} aria-hidden="true" />Delete</button>}
        <span style={{ flex: 1 }} />
        {onCancel && <button type="button" className="btn btn-light" onClick={onCancel}>Cancel</button>}
        <button className="btn" disabled={busy}>{busy ? "Saving…" : noRate ? "Save material" : "Save purchase"}</button>
      </div>
    </form>
  );
}
