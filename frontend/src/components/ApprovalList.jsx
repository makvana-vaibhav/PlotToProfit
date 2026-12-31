import { useState } from "react";
import { Link } from "react-router-dom";
import { Paperclip, Plus, Receipt, Trash2 } from "lucide-react";
import { del, get, post, put } from "../lib/api.js";
import { APPROVAL_STATUSES, expiryFlag } from "../lib/approvals.js";
import { plural, showDate, today } from "../lib/format.js";
import { inArea, isBuilder } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";
import { useToast } from "./Toast.jsx";
import Badge from "./Badge.jsx";
import Choice from "./Choice.jsx";
import Field from "./Field.jsx";
import FormError from "./FormError.jsx";
import Modal from "./Modal.jsx";
import Papers from "./Papers.jsx";
import Status from "./Status.jsx";

// Government approvals as a list: what each one is, where it stands and what to watch.
// A tap opens the approval to change it, add its papers or record its fee.
//
//   <ApprovalList approvals={rows} onChanged={reload} />
export default function ApprovalList({ approvals, onChanged }) {
  const [openId, setOpenId] = useState(null);
  const open = approvals.find((a) => a.approvalId === openId);

  return (
    <>
      {approvals.map((a) => {
        const flag = expiryFlag(a);
        return (
          <button key={a.approvalId} type="button" className="list-item approval" onClick={() => setOpenId(a.approvalId)}>
            <div>
              <b>{a.approvalName}</b>
              <div className="muted small">{whereItStands(a)}</div>
            </div>
            <span className="approval-state">
              {a.documentCount > 0 && <span className="muted small nowrap" title={plural(a.documentCount, "paper")}><Paperclip size={13} aria-hidden="true" /> {a.documentCount}<span className="visually-hidden"> papers</span></span>}
              {flag && <Badge text={flag.text} colour={flag.colour} />}
              <Badge text={a.status} />
            </span>
          </button>
        );
      })}
      {open && (
        <Modal title={open.approvalName} wide onClose={() => setOpenId(null)}>
          <ApprovalForm approval={open} onCancel={() => setOpenId(null)} onSaved={() => { setOpenId(null); onChanged(); }} />
          <h4 className="form-section" style={{ margin: "20px 0 8px" }}>Papers of this approval</h4>
          <Papers approvalId={open.approvalId} empty="Add the application, the receipt and the signed approval." onChanged={onChanged} />
        </Modal>
      )}
    </>
  );
}

// The approvals of one project or one land, with a button to add another (project's Approvals tab, Land details).
export function ApprovalPanel({ projectId, landId, onChanged }) {
  const [adding, setAdding] = useState(false);
  const { data, loading, error, reload } = useLoad(() => get("/approvals", { projectId, landId }), [projectId, landId]);
  if (!data) return <Status loading={loading} error={error} />;
  const changed = () => { reload(); onChanged?.(); };

  return (
    <>
      {data.length === 0 && <p className="muted">No approvals on the list. Add the ones you need.</p>}
      <ApprovalList approvals={data} onChanged={changed} />
      <button type="button" className="btn btn-light btn-sm paper-add" onClick={() => setAdding(true)}><Plus size={15} aria-hidden="true" />Add an approval</button>
      {adding && (
        <Modal title="Add an approval" wide onClose={() => setAdding(false)}>
          <ApprovalForm owner={{ projectId, landId }} onCancel={() => setAdding(false)} onSaved={() => { setAdding(false); changed(); }} />
        </Modal>
      )}
    </>
  );
}

// One line that says where an approval stands, from whatever is filled in
function whereItStands(a) {
  const from = a.authority ? ` ${a.status === "Approved" ? "by" : "to"} ${a.authority}` : "";
  if (a.status === "Not Applied") return "Not applied for yet";
  if (a.status === "Applied") return a.appliedDate ? `Applied${from} on ${showDate(a.appliedDate)}` : `Applied${from}`;
  if (a.status === "Rejected") return a.notes || "Rejected. Fix what they asked for and apply again.";
  return [
    a.approvedDate ? `Approved${from} on ${showDate(a.approvedDate)}` : `Approved${from}`,
    a.approvalNumber && `number ${a.approvalNumber}`,
    a.validTill && `valid till ${showDate(a.validTill)}`
  ].filter(Boolean).join(", ");
}

