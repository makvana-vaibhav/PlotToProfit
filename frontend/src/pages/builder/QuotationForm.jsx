import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { CircleAlert, Lock, Plus, X } from "lucide-react";
import { get, post, put } from "../../lib/api.js";
import { inWords, money, num, plural, sqft } from "../../lib/format.js";
import {
  COST_CATEGORIES, UNIT_TYPES, estimate, lineAmount, quotationNumber, rangeText, returnOnInvestment, unitRange
} from "../../lib/estimate.js";
import { useLoad } from "../../lib/useLoad.js";
import { useToast } from "../../components/Toast.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import Field from "../../components/Field.jsx";
import Status from "../../components/Status.jsx";
import { PROJECT_TYPES } from "./ProjectForm.jsx";

// S27 New / edit quotation: the planned project and land, the units to build with their expected
// prices, and the estimated costs line by line. The estimate on the right works itself out while
// the builder types; the saved quotation is worked out again by the database.
export default function QuotationForm() {
  const { id } = useParams();
  const { data, loading, error } = useLoad(() => (id ? get("/quotations/" + id) : Promise.resolve(null)), [id]);

  if (id && !data) return <Status loading={loading} error={error} />;
  if (data?.quotation.status === "Converted") {
    return (
      <div className="card">
        <EmptyState icon={Lock} title="This quotation can’t be changed"
          text={`It was made into the project ${data.quotation.projectName}. Its numbers stay as they were approved.`}
          action={<Link className="btn" to={"/builder/quotations/" + id}>Back to the quotation</Link>} />
      </div>
    );
  }
  return <Editor key={id || "new"} saved={data} />;
}

// Each row of the form gets its own key, so React keeps the right inputs when a row is removed.
let nextKey = 1;
const key = () => nextKey++;

const UNIT_FOR = { "Row Houses": "Row House", Apartments: "Flat", Mixed: "Flat" };
const blankGroup = (unitType = "Row House") => ({ key: key(), unitType, prefix: "", fromNumber: "1", unitCount: "", areaSqFt: "", salePrice: "" });
const blankLine = (category) => ({
  key: key(), category, description: "", quantity: "", rate: "",
  measureUnit: COST_CATEGORIES.find((c) => c.key === category).unit
});
const text = (value) => (value === null || value === undefined ? "" : String(value));

function startingForm(saved) {
  if (!saved) {
    return {
      quotationName: "", projectType: "Row Houses", location: "", landAreaSqYd: "", landPrice: "",
      contingencyPercent: "5", notes: "", status: "Draft",
      units: [blankGroup()],
      // One empty line of each kind, to show what goes where. Empty lines are left out when saving.
      items: COST_CATEGORIES.map((c) => blankLine(c.key))
    };
  }
  const q = saved.quotation;
  return {
    quotationName: q.quotationName, projectType: q.projectType, location: text(q.location),
    landAreaSqYd: text(q.landAreaSqYd), landPrice: text(q.landPrice), contingencyPercent: text(q.contingencyPercent),
    notes: text(q.notes), status: q.status,
    units: saved.units.map((u) => ({
      key: key(), unitType: u.unitType, prefix: text(u.prefix), fromNumber: text(u.fromNumber),
      unitCount: text(u.unitCount), areaSqFt: text(u.areaSqFt), salePrice: text(u.salePrice)
    })),
    items: saved.items.map((l) => ({
      key: key(), category: l.category, description: l.description, quantity: text(l.quantity),
      measureUnit: text(l.measureUnit), rate: text(l.rate)
    }))
  };
}

const isEmptyGroup = (g) => !g.unitCount && !g.areaSqFt && !g.salePrice;
const isEmptyLine = (l) => !l.description.trim() && !l.quantity && !l.rate;
const isNumber = (value) => value !== "" && !Number.isNaN(Number(value));

