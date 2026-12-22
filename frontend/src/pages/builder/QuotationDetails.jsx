import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  Building2, CalendarDays, CircleAlert, CircleCheck, FileText, LandPlot, MapPin, Pencil, Printer, Trash2, Undo2
} from "lucide-react";
import { del, get, post, put } from "../../lib/api.js";
import { inWords, money, num, percent, plural, showDate, sqft } from "../../lib/format.js";
import {
  COST_CATEGORIES, ESTIMATE_GROUPS, preparedOn, quotationNumber, rangeText, returnOnInvestment
} from "../../lib/estimate.js";
import { useLoad } from "../../lib/useLoad.js";
import { useToast } from "../../components/Toast.jsx";
import Badge from "../../components/Badge.jsx";
import Field from "../../components/Field.jsx";
import Modal from "../../components/Modal.jsx";
import StatTile from "../../components/StatTile.jsx";
import Status from "../../components/Status.jsx";

// S28 Quotation: the full estimate - where the money goes, each unit's cost and profit, and every
// cost line. From here a quotation is approved, edited, printed (or saved as a PDF), deleted,
// or made into a real project with its units.
export default function QuotationDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  // ?convert=1 (from Add project) opens "Make it a project" straight away
  const [params, setParams] = useSearchParams();
  const [converting, setConverting] = useState(params.get("convert") === "1");
  const closeConvert = () => { setConverting(false); setParams({}, { replace: true }); };
  const [error, setError] = useState("");
  const { data, loading, error: loadError, reload } = useLoad(() => get("/quotations/" + id), [id]);

  if (!data) return <Status loading={loading} error={loadError} />;
  const { quotation: q, units, items } = data;
  const number = quotationNumber(q.quotationId);
  const converted = q.status === "Converted";
  const loss = q.expectedProfit < 0;

  async function setStatus(status) {
    setError("");
    try {
      await put(`/quotations/${q.quotationId}/status`, { status });
      toast(status === "Approved" ? "Quotation approved." : "Quotation moved back to draft.");
      reload();
    } catch (err) {
      setError(err.message);
    }
  }

  async function remove() {
    const note = converted ? ` The project ${q.projectName} made from it stays.` : "";
    if (!window.confirm(`Delete quotation ${number}, ${q.quotationName}? This can’t be undone.${note}`)) return;
    try {
      await del("/quotations/" + q.quotationId);
      toast("Quotation deleted.");
      navigate("/builder/quotations");
    } catch (err) {
      setError(err.message);
    }
  }

  // The browser's print window prints the quotation; "Save as PDF" there downloads it.
  // The page title becomes the PDF's file name.
  function printIt() {
    const title = document.title;
    document.title = `Quotation ${number} ${q.quotationName}`;
    const restore = () => { document.title = title; window.removeEventListener("afterprint", restore); };
    window.addEventListener("afterprint", restore);
    window.print();
  }

  return (
    <>
      {/* The letterhead, only on paper (and in the PDF) */}
      <header className="print-only q-print-head">
        <div>
          <div className="q-print-brand">PlotToProfit</div>
          <div>Project quotation and cost estimate</div>
        </div>
        <div className="q-print-meta">
          <div><span>Quotation</span><b>{number}</b></div>
          <div><span>Date</span><b>{showDate(preparedOn(q))}</b></div>
          <div><span>Status</span><b>{q.status}</b></div>
        </div>
      </header>

      <div className="page-head">
        <div>
          <h1>{q.quotationName}<Badge text={q.status} /></h1>
          <div className="meta">
            <span><FileText size={16} aria-hidden="true" />{number}</span>
            <span><Building2 size={16} aria-hidden="true" />{q.projectType}</span>
            {q.location && <span><MapPin size={16} aria-hidden="true" />{q.location}</span>}
            {q.landAreaSqYd > 0 && <span><LandPlot size={16} aria-hidden="true" />{num(q.landAreaSqYd)} sq yd of land</span>}
            <span><CalendarDays size={16} aria-hidden="true" />Prepared {showDate(preparedOn(q))}</span>
          </div>
        </div>
        <span className="spacer" />
        <div className="head-actions no-print">
          {q.status === "Approved" && <button className="btn" onClick={() => setConverting(true)}><Building2 size={16} aria-hidden="true" />Make it a project</button>}
          {q.status === "Draft" && <button className="btn" onClick={() => setStatus("Approved")}><CircleCheck size={16} aria-hidden="true" />Approve</button>}
          {converted && <Link className="btn" to={"/builder/projects/" + q.projectId}><Building2 size={16} aria-hidden="true" />Open project</Link>}
          {!converted && <Link className="btn btn-light" to={`/builder/quotations/${q.quotationId}/edit`}><Pencil size={16} aria-hidden="true" />Edit</Link>}
          {q.status === "Approved" && <button className="btn btn-light" onClick={() => setStatus("Draft")}><Undo2 size={16} aria-hidden="true" />Back to draft</button>}
          <button className="btn btn-light" onClick={printIt} title="Opens the print window. Choose “Save as PDF” to download it.">
            <Printer size={16} aria-hidden="true" />Print / PDF
          </button>
          <button className="btn btn-light" onClick={remove}><Trash2 size={16} aria-hidden="true" />Delete</button>
        </div>
      </div>

      {error && <div className="error-text no-print" role="alert" style={{ marginBottom: 16 }}><CircleAlert size={17} aria-hidden="true" />{error}</div>}

      {converted && (
        <p className="q-banner no-print">
          <CircleCheck size={18} aria-hidden="true" />
          <span>Made into the project <Link to={"/builder/projects/" + q.projectId}>{q.projectName}</Link>. Its real costs are recorded there; this quotation stays as it was approved.</span>
        </p>
      )}

      <div className="kpis">
        <StatTile label="Total investment" value={q.totalInvestment}
          note={q.totalAreaSqFt > 0 ? `${money(Math.round(q.totalInvestment / q.totalAreaSqFt))} per sq ft built` : inWords(q.totalInvestment)} />
        <StatTile label="Expected sales" value={q.expectedRevenue}
          note={`${plural(q.unitCount, "unit")}${q.totalAreaSqFt > 0 ? `, ${money(Math.round(q.expectedRevenue / q.totalAreaSqFt))} per sq ft` : ""}`} />
        <StatTile label={loss ? "Expected loss" : "Expected profit"} value={Math.abs(q.expectedProfit)} tone={loss ? "red" : "green"} closing
          note="expected sales − total investment" />
        <StatTile label="Return on investment" count={returnOnInvestment(q.expectedProfit, q.totalInvestment) || "—"}
          note={inWords(q.expectedProfit) ? `${loss ? "−" : ""}${inWords(q.expectedProfit)} on ${inWords(q.totalInvestment) || money(q.totalInvestment)}` : "profit ÷ investment"} />
      </div>

      <div className="two-col">
        <section className="card" aria-labelledby="q-money">
          <h3 id="q-money">Where the money goes <span className="muted small">{inWords(q.totalInvestment)}</span></h3>
          <div className="split-bar" role="img"
            aria-label={ESTIMATE_GROUPS.map((g) => `${g.name} ${percent(q[g.key], q.totalInvestment)}`).join(", ")}>
            {ESTIMATE_GROUPS.filter((g) => q[g.key] > 0).map((g) => (
              <span key={g.key} className={g.className} style={{ flexGrow: q[g.key] }}
                title={`${g.name}: ${money(q[g.key])} (${percent(q[g.key], q.totalInvestment)})`} />
            ))}
          </div>
          <div className="sum-list">
            <Line group={ESTIMATE_GROUPS[0]} q={q} note="land cost" />
            <Line group={ESTIMATE_GROUPS[1]} q={q} note="material, labour and contractors" />
            <div className="sub-line"><span>Material</span><span>{money(q.materialCost)}</span></div>
            <div className="sub-line"><span>Labour</span><span>{money(q.labourCost)}</span></div>
            <div className="sub-line"><span>Contractor charges</span><span>{money(q.contractorCost)}</span></div>
            <Line group={ESTIMATE_GROUPS[2]} q={q} note="approvals, legal, marketing…" />
            <Line group={ESTIMATE_GROUPS[3]} q={q} note={`${num(q.contingencyPercent)}% of construction and other costs`} />
            <div className="total"><span>Total investment</span><b>{money(q.totalInvestment)}</b></div>
          </div>
        </section>

        <section className="card" aria-labelledby="q-result">
          <h3 id="q-result">Expected result</h3>
          <div className="sum-list">
            <div><span>Expected sales <span className="muted small">{plural(q.unitCount, "unit")}</span></span><b>{money(q.expectedRevenue)}</b></div>
            <div><span>Total investment</span><b>− {money(q.totalInvestment)}</b></div>
            <div className="total"><span>{loss ? "Expected loss" : "Expected profit"}</span><b className={loss ? "red-text" : "green-text"}>{money(Math.abs(q.expectedProfit))}</b></div>
          </div>
          <div className="details" style={{ marginTop: 16 }}>
            <div><span>Land</span>{q.landAreaSqYd ? `${num(q.landAreaSqYd)} sq yd` : "—"}</div>
            <div><span>Built area</span>{sqft(q.totalAreaSqFt)}</div>
            <div><span>Contingency</span>{num(q.contingencyPercent)}%</div>
            <div><span>Return</span>{returnOnInvestment(q.expectedProfit, q.totalInvestment) || "—"}</div>
          </div>
        </section>
      </div>

      <section className="card q-section" aria-labelledby="q-unitwise">
        <h3 id="q-unitwise">Unit-wise estimate</h3>
        <div className="table-wrap">
          <table>
            <thead><tr>
              <th>Units</th><th>Type</th><th className="right">How many</th><th className="right">Area each</th>
              <th className="right">Cost each (₹)</th><th className="right">Price each (₹)</th><th className="right">Profit each (₹)</th><th className="right">Group profit (₹)</th>
            </tr></thead>
            <tbody>
              {units.map((u) => (
                <tr key={u.quotationUnitId}>
                  <td className="nowrap"><b>{rangeText(u.firstNumber, u.lastNumber)}</b></td>
                  <td>{u.unitType}</td>
                  <td className="right">{u.unitCount}</td>
                  <td className="right nowrap">{sqft(u.areaSqFt)}</td>
                  <td className="right">{num(u.estimatedCost)}</td>
                  <td className="right">{num(u.salePrice)}</td>
                  <td className={"right " + (u.estimatedProfit < 0 ? "red-text" : "green-text")}>{num(u.estimatedProfit)}</td>
                  <td className={"right " + (u.estimatedProfit < 0 ? "red-text" : "")}>{num(u.estimatedProfit * u.unitCount)}</td>
                </tr>
              ))}
              <tr className="total">
                <td colSpan="2">Total, {plural(q.unitCount, "unit")}</td>
                <td className="right">{q.unitCount}</td>
                <td className="right nowrap">{sqft(q.totalAreaSqFt)}</td>
                <td className="right">{num(q.totalInvestment)}</td>
                <td className="right">{num(q.expectedRevenue)}</td>
                <td />
                <td className={"right " + (loss ? "red-text" : "")}>{num(q.expectedProfit)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="muted small" style={{ margin: "12px 0 0" }}>
          Each unit’s cost is its share of the total investment by size, the same way the real unit cost is worked out once the project runs.
        </p>
      </section>

      <section className="card q-section" aria-labelledby="q-lines">
        <h3 id="q-lines">Estimated costs</h3>
        <div className="table-wrap">
          <table>
            <thead><tr><th>What for</th><th className="right">Quantity</th><th className="right">Rate (₹)</th><th className="right">Amount (₹)</th></tr></thead>
            <tbody>
              <tr><td><b>Land</b></td><td className="right">{q.landAreaSqYd ? `${num(q.landAreaSqYd)} sq yd` : ""}</td><td /><td className="right">{num(q.landPrice)}</td></tr>
              {COST_CATEGORIES.map((c) => {
                const lines = items.filter((l) => l.category === c.key);
                if (lines.length === 0) return null;
                return [
                  <tr key={c.key} className="group-row"><td colSpan="4">{c.plural}</td></tr>,
                  ...lines.map((l) => (
                    <tr key={l.quotationItemId}>
                      <td>{l.description}</td>
                      <td className="right nowrap">{num(l.quantity)}{l.measureUnit ? ` ${l.measureUnit}` : ""}</td>
                      <td className="right">{num(l.rate)}</td>
                      <td className="right">{num(l.amount)}</td>
                    </tr>
                  ))
                ];
              })}
              <tr className="group-row"><td colSpan="3">Contingency, {num(q.contingencyPercent)}% of {money(q.constructionCost + q.otherCost)}</td><td className="right">{num(q.contingency)}</td></tr>
              <tr className="total"><td colSpan="3">Total investment</td><td className="right">{num(q.totalInvestment)}</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      {q.notes && (
        <section className="card q-section" aria-labelledby="q-notes">
          <h3 id="q-notes">Notes</h3>
          <p style={{ margin: 0, whiteSpace: "pre-line" }}>{q.notes}</p>
        </section>
      )}

      <p className="muted small q-disclaimer">
        This is an estimate made before construction. It is kept apart from the project’s real costs, and the real costs and prices may differ.
      </p>

      {converting && q.status === "Approved" && (
        <Modal title="Make it a project" onClose={closeConvert}>
          <ConvertForm q={q} units={units} onCancel={closeConvert}
            onDone={(projectId) => { toast("Project created from the quotation."); navigate("/builder/projects/" + projectId); }} />
        </Modal>
      )}
    </>
  );
}

