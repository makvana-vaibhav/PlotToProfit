import { useState } from "react";
import { CircleAlert, Trash2 } from "lucide-react";
import { del, get, post, put } from "../lib/api.js";
import { money, today } from "../lib/format.js";
import { useLoad } from "../lib/useLoad.js";
import { useToast } from "./Toast.jsx";
import Field from "./Field.jsx";

// The kinds of expense (DOCS/03_Database_Dictionary.md). "Land Charges" counts as land in the cost split.
export const EXPENSE_CATEGORIES = ["Land Charges", "Finishing Work", "Labour Contract", "Transport", "Electricity & Water", "Approvals", "Other"];

// Add or edit an expense. Used by the builder (S10, in a popup) and the supervisor (S22).
// Same props as PurchaseForm: projects (builder only), projectId, expense, onSaved, onDeleted, onCancel.
// After adding, the form clears but keeps the project, date and category.
export default function ExpenseForm({ projects, projectId: fixedProjectId, expense, onSaved, onDeleted, onCancel }) {
  const toast = useToast();
  const start = {
    projectId: expense?.projectId || fixedProjectId || projects?.[0]?.projectId || "",
    unitId: expense?.unitId || "",
    expenseDate: expense?.expenseDate || today(),
    category: expense?.category || "Other",
    description: expense?.description || "",
    amount: expense?.amount ?? "",
    paidTo: expense?.paidTo || ""
  };
  const [form, setForm] = useState(start);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (name) => (e) => { setForm({ ...form, [name]: e.target.value }); setError(""); };

  const { data: units } = useLoad(() => (form.projectId ? get("/units", { projectId: form.projectId }) : Promise.resolve([])), [form.projectId]);

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const result = expense ? await put("/expenses/" + expense.expenseId, form) : await post("/expenses", form);
      toast(expense ? "Expense saved." : `Expense of ${money(form.amount)} saved.`);
      if (!expense) setForm({ ...start, projectId: form.projectId, expenseDate: form.expenseDate, category: form.category });
      onSaved(expense ? expense.expenseId : result.id);
    } catch (err) {
      setError(err.message);
    } finally {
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
        {projects && (
          <Field label="Project" required>
            <select name="projectId" value={form.projectId} onChange={(e) => setForm({ ...form, projectId: e.target.value, unitId: "" })} required>
              {projects.map((p) => <option key={p.projectId} value={p.projectId}>{p.projectName}</option>)}
            </select>
          </Field>
        )}
        <Field label="For" hint="A unit only when the work was for that unit alone">
          <select name="unitId" value={form.unitId} onChange={set("unitId")}>
            <option value="">Whole project</option>
            {units?.map((u) => <option key={u.unitId} value={u.unitId}>{u.unitNumber}</option>)}
          </select>
        </Field>
        <Field label="Kind" required>
          <select name="category" value={form.category} onChange={set("category")} required>
            {EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="Date" required>
          <input type="date" name="expenseDate" value={form.expenseDate} onChange={set("expenseDate")} max={today()} required />
        </Field>
        <Field label="What for" required>
          <input name="description" value={form.description} onChange={set("description")} maxLength={255} required autoComplete="off" placeholder="e.g. POP work, tractor of sand…" />
        </Field>
        <Field label="Amount (₹)" required>
          <input name="amount" inputMode="decimal" value={form.amount} onChange={set("amount")} required autoComplete="off" />
        </Field>
        <Field label="Paid to">
          <input name="paidTo" value={form.paidTo} onChange={set("paidTo")} maxLength={150} autoComplete="off" />
        </Field>
      </div>

      {error && <div className="error-text" role="alert"><CircleAlert size={17} aria-hidden="true" />{error}</div>}
      <div className="form-actions">
        {expense && onDeleted && <button type="button" className="btn btn-danger" onClick={handleDelete}><Trash2 size={16} aria-hidden="true" />Delete</button>}
        <span style={{ flex: 1 }} />
        {onCancel && <button type="button" className="btn btn-light" onClick={onCancel}>Cancel</button>}
        <button className="btn" disabled={busy}>{busy ? "Saving…" : "Save expense"}</button>
      </div>
    </form>
  );
}
