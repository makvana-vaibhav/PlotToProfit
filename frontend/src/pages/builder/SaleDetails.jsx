import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { CalendarDays, CircleAlert, HandCoins, House, MapPin, Pencil, Phone, Plus, Printer, Stamp, Trash2 } from "lucide-react";
import { del, get, post, put } from "../../lib/api.js";
import { profitName, SO_FAR_NOTE, stillBuilding } from "../../lib/costs.js";
import { floorName, money, num, percent, plural, showDate, tidy, today, unitKind } from "../../lib/format.js";
import { inArea, isBuilder } from "../../lib/session.js";
import { useLoad } from "../../lib/useLoad.js";
import { useToast } from "../../components/Toast.jsx";
import Badge from "../../components/Badge.jsx";
import Choice from "../../components/Choice.jsx";
import Elevation from "../../components/Elevation.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import Field from "../../components/Field.jsx";
import Modal from "../../components/Modal.jsx";
import StatTile from "../../components/StatTile.jsx";
import Status from "../../components/Status.jsx";
import SaleForm from "./SaleForm.jsx";

const MODES = ["Cash", "UPI", "Bank", "Cheque", "Loan"];

// Sale details: the buyer, the price, every payment received and the balance.
// Add payment as money comes in; Mark as sold when the sale deed is registered.
// An accountant adds payments, but does not change the sale, delete a payment or see the profit.
export default function SaleDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [paying, setPaying] = useState(false);
  const [editing, setEditing] = useState(false);
  const [justAdded, setJustAdded] = useState(null);
  const [leaving, setLeaving] = useState(null); // the payment that was just deleted, fading out

  const { data, loading, error, reload } = useLoad(async () => {
    const sale = await get("/sales/" + id);
    const [payments, unit, project, buildings, neighbours] = await Promise.all([
      get(`/sales/${id}/payments`),
      get("/units/" + sale.unitId),
      get("/projects/" + sale.projectId),
      get("/buildings", { projectId: sale.projectId }),
      get("/units", { projectId: sale.projectId })
    ]);
    return { sale, payments, unit, project, building: buildings.find((b) => b.buildingId === unit.buildingId), neighbours };
  }, [id]);

  if (!data) return <Status loading={loading} error={error} />;
  const { sale, payments, unit, project, building, neighbours } = data;
  const builder = isBuilder();

  async function markSold() {
    if (!window.confirm(`Mark ${sale.unitNumber} as sold? Do this when the sale deed is registered.`)) return;
    try {
      await put(`/units/${sale.unitId}/status`, { status: "Sold" });
      toast(`${sale.unitNumber} marked as sold.`);
      reload();
    } catch (err) {
      toast(err.message, true);
    }
  }

  async function deletePayment(p) {
    if (!window.confirm(`Delete the payment of ${money(p.amount)} on ${showDate(p.paymentDate)}?`)) return;
    try {
      await del("/sale-payments/" + p.salePaymentId);
      toast("Payment deleted.");
      setLeaving(p.salePaymentId);
      setTimeout(reload, 180);
    } catch (err) {
      toast(err.message, true);
    }
  }

  return (
    <>
      {/* On paper the statement starts with what it is */}
      <p className="print-only muted">PlotToProfit, sale statement, printed {showDate(today())}</p>
      <div className="page-head">
        <div>
          <h1>{sale.unitNumber}, {sale.buyerName}<Badge text={sale.unitStatus} /></h1>
          <div className="meta">
            <span><House size={16} aria-hidden="true" /><span><Link to={inArea("/units/" + sale.unitId)}>{sale.unitNumber}</Link>, {sale.projectName}</span></span>
            <span><Phone size={16} aria-hidden="true" /><a href={"tel:" + sale.buyerPhone}>{sale.buyerPhone}</a></span>
            {sale.buyerAddress && <span><MapPin size={16} aria-hidden="true" />{sale.buyerAddress}</span>}
            <span><CalendarDays size={16} aria-hidden="true" />Booked {showDate(sale.saleDate)}</span>
          </div>
        </div>
        <span className="spacer" />
        {/* The buttons wrap together, never one left alone on a row */}
        <div className="head-actions no-print">
          <button className="btn btn-light" onClick={() => window.print()}><Printer size={16} aria-hidden="true" />Print</button>
          {builder && <button className="btn btn-light" onClick={() => setEditing(true)}><Pencil size={16} aria-hidden="true" />Edit</button>}
          {builder && sale.unitStatus === "Booked" && <button className="btn btn-light" onClick={markSold}><Stamp size={16} aria-hidden="true" />Mark as sold</button>}
          <button className="btn" onClick={() => setPaying(true)} disabled={sale.balance <= 0}><Plus size={16} aria-hidden="true" />Add payment</button>
        </div>
      </div>

      <div className="kpis">
        {builder && <StatTile label={profitName([project], "Profit on this unit")} value={unit.profit} tone={unit.profit < 0 ? "red" : "green"} lead
          note={stillBuilding(project) ? SO_FAR_NOTE : `price − cost (${money(tidy(unit.totalCost))})`} />}
        <StatTile label="Sale price" value={sale.salePrice} note={`${unit.unitType}, ${num(sale.areaSqFt)} sq ft`} />
        <StatTile label="Received" value={sale.received} tone="green" note={plural(payments.length, "payment")} />
        <StatTile label="Balance" value={sale.balance} tone={sale.balance > 0 ? "red" : undefined}
          note={sale.balance > 0 ? "the buyer still owes" : "paid in full"} />
      </div>

      <div className="two-col">
      <section className="card">
      <h3>Payments received <span className="muted small">{percent(sale.received, sale.salePrice)} of the price</span></h3>
      <div className="bar split-bar" aria-hidden="true">
        {sale.received > 0 && <span className="received" style={{ flexGrow: sale.received }} />}
        {sale.balance > 0 && <span className="to-come" style={{ flexGrow: sale.balance }} />}
      </div>
      {payments.length === 0 ? (
        <EmptyState icon={HandCoins} title="No payment yet" text="Add the booking amount when it comes in." />
      ) : (
      <div className="table-wrap">
        <table className="stack">
          <thead><tr><th>Date</th><th>Mode</th><th>Notes</th><th className="right">Amount (₹)</th><th className="right">Balance after (₹)</th><th className="no-print"><span className="visually-hidden">Delete</span></th></tr></thead>
          <tbody>
            {balanceAfterEach(sale.salePrice, payments).map((p) => (
              <tr key={p.salePaymentId} className={p.salePaymentId === justAdded ? "just-added" : p.salePaymentId === leaving ? "leaving" : ""}>
                <td className="nowrap">{showDate(p.paymentDate)}</td>
                <td className="t-main">{p.paymentMode}</td>
                <td className={p.notes ? "" : "t-hide"}>{p.notes || <span className="muted">—</span>}</td>
                <td className="right green-text t-amount">{num(p.amount)}</td>
                <td className={"right t-hide " + (p.balanceAfter > 0 ? "" : "green-text")}>{num(p.balanceAfter)}</td>
                <td className="right no-print t-side">
                  {builder && <button className="icon-btn" onClick={() => deletePayment(p)} aria-label={`Delete the payment of ${money(p.amount)}`}><Trash2 size={16} aria-hidden="true" /></button>}
                </td>
              </tr>
            ))}
            <tr className="total">
              <td colSpan="3">Total received</td>
              <td className="right t-amount">{num(sale.received)}</td>
              <td className="right t-hide">{num(sale.balance)}</td>
              <td className="no-print t-hide" />
            </tr>
          </tbody>
        </table>
      </div>
      )}
      </section>

      <section className="card no-print">
        <h3>Where {sale.unitNumber} is</h3>
        <div className="key-plan">
          <div className="drawing"><Elevation buildings={[building]} units={neighbours} here={sale.unitId} /></div>
          <p className="muted small">{unitKind(unit)} in {unit.buildingName}{unit.floorNumber != null && `, ${floorName(unit.floorNumber).toLowerCase()}`}. The other units are drawn lighter.</p>
        </div>
      </section>
      </div>

      {paying && (
        <Modal title="Add payment" onClose={() => setPaying(false)}>
          <PaymentForm sale={sale} onCancel={() => setPaying(false)}
            onSaved={(paymentId) => { setPaying(false); setJustAdded(paymentId); reload(); }} />
        </Modal>
      )}
      {editing && (
        <Modal title="Edit sale" wide onClose={() => setEditing(false)}>
          <SaleForm sale={sale} projects={[project]} onCancel={() => setEditing(false)}
            onSaved={() => { setEditing(false); reload(); }} onDeleted={() => navigate(inArea("/sales"))} />
        </Modal>
      )}
    </>
  );
}

