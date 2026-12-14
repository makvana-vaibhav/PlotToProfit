import { useRef, useState } from "react";
import { CircleAlert } from "lucide-react";
import { post } from "../../lib/api.js";
import { plural, sqft } from "../../lib/format.js";
import { useToast } from "../../components/Toast.jsx";
import Field from "../../components/Field.jsx";

const TYPES = ["Row House", "Flat", "Shop"];

// Unit numbers the way the database makes them (spUnitsManage BULK): the prefix, then the
// number padded to at least 2 digits, e.g. "RH-" 1..20 -> RH-01 ... RH-20.
function unitNumbers(prefix, from, to) {
  const width = Math.max(2, String(to).length);
  const list = [];
  for (let n = from; n <= to; n++) list.push(prefix + String(n).padStart(width, "0"));
  return list;
}

// Adds many units at once ("RH-01 to RH-20, Row House, 1,000 sq ft").
// The line under the form shows what will be added while typing; if any of those numbers
// already exist, it says so before saving (the API would refuse the whole lot).
export default function AddUnitsForm({ projectId, existing, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState({ prefix: "RH-", fromNumber: "1", toNumber: "20", unitType: "Row House", wing: "", floorNumber: "", areaSqFt: "1000" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (name) => (e) => { setForm({ ...form, [name]: e.target.value }); setError(""); };
  const fromInput = useRef(null);

  const from = parseInt(form.fromNumber, 10);
  const to = parseInt(form.toNumber, 10);
  const valid = Number.isInteger(from) && Number.isInteger(to) && from >= 0 && to >= from && to - from < 500;
  const numbers = valid ? unitNumbers(form.prefix, from, to) : [];
  const taken = numbers.filter((n) => existing.some((u) => u.unitNumber === n));

  async function handleSubmit(e) {
    e.preventDefault();
    // The button stays on. A wrong range is already explained under the form, so the cursor
    // just goes to the numbers to fix.
    if (!valid || taken.length > 0) {
      fromInput.current?.focus();
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await post("/units/bulk", {
        projectId, prefix: form.prefix, fromNumber: from, toNumber: to, unitType: form.unitType,
        wing: form.unitType === "Row House" ? "" : form.wing,
        floorNumber: form.unitType === "Row House" ? "" : form.floorNumber,
        areaSqFt: form.areaSqFt
      });
      toast(result.message);
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="m-form" onSubmit={handleSubmit}>
      <Field label="Type">
        <div className="choice" role="group" aria-label="Type">
          {TYPES.map((t) => (
            <button key={t} type="button" aria-pressed={form.unitType === t}
              className={form.unitType === t ? "active" : ""} onClick={() => setForm({ ...form, unitType: t })}>{t}</button>
          ))}
        </div>
      </Field>

      <div className="form-grid" style={{ gridTemplateColumns: "1.2fr 1fr 1fr" }}>
        <Field label="Prefix" hint='e.g. "RH-" or "A-"'>
          <input name="prefix" value={form.prefix} onChange={set("prefix")} maxLength={15} autoComplete="off" spellCheck={false} />
        </Field>
        <Field label="From" required>
          <input ref={fromInput} name="fromNumber" inputMode="numeric" autoComplete="off" value={form.fromNumber} onChange={set("fromNumber")} required />
        </Field>
        <Field label="To" required>
          <input name="toNumber" inputMode="numeric" autoComplete="off" value={form.toNumber} onChange={set("toNumber")} required />
        </Field>
      </div>

      <div className="form-grid">
        <Field label="Area of each unit (sq ft)" required hint="Shares the common costs by size">
          <input name="areaSqFt" inputMode="decimal" autoComplete="off" value={form.areaSqFt} onChange={set("areaSqFt")} required />
        </Field>
        {form.unitType !== "Row House" && (
          <Field label="Wing and floor">
            <div style={{ display: "flex", gap: 8 }}>
              <input name="wing" aria-label="Wing" placeholder="Wing…" autoComplete="off" value={form.wing} onChange={set("wing")} maxLength={20} />
              <input name="floorNumber" aria-label="Floor" placeholder="Floor…" inputMode="numeric" autoComplete="off" value={form.floorNumber} onChange={set("floorNumber")} />
            </div>
          </Field>
        )}
      </div>

      {/* What will be added, worked out while typing */}
      <div className="live-result" aria-live="polite">
        {valid ? (
          <>
            <span>Adds <b>{numbers[0]}</b> to <b>{numbers[numbers.length - 1]}</b></span>
            <span className="muted">{plural(numbers.length, form.unitType.toLowerCase())}{Number(form.areaSqFt) > 0 && `, ${sqft(numbers.length * form.areaSqFt)} in all`}</span>
          </>
        ) : (
          <span className="muted">Enter the first and last number (up to 500 units at a time).</span>
        )}
      </div>
      {taken.length > 0 && (
        <div className="error-text" role="alert"><CircleAlert size={17} aria-hidden="true" />{taken.slice(0, 3).join(", ")}{taken.length > 3 ? ` and ${taken.length - 3} more` : ""} already exist. Change the numbers.</div>
      )}
      {error && <div className="error-text" role="alert"><CircleAlert size={17} aria-hidden="true" />{error}</div>}

      <div className="form-actions">
        <button className="btn" disabled={busy}>{busy ? "Adding…" : valid ? `Add ${plural(numbers.length, "unit")}` : "Add units"}</button>
      </div>
    </form>
  );
}
