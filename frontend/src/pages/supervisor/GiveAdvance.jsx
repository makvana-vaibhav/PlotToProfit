import { useState } from "react";
import { CircleAlert } from "lucide-react";
import { get, post } from "../../lib/api.js";
import { useFilters } from "../../lib/filters.js";
import { money, today } from "../../lib/format.js";
import { useLoad } from "../../lib/useLoad.js";
import { useToast } from "../../components/Toast.jsx";
import Field from "../../components/Field.jsx";
import Status from "../../components/Status.jsx";

// S23 Give advance: cash given to a worker before payday. Pick the worker (their balance shows),
// enter the amount, and the balance after it shows while typing.
// Beside the form: every worker with what they are owed; tapping one picks them.
export default function GiveAdvance() {
  const toast = useToast();
  const [filters, setFilter] = useFilters({ workerId: "" });
  const [form, setForm] = useState({ amount: "", paymentDate: today(), notes: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { data: workers, loading, error: loadError, reload } = useLoad(() => get("/workers", { isActive: true }), []);

  if (!workers) return <Status loading={loading} error={loadError} />;
  const worker = workers.find((w) => String(w.workerId) === filters.workerId);
  const amount = Number(form.amount) > 0 ? Number(form.amount) : 0;
  const set = (name) => (e) => { setForm({ ...form, [name]: e.target.value }); setError(""); };
  const pick = (id) => { setFilter("workerId", String(id)); setError(""); };

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await post("/worker-payments", { ...form, workerId: worker.workerId, paymentType: "Advance" });
      toast(`Advance of ${money(amount)} given to ${worker.fullName}.`);
      setForm({ amount: "", paymentDate: form.paymentDate, notes: "" });
      reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="page-head"><h1>Give advance</h1></div>
      <div className="two-col">
        <form className="card m-form" onSubmit={handleSubmit}>
          <Field label="Worker" required>
            <select name="workerId" value={filters.workerId} onChange={(e) => pick(e.target.value)} required>
              <option value="">Pick a worker…</option>
              {workers.map((w) => <option key={w.workerId} value={w.workerId}>{w.fullName}, {w.skill}</option>)}
            </select>
          </Field>
          {worker && (
            <div className="live-result">
              <span className="muted">{worker.balance >= 0 ? "Owed to them now" : "Paid ahead now"}</span>
              <b>{money(Math.abs(worker.balance))}</b>
            </div>
          )}
          <div className="form-grid">
            <Field label="Amount (₹)" required>
              <input name="amount" inputMode="decimal" value={form.amount} onChange={set("amount")} required autoComplete="off" />
            </Field>
            <Field label="Date" required>
              <input type="date" name="paymentDate" value={form.paymentDate} onChange={set("paymentDate")} max={today()} required />
            </Field>
          </div>
          <Field label="Notes">
            <input name="notes" value={form.notes} onChange={set("notes")} maxLength={255} autoComplete="off" placeholder="e.g. for medicine…" />
          </Field>
          {worker && amount > 0 && (
            <div className="live-result" aria-live="polite">
              <span className="muted">After this advance</span>
              <b>{worker.balance - amount >= 0 ? `${money(worker.balance - amount)} still owed` : `${money(amount - worker.balance)} paid ahead`}</b>
            </div>
          )}
          {error && <div className="error-text" role="alert"><CircleAlert size={17} aria-hidden="true" />{error}</div>}
          <div className="form-actions">
            <button className="btn" disabled={busy}>{busy ? "Saving…" : amount > 0 ? `Give ${money(amount)}` : "Give advance"}</button>
          </div>
        </form>

        <div className="card">
          <h3>Workers</h3>
          {workers.map((w) => (
            <button key={w.workerId} type="button" className={"list-item" + (worker?.workerId === w.workerId ? " current" : "")}
              onClick={() => pick(w.workerId)} aria-pressed={worker?.workerId === w.workerId}>
              <div><b>{w.fullName}</b><div className="muted small">{w.skill}</div></div>
              <span className="num">{w.balance >= 0 ? money(w.balance) : `${money(-w.balance)} ahead`}</span>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
