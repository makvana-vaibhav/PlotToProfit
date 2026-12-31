import { useState } from "react";
import { Trash2 } from "lucide-react";
import { del, post, put } from "../lib/api.js";
import { money, today } from "../lib/format.js";
import { useToast } from "./Toast.jsx";
import CostFor from "./CostFor.jsx";
import Field from "./Field.jsx";
import FormError from "./FormError.jsx";

// The kinds of expense (DOCS/03_Database_Dictionary.md). "Land Charges" counts as land in the cost split.
export const EXPENSE_CATEGORIES = ["Land Charges", "Finishing Work", "Labour Contract", "Transport", "Electricity & Water", "Approvals", "Other"];

// Add or edit an expense (builder and accountant, in a popup).
// Same props as PurchaseForm: projects, projectId, expense, onSaved, onDeleted, onCancel.
// category and description fill in the start of a new one ("Record the fee" of an approval).
export default function ExpenseForm({ projects, projectId, category, description, expense, onSaved, onDeleted, onCancel }) {
  const toast = useToast();
  const [form, setForm] = useState({
    projectId: expense?.projectId || projectId || projects[0]?.projectId || "",
    buildingId: expense?.unitId ? "" : expense?.buildingId || "",
    unitId: expense?.unitId || "",
    expenseDate: expense?.expenseDate || today(),
    category: expense?.category || category || "Other",
    description: expense?.description || description || "",
    amount: expense?.amount ?? "",
    paidTo: expense?.paidTo || ""
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (name) => (e) => { setForm({ ...form, [name]: e.target.value }); setError(""); };

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const result = expense ? await put("/expenses/" + expense.expenseId, form) : await post("/expenses", form);
      toast(expense ? "Expense saved." : `Expense of ${money(form.amount)} saved.`);
      onSaved(expense ? expense.expenseId : result.id);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm(`Delete this expense of ${money(expense.amount)}? This can't be undone.`)) return;
    try {
      await del("/expenses/" + expense.expenseId);
      toast("Expense deleted.");
      onDeleted();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <form className="m-form" onSubmit={handleSubmit}>
      <div className="form-grid">
        <Field label="Project" required>
          <select name="projectId" value={form.projectId} onChange={(e) => setForm({ ...form, projectId: e.target.value, buildingId: "", unitId: "" })} required>
            {projects.map((p) => <option key={p.projectId} value={p.projectId}>{p.projectName}</option>)}
          </select>
        </Field>
        <Field label="Kind" required>
          <select name="category" value={form.category} onChange={set("category")} required>
            {EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="What for" required>
          <input name="description" value={form.description} onChange={set("description")} maxLength={255} required autoComplete="off" placeholder="e.g. POP work, tractor of sand…" />
        </Field>
        <Field label="Paid to">
          <input name="paidTo" value={form.paidTo} onChange={set("paidTo")} maxLength={150} autoComplete="off" />
        </Field>
        <Field label="Amount (₹)" required>
          <input name="amount" inputMode="decimal" value={form.amount} onChange={set("amount")} required autoComplete="off" />
        </Field>
        <Field label="Date" required>
          <input type="date" name="expenseDate" value={form.expenseDate} onChange={set("expenseDate")} max={today()} required />
        </Field>
      </div>

      <CostFor key={form.projectId} projectId={form.projectId} buildingId={form.buildingId} unitId={form.unitId}
        onChange={(picked) => { setForm({ ...form, ...picked }); setError(""); }} />

      <FormError>{error}</FormError>
      <div className="form-actions">
        {expense && onDeleted && <button type="button" className="btn btn-danger" onClick={handleDelete}><Trash2 size={16} aria-hidden="true" />Delete</button>}
        <span style={{ flex: 1 }} />
        <button type="button" className="btn btn-light" onClick={onCancel}>Cancel</button>
        <button className="btn" disabled={busy}>{busy ? "Saving…" : "Save expense"}</button>
      </div>
    </form>
  );
}
