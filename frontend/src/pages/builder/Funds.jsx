import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { del, get, post, put } from "../../lib/api.js";
import { useAddParam, useFilters } from "../../lib/filters.js";
import { inWords, money, num, plural, showDate, today } from "../../lib/format.js";
import { clickableRow } from "../../lib/rows.js";
import { isBuilder } from "../../lib/session.js";
import { useLoad } from "../../lib/useLoad.js";
import { useToast } from "../../components/Toast.jsx";
import Badge from "../../components/Badge.jsx";
import CashStatement from "../../components/CashStatement.jsx";
import Choice from "../../components/Choice.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import MoreRows from "../../components/MoreRows.jsx";
import Field from "../../components/Field.jsx";
import FormError from "../../components/FormError.jsx";
import Modal from "../../components/Modal.jsx";
import StatTile from "../../components/StatTile.jsx";
import Status from "../../components/Status.jsx";

// The five kinds of entry. adds = the money comes in; the others take it out.
const TYPES = [
  { type: "Own Money In", label: "I put money in", party: "Who put it in", adds: true },
  { type: "Own Money Out", label: "I took money out", party: "Who took it" },
  { type: "Loan Received", label: "Loan received", party: "Bank or lender", adds: true },
  { type: "Loan Repaid", label: "Loan repaid", party: "Bank or lender" },
  { type: "Loan Interest", label: "Interest paid", party: "Bank or lender" }
];
const typeOf = (entryType) => TYPES.find((t) => t.type === entryType);