// Checks the rows the API can't name for the builder ("group 2", "Labour line 1"), and says which box to fix.
function problem(form, groups, lines) {
  if (!form.quotationName.trim()) return { field: "quotationName", message: "Enter a name for the quotation." };
  if (groups.length === 0) return { field: "units.0.unitCount", message: "Add at least one group of units: how many, how big and the expected price." };
  for (const g of groups) {
    const n = form.units.indexOf(g);
    const name = `Unit group ${n + 1}`;
    if (!isNumber(g.unitCount) || Number(g.unitCount) < 1) return { field: `units.${n}.unitCount`, message: `${name}: enter how many units.` };
    if (!isNumber(g.areaSqFt) || Number(g.areaSqFt) <= 0) return { field: `units.${n}.areaSqFt`, message: `${name}: enter each unit’s area in sq ft.` };
    if (g.salePrice !== "" && !isNumber(g.salePrice)) return { field: `units.${n}.salePrice`, message: `${name}: the expected price must be a number.` };
    if (g.fromNumber !== "" && !isNumber(g.fromNumber)) return { field: `units.${n}.fromNumber`, message: `${name}: the first number must be a number.` };
  }
  for (const l of lines) {
    const n = form.items.indexOf(l);
    const name = COST_CATEGORIES.find((c) => c.key === l.category).label + " line";
    if (!l.description.trim()) return { field: `items.${n}.description`, message: `${name}: describe what it is for.` };
    if (l.quantity !== "" && (!isNumber(l.quantity) || Number(l.quantity) <= 0)) return { field: `items.${n}.quantity`, message: `${l.description}: the quantity must be more than 0.` };
    if (!isNumber(l.rate)) return { field: `items.${n}.rate`, message: `${l.description}: enter the rate.` };
  }
  return null;
}