// One group of the money bar, written out with its share.
function Line({ group, q, note }) {
  return (
    <div>
      <span><i className={"split-key " + group.className} aria-hidden="true" />{group.name} <span className="muted small hide-phone">{note}</span></span>
      <span className="nowrap"><span className="muted small">{percent(q[group.key], q.totalInvestment)}</span>&ensp;<b>{money(q[group.key])}</b></span>
    </div>
  );
}

// Turns the approved quotation into a project: the details and units are copied, the estimated costs are not.
function ConvertForm({ q, units, onCancel, onDone }) {
  const [form, setForm] = useState({ projectName: q.quotationName, landPrice: String(q.landPrice) });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (name) => (e) => { setForm({ ...form, [name]: e.target.value }); setError(""); };

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const result = await post(`/quotations/${q.quotationId}/convert`, { projectName: form.projectName.trim(), landPrice: form.landPrice });
      onDone(result.id);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form className="m-form" onSubmit={handleSubmit}>
      <p style={{ margin: 0 }}>This creates the project in one step, so nothing has to be typed again:</p>
      <ul className="q-convert-list">
        <li><b>Copied:</b> name, type, location, land and {plural(q.unitCount, "unit")} ({units.map((u) => rangeText(u.firstNumber, u.lastNumber)).join(", ")}), all available.</li>
        <li><b>Not copied:</b> the estimated costs. Enter the real purchases, expenses and attendance on the project as they happen.</li>
      </ul>
      <Field label="Project name" required>
        <input name="projectName" value={form.projectName} onChange={set("projectName")} maxLength={150} autoComplete="off" required />
      </Field>
      <Field label="Land price paid (₹)" hint={`The estimate was ${money(q.landPrice)}. Change it if the land finally cost more or less.`}>
        <input name="landPrice" inputMode="decimal" value={form.landPrice} onChange={set("landPrice")} autoComplete="off" />
      </Field>
      {error && <div className="error-text" role="alert"><CircleAlert size={17} aria-hidden="true" />{error}</div>}
      <div className="form-actions">
        <button type="button" className="btn btn-light" onClick={onCancel}>Cancel</button>
        <button className="btn" disabled={busy}>{busy ? "Creating…" : "Create project"}</button>
      </div>
    </form>
  );
}