// Funds: the cash in hand and how it is worked out, the loans, and the builder's own money.
// These entries are cash only: they are never part of what a unit cost.
export default function Funds() {
  const [filters, setFilter] = useFilters({ entryType: "", from: "", to: "" });
  const [adding, setAdding] = useAddParam();
  const [editing, setEditing] = useState(null);
  const [justAdded, setJustAdded] = useState(null);
  const { data, loading, error, reload } = useLoad(async () => {
    const [cash, funds] = await Promise.all([get("/reports/cash"), get("/funds", filters)]);
    return { cash, funds };
  }, [filters.entryType, filters.from, filters.to]);

  if (!data) return <Status loading={loading} error={error} />;
  const { cash, funds } = data;
  const filtered = filters.entryType || filters.from || filters.to;
  const net = funds.reduce((t, f) => t + (typeOf(f.entryType)?.adds ? f.amount : -f.amount), 0);
  const saved = (id) => { setAdding(false); setEditing(null); setJustAdded(id); reload(); };
  const addButton = <button className="btn" onClick={() => setAdding(true)}><Plus size={16} aria-hidden="true" />Add entry</button>;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Funds</h1>
          <span className="sub">Your own money, loans and the cash in hand</span>
        </div>
        <span className="spacer" />
        {addButton}
      </div>

      <div className="kpis">
        <StatTile label="Cash in hand" value={cash.cashInHand} tone={cash.cashInHand < 0 ? "red" : undefined} lead
          note={cash.cashInHand < 0 ? "more went out than came in: is an entry missing?" : inWords(cash.cashInHand) || "worked out below"} />
        <StatTile label="Loans still to repay" value={cash.loanBalance} tone={cash.loanBalance > 0 ? "red" : undefined} note={`${money(cash.loanInterest)} interest paid so far`} />
        <StatTile label="Your own money in it" value={cash.ownMoneyIn - cash.ownMoneyOut} note="put in − taken out" />
      </div>

      <div className="two-col side-left">
        <div className="card">
          <h3>How the cash is worked out</h3>
          <CashStatement cash={cash} />
        </div>

        <div className="card">
          <h3>Own money and loans</h3>
          <div className="toolbar">
            <label>Kind
              <select name="entryType" value={filters.entryType} onChange={(e) => setFilter("entryType", e.target.value)}>
                <option value="">All</option>
                {TYPES.map((t) => <option key={t.type} value={t.type}>{t.label}</option>)}
              </select>
            </label>
            <label>From<input type="date" name="from" value={filters.from} max={today()} onChange={(e) => setFilter("from", e.target.value)} /></label>
            <label>To<input type="date" name="to" value={filters.to} max={today()} onChange={(e) => setFilter("to", e.target.value)} /></label>
          </div>
          {funds.length === 0 && !filtered ? (
            <EmptyState title="No entries yet" text="Add the money you put in and any loan. Then the cash in hand is right." action={addButton} />
          ) : (
            <div className="table-wrap">
              <table className="stack">
                <thead><tr><th>Date</th><th>Kind</th><th>From or to</th><th className="right">Amount (₹)</th></tr></thead>
                <tbody>
                  {funds.length === 0 && <tr><td colSpan="4" className="empty">No entry matches these filters.</td></tr>}
                  <MoreRows rows={funds} columns={4}>{(f) => {
                    const kind = typeOf(f.entryType);
                    return (
                      <tr key={f.fundId} {...clickableRow(() => setEditing(f))} tabIndex={-1} className={"clickable" + (f.fundId === justAdded ? " just-added" : "")}>
                        <td className="nowrap t-main"><button type="button" className="row-link" onClick={(ev) => { ev.stopPropagation(); setEditing(f); }}><span className="visually-hidden">Edit </span>{showDate(f.entryDate)}</button></td>
                        <td><Badge text={kind.label} colour={kind.adds ? "sold" : "ink"} /></td>
                        <td>{f.partyName || f.notes || <span className="muted">—</span>}{f.partyName && f.notes && <div className="muted small">{f.notes}</div>}</td>
                        <td className={"right t-amount no-sign " + (kind.adds ? "green-text" : "")}>{kind.adds ? "" : "−"}{num(f.amount)}</td>
                      </tr>
                    );
                  }}</MoreRows>
                  {funds.length > 0 && <tr className="total"><td colSpan="3">In − out, {plural(funds.length, "entry", "entries")}</td><td className="right t-amount">{num(net)}</td></tr>}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {(adding || editing) && (
        <Modal title={editing ? "Edit entry" : "Add entry"} onClose={() => { setAdding(false); setEditing(null); }}>
          <FundForm fund={editing} onCancel={() => { setAdding(false); setEditing(null); }} onSaved={saved} />
        </Modal>
      )}
    </>
  );
}

function FundForm({ fund, onSaved, onCancel }) {
  const toast = useToast();
  const [form, setForm] = useState({
    entryType: fund?.entryType || "Own Money In", entryDate: fund?.entryDate || today(),
    amount: fund?.amount ?? "", partyName: fund?.partyName || "", notes: fund?.notes || ""
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (name) => (e) => { setForm({ ...form, [name]: e.target.value }); setError(""); };
  const kind = typeOf(form.entryType);

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const result = fund ? await put("/funds/" + fund.fundId, form) : await post("/funds", form);
      toast(`${kind.label}: ${money(form.amount)} saved.`);
      onSaved(fund ? fund.fundId : result.id);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm(`Delete this entry of ${money(fund.amount)}? This can't be undone.`)) return;
    try {
      await del("/funds/" + fund.fundId);
      toast("Entry deleted.");
      onSaved(null);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <form className="m-form" onSubmit={handleSubmit}>
      <Field label="What happened?" group>
        <Choice wrap>
          {TYPES.map((t) => <button key={t.type} type="button" aria-pressed={form.entryType === t.type} onClick={() => setForm({ ...form, entryType: t.type })}>{t.label}</button>)}
        </Choice>
      </Field>
      <div className="form-grid">
        <Field label="Amount (₹)" required hint={Number(form.amount) > 0 ? inWords(form.amount) || undefined : undefined}>
          <input name="amount" inputMode="decimal" value={form.amount} onChange={set("amount")} required autoComplete="off" />
        </Field>
        <Field label="Date" required>
          <input type="date" name="entryDate" value={form.entryDate} max={today()} onChange={set("entryDate")} required />
        </Field>
        <Field label={kind.party}>
          <input name="partyName" value={form.partyName} onChange={set("partyName")} maxLength={150} autoComplete="off" />
        </Field>
        <Field label="Notes">
          <input name="notes" value={form.notes} onChange={set("notes")} maxLength={255} autoComplete="off" />
        </Field>
      </div>
      <FormError>{error}</FormError>
      <div className="form-actions">
        {fund && isBuilder() && <button type="button" className="btn btn-danger" onClick={handleDelete}><Trash2 size={16} aria-hidden="true" />Delete</button>}
        <span style={{ flex: 1 }} />
        <button type="button" className="btn btn-light" onClick={onCancel}>Cancel</button>
        <button className="btn" disabled={busy}>{busy ? "Saving…" : "Save entry"}</button>
      </div>
    </form>
  );
}
