import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { CalendarDays, HardHat, IndianRupee, Pencil, Phone, Trash2, Wallet } from "lucide-react";
import { del, get } from "../../lib/api.js";
import { useFilters } from "../../lib/filters.js";
import { money, num, plural, showDate } from "../../lib/format.js";
import { inArea, isBuilder } from "../../lib/session.js";
import { useLoad } from "../../lib/useLoad.js";
import { useToast } from "../../components/Toast.jsx";
import Badge from "../../components/Badge.jsx";
import Modal from "../../components/Modal.jsx";
import MoreRows from "../../components/MoreRows.jsx";
import PayForm from "../../components/PayForm.jsx";
import StatTile from "../../components/StatTile.jsx";
import Status from "../../components/Status.jsx";
import Tabs from "../../components/Tabs.jsx";
import WorkerForm from "./WorkerForm.jsx";

const TABS = ["Attendance", "Payments"];

// Worker details: every day worked and every payment, and earned − paid = balance.
export default function WorkerDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  // The open tab is in the address (?tab=), so Back and links keep it
  const [{ tab }, setFilter] = useFilters({ tab: "Attendance" });
  const setTab = (value) => setFilter("tab", value);
  const [editing, setEditing] = useState(false);
  const [paying, setPaying] = useState(false);
  const [leaving, setLeaving] = useState(null); // the payment that was just deleted, fading out

  const { data, loading, error, reload } = useLoad(async () => {
    const [worker, attendance, payments] = await Promise.all([
      get("/workers/" + id),
      get("/attendance", { workerId: id }),
      get("/worker-payments", { workerId: id })
    ]);
    return { worker, attendance, payments };
  }, [id]);

  if (!data) return <Status loading={loading} error={error} />;
  const { worker, attendance, payments } = data;
  const builder = isBuilder();
  const days = attendance.filter((a) => a.status === "Present").length + attendance.filter((a) => a.status === "Half Day").length / 2;

  async function deletePayment(p) {
    if (!window.confirm(`Delete the ${p.paymentType.toLowerCase()} of ${money(p.amount)} on ${showDate(p.paymentDate)}?`)) return;
    try {
      await del("/worker-payments/" + p.paymentId);
      toast("Payment deleted.");
      setLeaving(p.paymentId);
      setTimeout(reload, 180);
    } catch (err) {
      toast(err.message, true);
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{worker.fullName}<Badge text={worker.isActive ? "Active" : "Inactive"} /></h1>
          <div className="meta">
            <span><HardHat size={16} aria-hidden="true" />{worker.skill}</span>
            <span><IndianRupee size={16} aria-hidden="true" />{money(worker.dailyWage)} a day</span>
            {worker.phoneNumber && <span><Phone size={16} aria-hidden="true" /><a href={"tel:" + worker.phoneNumber}>{worker.phoneNumber}</a></span>}
            {worker.lastWorkedOn && <span><CalendarDays size={16} aria-hidden="true" />Last worked {showDate(worker.lastWorkedOn)}</span>}
          </div>
        </div>
        <span className="spacer" />
        {builder && <button className="btn btn-light" onClick={() => setEditing(true)}><Pencil size={16} aria-hidden="true" />Edit</button>}
        <button className="btn" onClick={() => setPaying(true)}><Wallet size={16} aria-hidden="true" />Pay</button>
      </div>

      <div className="kpis">
        <StatTile label="Balance" value={worker.balance} tone={worker.balance > 0 ? "red" : undefined} lead
          note={worker.balance > 0 ? "still owed to the worker" : worker.balance < 0 ? "paid ahead (advance)" : "settled"} />
        <StatTile label="Earned" value={worker.earned} note={`${num(days)} ${days === 1 ? "day" : "days"} worked`} />
        <StatTile label="Paid" value={worker.paid} note={plural(payments.length, "payment")} />
      </div>

      <Tabs tabs={TABS} value={tab} onChange={setTab} counts={{ Attendance: attendance.length, Payments: payments.length }} />

      {tab === "Attendance" && (
        <div className="table-wrap">
          <table className="stack">
            <thead><tr><th>Date</th><th>Project</th><th>Status</th><th className="right">Day's wage (₹)</th><th className="right">Earned (₹)</th></tr></thead>
            <tbody>
              {attendance.length === 0 && <tr><td colSpan="5" className="empty">No day marked yet.</td></tr>}
              <MoreRows rows={attendance} columns={5}>{(a) => (
                <tr key={a.attendanceId}>
                  <td className="nowrap t-main">{showDate(a.attendanceDate)}</td><td>{a.projectName}</td><td><Badge text={a.status} /></td>
                  <td className="right t-hide">{num(a.dailyWage)}</td><td className="right t-amount">{num(a.wageEarned)}</td>
                </tr>
              )}</MoreRows>
              {attendance.length > 0 && <tr className="total"><td colSpan="4">Total earned</td><td className="right t-amount">{num(worker.earned)}</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {tab === "Payments" && (
        <div className="table-wrap">
          <table className="stack">
            <thead><tr><th>Date</th><th>Kind</th><th>Notes</th><th className="right">Amount (₹)</th><th><span className="visually-hidden">Delete</span></th></tr></thead>
            <tbody>
              {payments.length === 0 && <tr><td colSpan="5" className="empty">Nothing paid yet.</td></tr>}
              <MoreRows rows={payments} columns={5}>{(p) => (
                <tr key={p.paymentId} className={p.paymentId === leaving ? "leaving" : ""}>
                  <td className="nowrap t-main">{showDate(p.paymentDate)}</td><td><Badge text={p.paymentType} /></td>
                  <td className={p.notes ? "" : "t-hide"}>{p.notes || <span className="muted">—</span>}</td><td className="right t-amount">{num(p.amount)}</td>
                  <td className="right t-side">{builder && <button className="icon-btn" onClick={() => deletePayment(p)} aria-label={`Delete the payment of ${money(p.amount)}`}><Trash2 size={16} aria-hidden="true" /></button>}</td>
                </tr>
              )}</MoreRows>
              {payments.length > 0 && <tr className="total"><td colSpan="3">Total paid</td><td className="right t-amount">{num(worker.paid)}</td><td className="t-hide" /></tr>}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <Modal title={"Edit " + worker.fullName} onClose={() => setEditing(false)}>
          <WorkerForm worker={worker} onCancel={() => setEditing(false)}
            onSaved={() => { setEditing(false); reload(); }} onDeleted={() => navigate(inArea("/workers"))} />
        </Modal>
      )}
      {paying && (
        <Modal title={"Pay " + worker.fullName} onClose={() => setPaying(false)}>
          <PayForm worker={worker} type={worker.balance > 0 ? "Wage" : "Advance"} onCancel={() => setPaying(false)}
            onSaved={() => { setPaying(false); setTab("Payments"); reload(); }} />
        </Modal>
      )}
    </>
  );
}
