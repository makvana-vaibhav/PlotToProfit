import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { del, get, post, put } from "../../lib/api.js";
import { stillBuilding } from "../../lib/costs.js";
import { inWords, money, sqft, today, unitKind } from "../../lib/format.js";
import { useLoad } from "../../lib/useLoad.js";
import { useToast } from "../../components/Toast.jsx";
import Field from "../../components/Field.jsx";
import FormError from "../../components/FormError.jsx";

// New sale (S15) or edit a sale (S16, projects = only the sale's own). sale = null for a new one.
// A new sale lists only the Available units of the chosen project; saving it books the unit.
// The price starts at the unit's asking price; the line under it shows the profit while it is typed.
export default function SaleForm({ sale, projects, startProjectId, startUnitId, onSaved, onDeleted, onCancel }) {
  const toast = useToast();
  const [projectId, setProjectId] = useState(sale?.projectId || startProjectId || projects[0].projectId);
  const [form, setForm] = useState({
    unitId: sale?.unitId || startUnitId || "",
    buyerName: sale?.buyerName || "",
    buyerPhone: sale?.buyerPhone || "",
    buyerAddress: sale?.buyerAddress || "",
    saleDate: sale?.saleDate || today(),
    salePrice: sale?.salePrice ?? ""
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (name) => (e) => { setForm({ ...form, [name]: e.target.value }); setError(""); };

  // The units to pick from: the available ones of the project (or, when editing, the sold unit itself)
  const { data: units } = useLoad(async () => {
    if (sale) return [await get("/units/" + sale.unitId)];
    return projectId ? get("/units", { projectId, status: "Available" }) : [];
  }, [projectId, sale]);

  const unit = units?.find((u) => String(u.unitId) === String(form.unitId));
  // Picking a unit fills in its asking price, unless a price of one's own was typed
  const [filledPrice, setFilledPrice] = useState("");
  useEffect(() => {
    if (sale || !unit) return;
    const asking = unit.askingPrice ? String(unit.askingPrice) : "";
    setForm((f) => (f.salePrice === "" || f.salePrice === filledPrice ? { ...f, salePrice: asking } : f));
    setFilledPrice(asking);
  }, [unit?.unitId]);

  const price = Number(form.salePrice);
  const profit = unit && price > 0 ? price - unit.totalCost : null;
  const project = projects.find((p) => String(p.projectId) === String(projectId));
  const soFar = project && stillBuilding(project) ? " so far" : ""; // more will be spent before it is finished

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const result = sale ? await put("/sales/" + sale.saleId, form) : await post("/sales", form);
      toast(sale ? "Sale saved." : `${unit?.unitNumber || "Unit"} booked for ${form.buyerName}.`);
      onSaved(sale ? sale.saleId : result.id);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm(`Delete this sale? ${sale.unitNumber} becomes available again.`)) return;
    try {
      await del("/sales/" + sale.saleId);
      toast("Sale deleted.");
      onDeleted();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <form className="m-form" onSubmit={handleSubmit}>
      <div className="form-grid">
        {!sale && (
          <Field label="Project" required>
            <select name="projectId" value={projectId} onChange={(e) => { setProjectId(e.target.value); setForm({ ...form, unitId: "" }); }} required>
              {projects.map((p) => <option key={p.projectId} value={p.projectId}>{p.projectName}</option>)}
            </select>
          </Field>
        )}
        <Field label="Unit" required hint={sale ? "To sell another unit, delete this sale and make a new one" : "Only units still available are listed"}>
          <select name="unitId" value={form.unitId} onChange={set("unitId")} required disabled={!!sale}>
            <option value="">{units && units.length === 0 ? "No unit is available" : "Pick a unit…"}</option>
            {units?.map((u) => <option key={u.unitId} value={u.unitId}>{u.unitNumber}, {unitKind(u)}, {sqft(u.areaSqFt)}</option>)}
          </select>
        </Field>
      </div>

      <h4 className="form-section">Buyer</h4>
      <div className="form-grid">
        <Field label="Name" required>
          <input name="buyerName" value={form.buyerName} onChange={set("buyerName")} maxLength={150} required autoComplete="off" />
        </Field>
        <Field label="Mobile" required>
          <input type="tel" name="buyerPhone" inputMode="numeric" value={form.buyerPhone} onChange={set("buyerPhone")} maxLength={10} pattern="[0-9]{10}" title="10-digit mobile number" required autoComplete="off" placeholder="10-digit mobile…" />
        </Field>
        <Field label="Address">
          <input name="buyerAddress" value={form.buyerAddress} onChange={set("buyerAddress")} maxLength={300} autoComplete="off" />
        </Field>
        <Field label="Sale date" required>
          <input type="date" name="saleDate" value={form.saleDate} onChange={set("saleDate")} max={today()} required />
        </Field>
      </div>

      <Field label="Sale price (₹)" required hint={[price > 0 && inWords(price), !sale && unit?.askingPrice > 0 && price !== unit.askingPrice && `asking ${money(unit.askingPrice)}`].filter(Boolean).join(", ") || undefined}>
        <input name="salePrice" inputMode="decimal" value={form.salePrice} onChange={set("salePrice")} required autoComplete="off" />
      </Field>
      {/* The unit's cost is known, so the profit at this price can be shown before saving */}
      {unit && (
        <div className="live-result" aria-live="polite">
          <span className="muted">{unit.unitNumber} cost {money(unit.totalCost)}{soFar}</span>
          {profit !== null
            ? <span>Profit at this price <b className={profit < 0 ? "red-text" : "green-text"}>{money(profit)}</b></span>
            : <span className="muted">Enter the price to see the profit</span>}
        </div>
      )}

      <FormError>{error}</FormError>
      <div className="form-actions">
        {sale && <button type="button" className="btn btn-danger" onClick={handleDelete}><Trash2 size={16} aria-hidden="true" />Delete</button>}
        <span style={{ flex: 1 }} />
        <button type="button" className="btn btn-light" onClick={onCancel}>Cancel</button>
        <button className="btn" disabled={busy}>{busy ? "Saving…" : sale ? "Save sale" : "Book unit"}</button>
      </div>
    </form>
  );
}
