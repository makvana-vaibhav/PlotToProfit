import { useState } from "react";
import { CircleAlert } from "lucide-react";
import { post } from "../lib/api.js";
import { money, today } from "../lib/format.js";
import { useToast } from "./Toast.jsx";
import Choice from "./Choice.jsx";
import Field from "./Field.jsx";

// Pay a worker: a Wage (settles what they earned) or an Advance (cash before it is earned).
// Used by the builder and the accountant, from Wages and Worker details.
//   worker - a row with workerId, fullName and balance (what they are owed; below 0 = paid ahead)
//   type   - "Wage" or "Advance" to start with
// A wage starts at the balance, so paying a week is one tap. The new balance shows while typing.
// Payments are not a cost of the project: they only settle the balance (labour is counted once,
// from attendance).
export default function PayForm({ worker, type = "Wage", onSaved, onCancel }) {
  const toast = useToast();
  const owed = Math.max(worker.balance, 0);
  const [form, setForm] = useState({
    paymentType: type,
    amount: type === "Wage" && owed > 0 ? String(owed) : "",
    paymentDate: today(),
    notes: ""
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (name) => (e) => { setForm({ ...form, [name]: e.target.value }); setError(""); };
  const amount = Number(form.amount) > 0 ? Number(form.amount) : 0;
  const after = worker.balance - amount;

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await post("/worker-payments", { ...form, workerId: worker.workerId });
      toast(`${form.paymentType === "Wage" ? "Wage" : "Advance"} of ${money(amount)} paid to ${worker.fullName}.`);
      onSaved();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form className="m-form" onSubmit={handleSubmit}>
      <div className="live-result">
        <span>{worker.fullName}{worker.skill && <span className="muted">, {worker.skill}</span>}</span>
        <span>{worker.balance >= 0 ? "Owed " : "Paid ahead "}<b className={worker.balance > 0 ? "red-text" : ""}>{money(Math.abs(worker.balance))}</b></span>
      </div>
      <Field label="Kind" group>
        <Choice>
          <button type="button" aria-pressed={form.paymentType === "Wage"} onClick={() => setForm({ ...form, paymentType: "Wage", amount: form.amount || (owed ? String(owed) : "") })}>Wage</button>
          <button type="button" aria-pressed={form.paymentType === "Advance"} onClick={() => setForm({ ...form, paymentType: "Advance" })}>Advance</button>
        </Choice>
      </Field>
      <div className="form-grid">
        <Field label="Amount (₹)" required>
          <input name="amount" inputMode="decimal" value={form.amount} onChange={set("amount")} required autoComplete="off" />
        </Field>
        <Field label="Date" required>
          <input type="date" name="paymentDate" value={form.paymentDate} onChange={set("paymentDate")} max={today()} required />
        </Field>
      </div>
      <Field label="Notes">
        <input name="notes" value={form.notes} onChange={set("notes")} maxLength={255} autoComplete="off" placeholder="e.g. week of 7 December…" />
      </Field>
      <div className="live-result" aria-live="polite">
        <span className="muted">Balance after this</span>
        <b className={after > 0 ? "red-text" : ""}>{after === 0 ? "Settled" : after > 0 ? `${money(after)} still owed` : `${money(-after)} paid ahead`}</b>
      </div>
      {error && <div className="error-text" role="alert"><CircleAlert size={17} aria-hidden="true" />{error}</div>}
      <div className="form-actions">
        <span style={{ flex: 1 }} />
        <button type="button" className="btn btn-light" onClick={onCancel}>Cancel</button>
        <button className="btn" disabled={busy}>{busy ? "Saving…" : amount > 0 ? `Pay ${money(amount)}` : "Pay"}</button>
      </div>
    </form>
  );
}