// Oldest first, each payment with the balance left after it.
function balanceAfterEach(price, payments) {
  let left = price;
  return [...payments]
    .sort((a, b) => a.paymentDate.localeCompare(b.paymentDate) || a.salePaymentId - b.salePaymentId)
    .map((p) => ({ ...p, balanceAfter: (left -= p.amount) }));
}

// Money received from the buyer. The balance after it is shown while the amount is typed.
function PaymentForm({ sale, onSaved, onCancel }) {
  const toast = useToast();
  const [form, setForm] = useState({ paymentDate: today(), amount: "", paymentMode: "Bank", notes: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (name) => (e) => { setForm({ ...form, [name]: e.target.value }); setError(""); };
  const amount = Number(form.amount);
  const after = sale.balance - (amount > 0 ? amount : 0);

  async function handleSubmit(e) {
    e.preventDefault();
    if (after < 0) return; // more than the buyer owes: the message under the form says what to enter
    setBusy(true);
    try {
      const result = await post(`/sales/${sale.saleId}/payments`, form);
      toast(`Payment of ${money(amount)} added.`);
      onSaved(result.id);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form className="m-form" onSubmit={handleSubmit}>
      <div className="form-grid">
        <Field label="Amount (₹)" required hint={`Balance ${money(sale.balance)}`}>
          <input name="amount" inputMode="decimal" value={form.amount} onChange={set("amount")} required autoComplete="off" />
        </Field>
        <Field label="Date" required>
          <input type="date" name="paymentDate" value={form.paymentDate} onChange={set("paymentDate")} max={today()} required />
        </Field>
      </div>
      <Field label="Mode" group>
        <Choice>
          {MODES.map((m) => <button key={m} type="button" aria-pressed={form.paymentMode === m} onClick={() => setForm({ ...form, paymentMode: m })}>{m}</button>)}
        </Choice>
      </Field>
      <Field label="Notes" hint="Cheque or UPI reference, bank name">
        <input name="notes" value={form.notes} onChange={set("notes")} maxLength={255} autoComplete="off" />
      </Field>
      <div className="live-result" aria-live="polite">
        <span className="muted">Balance after this payment</span>
        <b className={after < 0 ? "red-text" : after === 0 ? "green-text" : ""}>{after === 0 ? "Paid in full" : money(after)}</b>
      </div>
      {after < 0 && <div className="error-text" role="alert"><CircleAlert size={17} aria-hidden="true" />This is more than the buyer owes. Enter at most {money(sale.balance)}.</div>}
      {error && <div className="error-text" role="alert"><CircleAlert size={17} aria-hidden="true" />{error}</div>}
      <div className="form-actions">
        <span style={{ flex: 1 }} />
        <button type="button" className="btn btn-light" onClick={onCancel}>Cancel</button>
        <button className="btn" disabled={busy}>{busy ? "Saving…" : "Add payment"}</button>
      </div>
    </form>
  );
}