// Change an approval, or add one (approval = undefined, owner = { projectId } or { landId }).
// Only the boxes that make sense for the picked status show, and only those are saved.
function ApprovalForm({ approval, owner, onSaved, onCancel }) {
  const toast = useToast();
  const [form, setForm] = useState({
    approvalName: approval?.approvalName || "", authority: approval?.authority || "", status: approval?.status || "Not Applied",
    appliedDate: approval?.appliedDate || "", approvedDate: approval?.approvedDate || "", approvalNumber: approval?.approvalNumber || "",
    validTill: approval?.validTill || "", notes: approval?.notes || ""
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [changed, setChanged] = useState(false);
  const set = (name) => (e) => { setForm({ ...form, [name]: e.target.value }); setChanged(true); setError(""); };
  const applied = form.status !== "Not Applied";
  const approved = form.status === "Approved";

  // Moving a step on fills in today as its date, the usual answer
  function pickStatus(status) {
    setForm({
      ...form, status,
      appliedDate: form.appliedDate || (status === "Applied" ? today() : ""),
      approvedDate: form.approvedDate || (status === "Approved" ? today() : "")
    });
    setChanged(true);
    setError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    const body = {
      ...owner, ...form,
      appliedDate: applied ? form.appliedDate : "",
      approvalNumber: applied ? form.approvalNumber : "",
      approvedDate: approved ? form.approvedDate : "",
      validTill: approved ? form.validTill : ""
    };
    try {
      if (approval) await put("/approvals/" + approval.approvalId, body);
      else await post("/approvals", body);
      toast(`${form.approvalName} saved.`);
      onSaved();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm(`Take ${approval.approvalName} off the list? Its papers are deleted too.`)) return;
    try {
      await del("/approvals/" + approval.approvalId);
      toast(`${approval.approvalName} removed.`);
      onSaved();
    } catch (err) {
      setError(err.message);
    }
  }

  const feeLink = approval?.projectId && inArea(`/expenses?add=1&projectId=${approval.projectId}&category=Approvals&what=${encodeURIComponent(approval.approvalName + " fee")}`);

  return (
    <form className="m-form" onSubmit={handleSubmit}>
      {!approval && (
        <Field label="Approval" required>
          <input name="approvalName" value={form.approvalName} onChange={set("approvalName")} maxLength={100} required autoComplete="off" placeholder="e.g. Tree cutting permission…" />
        </Field>
      )}
      <Field label="Where does it stand?" group>
        <Choice>
          {APPROVAL_STATUSES.map((s) => (
            <button key={s} type="button" aria-pressed={form.status === s} onClick={() => pickStatus(s)}>{s}</button>
          ))}
        </Choice>
      </Field>
      <div className="form-grid">
        <Field label="Office" hint={applied ? undefined : "Who gives it, for example the municipal corporation"}>
          <input name="authority" value={form.authority} onChange={set("authority")} maxLength={150} autoComplete="off" />
        </Field>
        {applied && (
          <>
            <Field label="Applied on">
              <input type="date" name="appliedDate" value={form.appliedDate} max={today()} onChange={set("appliedDate")} />
            </Field>
            <Field label={approved ? "Approval number" : "Application number"}>
              <input name="approvalNumber" value={form.approvalNumber} onChange={set("approvalNumber")} maxLength={50} autoComplete="off" spellCheck={false} />
            </Field>
          </>
        )}
        {approved && (
          <>
            <Field label="Approved on">
              <input type="date" name="approvedDate" value={form.approvedDate} min={form.appliedDate || undefined} max={today()} onChange={set("approvedDate")} />
            </Field>
            <Field label="Valid till" hint="We warn you 30 days before. Empty if it does not run out.">
              <input type="date" name="validTill" value={form.validTill} onChange={set("validTill")} />
            </Field>
          </>
        )}
        <Field label="Notes">
          <input name="notes" value={form.notes} onChange={set("notes")} maxLength={255} autoComplete="off" />
        </Field>
      </div>
      {/* The link leaves this form, so it is only there while nothing is unsaved */}
      {feeLink && (changed
        ? <p className="muted small" style={{ margin: 0 }}>Paid a fee? Save this first, then open it again to record the fee.</p>
        : <Link className="btn-link small with-icon" to={feeLink}><Receipt size={15} aria-hidden="true" />Record the fee as an expense</Link>
      )}
      <FormError>{error}</FormError>
      <div className="form-actions">
        {approval && isBuilder() && <button type="button" className="btn btn-danger" onClick={handleDelete}><Trash2 size={16} aria-hidden="true" />Remove</button>}
        <span style={{ flex: 1 }} />
        <button type="button" className="btn btn-light" onClick={onCancel}>Cancel</button>
        <button className="btn" disabled={busy}>{busy ? "Saving…" : "Save approval"}</button>
      </div>
    </form>
  );
}