function Editor({ saved }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState(() => startingForm(saved));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const initial = useRef(JSON.stringify(form));
  const formRef = useRef(null);
  const dirty = JSON.stringify(form) !== initial.current;
  const q = saved?.quotation;
  const backTo = q ? "/builder/quotations/" + q.quotationId : "/builder/quotations";

  // Closing the tab or reloading with changes not saved asks first.
  useEffect(() => {
    if (!dirty || busy) return;
    const warn = (e) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, busy]);

  const change = (patch) => { setForm((f) => ({ ...f, ...patch })); setError(""); };
  const set = (name) => (e) => change({ [name]: e.target.value });
  const setRow = (list, index, name) => (e) => {
    const value = e.target.value;
    setForm((f) => ({ ...f, [list]: f[list].map((row, i) => (i === index ? { ...row, [name]: value } : row)) }));
    setError("");
  };
  const removeRow = (list, index) => change({ [list]: form[list].filter((_, i) => i !== index) });

  // A new row: put the cursor in its first box.
  const focusAfterAdd = useRef(null);
  useEffect(() => {
    if (!focusAfterAdd.current) return;
    formRef.current?.querySelector(`[name="${focusAfterAdd.current}"]`)?.focus();
    focusAfterAdd.current = null;
  });
  function addGroup() {
    focusAfterAdd.current = `units.${form.units.length}.unitType`;
    change({ units: [...form.units, blankGroup(UNIT_FOR[form.projectType])] });
  }
  function addLine(category) {
    focusAfterAdd.current = `items.${form.items.length}.description`;
    change({ items: [...form.items, blankLine(category)] });
  }
  function pickType(projectType) {
    // A new quotation's untouched first group follows the project type (Apartments -> Flat)
    const units = form.units.length === 1 && isEmptyGroup(form.units[0])
      ? [{ ...form.units[0], unitType: UNIT_FOR[projectType] }] : form.units;
    change({ projectType, units });
  }

  const groups = form.units.filter((g) => !isEmptyGroup(g));
  const lines = form.items.filter((l) => !isEmptyLine(l));
  const result = estimate({ ...form, units: form.units, items: lines });

  async function handleSubmit(e) {
    e.preventDefault();
    const wrong = problem(form, groups, lines);
    if (wrong) {
      setError(wrong.message);
      formRef.current?.querySelector(`[name="${wrong.field}"]`)?.focus();
      return;
    }
    const body = {
      quotationName: form.quotationName.trim(), projectType: form.projectType, location: form.location.trim(),
      landAreaSqYd: form.landAreaSqYd, landPrice: form.landPrice || 0, contingencyPercent: form.contingencyPercent || 0,
      notes: form.notes.trim(), status: form.status,
      units: groups.map((g) => ({
        unitType: g.unitType, prefix: g.prefix.trim(), fromNumber: Number(g.fromNumber || 0),
        unitCount: Number(g.unitCount), areaSqFt: Number(g.areaSqFt), salePrice: Number(g.salePrice || 0)
      })),
      items: lines.map((l) => ({
        category: l.category, description: l.description.trim(), quantity: Number(l.quantity || 1),
        measureUnit: l.measureUnit.trim(), rate: Number(l.rate)
      }))
    };
    setBusy(true);
    try {
      const saved = q ? await put("/quotations/" + q.quotationId, body) : await post("/quotations", body);
      toast(q ? "Quotation saved." : "Quotation added.");
      navigate("/builder/quotations/" + (q ? q.quotationId : saved.id));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  function cancel() {
    if (dirty && !window.confirm("Your changes to this quotation are not saved. Leave anyway?")) return;
    navigate(backTo);
  }

  const profitWord = result.expectedProfit < 0 ? "Expected loss" : "Expected profit";

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate>
      <div className="page-head">
        <div>
          <h1>{q ? "Edit quotation" : "New quotation"}</h1>
          <span className="sub">{q ? `${quotationNumber(q.quotationId)}, ${q.quotationName}` : "Estimate the project before you start: what it costs, what it sells for and the profit"}</span>
        </div>
      </div>

      <div className="q-layout">
        <div>
          {/* ----- The project and its land ----- */}
          <section className="card" aria-labelledby="q-project">
            <h3 id="q-project">Project and land</h3>
            <div className="m-form">
              <Field label="Quotation name" required hint="Usually the name the project will have">
                <input name="quotationName" value={form.quotationName} onChange={set("quotationName")} maxLength={150} autoComplete="off" required />
              </Field>
              <Field label="Type" group>
                <div className="choice">
                  {PROJECT_TYPES.map((t) => (
                    <button key={t} type="button" aria-pressed={form.projectType === t} onClick={() => pickType(t)}>{t}</button>
                  ))}
                </div>
              </Field>
              <Field label="Location">
                <input name="location" value={form.location} onChange={set("location")} maxLength={300} autoComplete="off" placeholder="Area, city…" />
              </Field>
              <div className="form-grid">
                <Field label="Land area (sq yd)">
                  <input name="landAreaSqYd" inputMode="decimal" value={form.landAreaSqYd} onChange={set("landAreaSqYd")} autoComplete="off" />
                </Field>
                <Field label="Land cost (₹)" hint={inWords(form.landPrice) || "the price of the land, with registration if known"}>
                  <input name="landPrice" inputMode="decimal" value={form.landPrice} onChange={set("landPrice")} autoComplete="off" />
                </Field>
              </div>
            </div>
          </section>

          {/* ----- The units, with the expected selling price of each ----- */}
          <section className="card q-editor" aria-labelledby="q-units">
            <h3 id="q-units">Units to build <span className="muted small">{plural(result.unitCount, "unit")}, {sqft(result.totalAreaSqFt)}</span></h3>
            <div className="line-head unit-line" aria-hidden="true">
              <span>Type</span><span>Prefix</span><span>From</span><span>How many</span><span>Area each (sq ft)</span><span>Expected price each (₹)</span><span />
            </div>
            {form.units.map((g, i) => {
              const range = unitRange(g);
              const each = result.units[i];
              const name = (field) => `units.${i}.${field}`;
              const label = (what) => `${what}, unit group ${i + 1}`;
              return (
                <div key={g.key} className="line-block">
                  <div className="line-row unit-line">
                    <span className="line-title" aria-hidden="true">Unit group {i + 1}</span>
                    <label><span className="line-label">Type</span>
                      <select name={name("unitType")} value={g.unitType} onChange={setRow("units", i, "unitType")} aria-label={label("Type")}>
                        {UNIT_TYPES.map((t) => <option key={t}>{t}</option>)}
                      </select>
                    </label>
                    <label><span className="line-label">Prefix</span>
                      <input name={name("prefix")} value={g.prefix} onChange={setRow("units", i, "prefix")} maxLength={15} autoComplete="off" spellCheck={false} placeholder="A-" aria-label={label("Prefix")} />
                    </label>
                    <label><span className="line-label">From</span>
                      <input name={name("fromNumber")} inputMode="numeric" value={g.fromNumber} onChange={setRow("units", i, "fromNumber")} autoComplete="off" aria-label={label("First number")} />
                    </label>
                    <label><span className="line-label">How many</span>
                      <input name={name("unitCount")} inputMode="numeric" value={g.unitCount} onChange={setRow("units", i, "unitCount")} autoComplete="off" aria-label={label("How many units")} />
                    </label>
                    <label><span className="line-label">Area each (sq ft)</span>
                      <input name={name("areaSqFt")} inputMode="decimal" value={g.areaSqFt} onChange={setRow("units", i, "areaSqFt")} autoComplete="off" aria-label={label("Area of each unit in sq ft")} />
                    </label>
                    <label><span className="line-label">Expected price each (₹)</span>
                      <input name={name("salePrice")} inputMode="decimal" value={g.salePrice} onChange={setRow("units", i, "salePrice")} autoComplete="off" aria-label={label("Expected price of each unit")} />
                    </label>
                    {form.units.length > 1
                      ? <button type="button" className="icon-btn" onClick={() => removeRow("units", i)} aria-label={`Remove unit group ${i + 1}`}><X size={18} aria-hidden="true" /></button>
                      : <span />}
                  </div>
                  {range && Number(g.areaSqFt) > 0 && (
                    <p className="line-note">
                      <b>{rangeText(range.first, range.last)}</b>, {sqft(Number(g.unitCount) * Number(g.areaSqFt))}
                      {Number(g.salePrice) > 0 && <>, sells for {money(Number(g.unitCount) * Number(g.salePrice))}</>}
                      {" · "}
                      cost each {money(each.estimatedCost)}
                      {Number(g.salePrice) > 0 && <>, <span className={each.estimatedProfit < 0 ? "red-text" : "green-text"}>{each.estimatedProfit < 0 ? "loss" : "profit"} each {money(Math.abs(each.estimatedProfit))}</span></>}
                    </p>
                  )}
                </div>
              );
            })}
            <button type="button" className="btn btn-light btn-sm" onClick={addGroup}><Plus size={16} aria-hidden="true" />Add unit group</button>
            <p className="muted small" style={{ marginBottom: 0 }}>A group is units of the same size and price, e.g. 9 flats of 1,000 sq ft. Each unit’s cost is its share of the whole investment by size.</p>
          </section>

          {/* ----- The estimated costs, line by line ----- */}
          <section className="card q-editor" aria-labelledby="q-costs">
            <h3 id="q-costs">Estimated costs <span className="muted small">{money(result.constructionCost + result.otherCost)}</span></h3>
            {COST_CATEGORIES.map((c) => {
              const rows = form.items.map((l, i) => ({ l, i })).filter(({ l }) => l.category === c.key);
              const subtotal = { Material: result.materialCost, Labour: result.labourCost, Contractor: result.contractorCost, Other: result.otherCost }[c.key];
              return (
                <div key={c.key} className="cost-group">
                  <h4 className="form-section">{c.plural} <span className="muted small">{money(subtotal)}</span></h4>
                  <p className="muted small">{c.hint}</p>
                  {rows.length > 0 && (
                    <div className="line-head cost-line" aria-hidden="true">
                      <span>What for</span><span>Quantity</span><span>Unit</span><span>Rate (₹)</span><span className="right">Amount</span><span />
                    </div>
                  )}
                  {rows.map(({ l, i }, n) => {
                    const name = (field) => `items.${i}.${field}`;
                    const label = (what) => `${what}, ${c.label} line ${n + 1}`;
                    return (
                      <div key={l.key} className="line-row cost-line">
                        <label><span className="line-label">What for</span>
                          <input name={name("description")} value={l.description} onChange={setRow("items", i, "description")} maxLength={200} autoComplete="off" aria-label={label("What for")} />
                        </label>
                        <label><span className="line-label">Quantity</span>
                          <input name={name("quantity")} inputMode="decimal" value={l.quantity} onChange={setRow("items", i, "quantity")} autoComplete="off" placeholder="1" aria-label={label("Quantity")} />
                        </label>
                        <label><span className="line-label">Unit</span>
                          <input name={name("measureUnit")} value={l.measureUnit} onChange={setRow("items", i, "measureUnit")} maxLength={20} autoComplete="off" aria-label={label("Measured in")} />
                        </label>
                        <label><span className="line-label">Rate (₹)</span>
                          <input name={name("rate")} inputMode="decimal" value={l.rate} onChange={setRow("items", i, "rate")} autoComplete="off" aria-label={label("Rate")} />
                        </label>
                        <output className="line-amount" aria-label={label("Amount")}>{money(lineAmount(l))}</output>
                        <button type="button" className="icon-btn" onClick={() => removeRow("items", i)} aria-label={`Remove ${c.label} line ${n + 1}`}><X size={18} aria-hidden="true" /></button>
                      </div>
                    );
                  })}
                  <button type="button" className="btn btn-light btn-sm" onClick={() => addLine(c.key)}><Plus size={16} aria-hidden="true" />Add {c.label.toLowerCase()} line</button>
                </div>
              );
            })}
          </section>

          {/* ----- Contingency, notes and approval ----- */}
          <section className="card" aria-labelledby="q-finish">
            <h3 id="q-finish">Contingency and approval</h3>
            <div className="m-form">
              <div className="form-grid">
                <Field label="Contingency (%)" hint={`kept aside for surprises: ${money(result.contingency)} on construction and other costs`}>
                  <input name="contingencyPercent" inputMode="decimal" value={form.contingencyPercent} onChange={set("contingencyPercent")} autoComplete="off" />
                </Field>
                <Field label="Status" group hint="Only an approved quotation can be made into a project">
                  <div className="choice">
                    {["Draft", "Approved"].map((s) => (
                      <button key={s} type="button" aria-pressed={form.status === s} onClick={() => change({ status: s })}>{s}</button>
                    ))}
                  </div>
                </Field>
              </div>
              <Field label="Notes" hint="Printed on the quotation, e.g. what the rates include">
                <textarea name="notes" rows={3} value={form.notes} onChange={set("notes")} maxLength={500} />
              </Field>
            </div>
          </section>
        </div>

        {/* ----- The estimate, worked out while typing ----- */}
        <aside className="card q-summary" aria-labelledby="q-estimate">
          <h3 id="q-estimate">Estimate</h3>
          <div className="sum-list">
            <div><span>Land</span><b>{money(result.landPrice)}</b></div>
            <div><span>Construction</span><b>{money(result.constructionCost)}</b></div>
            <div className="sub-line"><span>Material</span><span>{money(result.materialCost)}</span></div>
            <div className="sub-line"><span>Labour</span><span>{money(result.labourCost)}</span></div>
            <div className="sub-line"><span>Contractor</span><span>{money(result.contractorCost)}</span></div>
            <div><span>Other expenses</span><b>{money(result.otherCost)}</b></div>
            <div><span>Contingency ({num(form.contingencyPercent || 0)}%)</span><b>{money(result.contingency)}</b></div>
            <div className="total"><span>Total investment</span><b>{money(result.totalInvestment)}</b></div>
          </div>
          <div className="sum-list" style={{ marginTop: 14 }}>
            <div><span>Expected sales <span className="muted small">{plural(result.unitCount, "unit")}</span></span><b>{money(result.expectedRevenue)}</b></div>
            <div className="total">
              <span>{profitWord}</span>
              <b className={result.expectedProfit < 0 ? "red-text" : "green-text"}>{money(Math.abs(result.expectedProfit))}</b>
            </div>
          </div>
          <p className="muted small" style={{ margin: "12px 0 0" }}>
            {result.totalInvestment > 0 && <>Return on investment {returnOnInvestment(result.expectedProfit, result.totalInvestment)}. </>}
            {result.totalAreaSqFt > 0 && <>Costs {money(Math.round(result.totalInvestment / result.totalAreaSqFt))} per sq ft built.</>}
          </p>
        </aside>
      </div>

      {/* The same two figures as the estimate above, kept in view while typing on smaller screens */}
      <div className="q-strip" aria-hidden="true">
        <span>Investment <b>{money(result.totalInvestment)}</b></span>
        <span>{profitWord} <b className={result.expectedProfit < 0 ? "red-text" : "green-text"}>{money(Math.abs(result.expectedProfit))}</b></span>
      </div>

      {error && <div className="error-text" role="alert"><CircleAlert size={17} aria-hidden="true" />{error}</div>}
      <div className="form-actions">
        <button type="button" className="btn btn-light" onClick={cancel}>Cancel</button>
        <button className="btn" disabled={busy}>{busy ? "Saving…" : "Save quotation"}</button>
      </div>
    </form>
  );
}
