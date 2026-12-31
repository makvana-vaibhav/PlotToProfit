import { useState } from "react";
import { Trash2 } from "lucide-react";
import { del, post, put } from "../../lib/api.js";
import { inWords, money, today } from "../../lib/format.js";
import { useToast } from "../../components/Toast.jsx";
import Field from "../../components/Field.jsx";
import FormError from "../../components/FormError.jsx";
import MoreFields from "../../components/MoreFields.jsx";

// Add or edit a land. land = null to add a new one.
// Only the name, size and price are asked for at first; the seller and the rest are folded away.
// onSaved(id) gets the land's id; onDeleted is called after a delete.
export default function LandForm({ land, onSaved, onDeleted, onCancel }) {
  const toast = useToast();
  const [form, setForm] = useState({
    landName: land?.landName || "",
    location: land?.location || "",
    areaSqYd: land?.areaSqYd ?? "",
    price: land?.price ?? "",
    otherCharges: land?.otherCharges || "",
    sellerName: land?.sellerName || "",
    sellerPhone: land?.sellerPhone || "",
    surveyNumber: land?.surveyNumber || "",
    purchaseDate: land?.purchaseDate || "",
    notes: land?.notes || ""
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (name) => (e) => { setForm({ ...form, [name]: e.target.value }); setError(""); };

  const total = Number(form.price || 0) + Number(form.otherCharges || 0);
  const area = Number(form.areaSqYd);

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    const body = { ...form, otherCharges: form.otherCharges || 0 };
    try {
      const result = land ? await put("/lands/" + land.landId, body) : await post("/lands", body);
      toast(land ? "Land saved." : `${form.landName} added.`);
      onSaved(land ? land.landId : result.id);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm(`Delete ${land.landName} and its papers? This can't be undone.`)) return;
    try {
      await del("/lands/" + land.landId);
      toast(`${land.landName} deleted.`);
      onDeleted();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <form className="m-form" onSubmit={handleSubmit}>
      <div className="form-grid">
        <Field label="Name" required hint="What you call this land">
          <input name="landName" value={form.landName} onChange={set("landName")} maxLength={150} required autoComplete="off" placeholder="e.g. Kalawad Road plot…" />
        </Field>
        <Field label="Location">
          <input name="location" value={form.location} onChange={set("location")} maxLength={300} autoComplete="off" placeholder="e.g. Kalawad Road, Rajkot…" />
        </Field>
        <Field label="Area (sq yd)" required>
          <input name="areaSqYd" inputMode="decimal" value={form.areaSqYd} onChange={set("areaSqYd")} required autoComplete="off" />
        </Field>
        <Field label="Price (₹)" required hint="What the seller was paid">
          <input name="price" inputMode="decimal" value={form.price} onChange={set("price")} required autoComplete="off" />
        </Field>
        <Field label="Other charges (₹)" hint="Stamp duty, registration, brokerage">
          <input name="otherCharges" inputMode="decimal" value={form.otherCharges} onChange={set("otherCharges")} autoComplete="off" />
        </Field>
      </div>

      {total > 0 && (
        <div className="live-result" aria-live="polite">
          <span>The land cost you <b>{money(total)}</b> <span className="muted">{inWords(total)}</span></span>
          {area > 0 && <span className="muted">{money(Math.round(total / area))} per sq yd</span>}
        </div>
      )}

      <MoreFields label="Seller, survey number and notes" open={!!(land?.sellerName || land?.sellerPhone || land?.surveyNumber || land?.purchaseDate || land?.notes)}>
        <div className="form-grid">
          <Field label="Bought from">
            <input name="sellerName" value={form.sellerName} onChange={set("sellerName")} maxLength={150} autoComplete="off" />
          </Field>
          <Field label="Seller's mobile">
            <input type="tel" name="sellerPhone" inputMode="tel" value={form.sellerPhone} onChange={set("sellerPhone")} maxLength={15} autoComplete="off" />
          </Field>
          <Field label="Survey number">
            <input name="surveyNumber" value={form.surveyNumber} onChange={set("surveyNumber")} maxLength={50} autoComplete="off" spellCheck={false} />
          </Field>
          <Field label="Bought on">
            <input type="date" name="purchaseDate" value={form.purchaseDate} max={today()} onChange={set("purchaseDate")} />
          </Field>
        </div>
        <Field label="Notes">
          <textarea name="notes" rows={2} value={form.notes} onChange={set("notes")} maxLength={500} />
        </Field>
      </MoreFields>

      <FormError>{error}</FormError>
      <div className="form-actions">
        {land && <button type="button" className="btn btn-danger" onClick={handleDelete}><Trash2 size={16} aria-hidden="true" />Delete</button>}
        <span style={{ flex: 1 }} />
        <button type="button" className="btn btn-light" onClick={onCancel}>Cancel</button>
        <button className="btn" disabled={busy}>{busy ? "Saving…" : land ? "Save land" : "Add land"}</button>
      </div>
    </form>
  );
}
