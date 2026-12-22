import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Building2, CalendarDays, FileText, LandPlot, MapPin, Pencil, Plus } from "lucide-react";
import { get } from "../../lib/api.js";
import { useToast } from "../../components/Toast.jsx";
import { inWords, money, num, plural, showDate, sqft } from "../../lib/format.js";
import { attendanceByDay } from "../../lib/attendance.js";
import { quotationNumber } from "../../lib/estimate.js";
import { useLoad } from "../../lib/useLoad.js";
import { clickableRow } from "../../lib/rows.js";
import Badge from "../../components/Badge.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import Modal from "../../components/Modal.jsx";
import StatTile from "../../components/StatTile.jsx";
import Status from "../../components/Status.jsx";
import Tabs from "../../components/Tabs.jsx";
import UnitGrid from "../../components/UnitGrid.jsx";
import CostSplit from "../../components/CostSplit.jsx";
import AddUnitsForm from "./AddUnitsForm.jsx";
import BuildingUnitsForm from "./BuildingUnitsForm.jsx";
import EditUnitsForm from "./EditUnitsForm.jsx";
import ProjectForm from "./ProjectForm.jsx";
import UnitForm from "./UnitForm.jsx";

const TABS = ["Overview", "Units", "Purchases", "Expenses", "Attendance", "Sales"];

// S5 Project details: the hub for one project. Overview (cost, sales, profit) and a tab for
// everything that belongs to the project.
export default function ProjectDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  // The open tab is kept in the address (?tab=units), so Back from a unit returns to it
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t.toLowerCase() === params.get("tab")) || "Overview";
  const setTab = (name) => setParams(name === "Overview" ? {} : { tab: name.toLowerCase() }, { replace: true });
  const [addingUnits, setAddingUnits] = useState(false);
  const [editing, setEditing] = useState(false);
  const [addMode, setAddMode] = useState(null);       // "building", "range" or "one"; null = what suits the project
  const [chosen, setChosen] = useState([]);           // unit ids ticked in the Units table
  const [editingUnits, setEditingUnits] = useState(false);
  const toast = useToast();

  // Everything about this one project, loaded together.
  const { data, loading, error, reload } = useLoad(async () => {
    const [project, cost, units, purchases, expenses, attendance, sales, quotations] = await Promise.all([
      get("/projects/" + id),
      get("/reports/project-cost", { projectId: id }),
      get("/units", { projectId: id }),
      get("/purchases", { projectId: id }),
      get("/expenses", { projectId: id }),
      get("/attendance", { projectId: id }),
      get("/sales", { projectId: id }),
      get("/quotations", { projectId: id })
    ]);
    return { project, cost: cost[0], units, purchases, expenses, attendance, sales, quote: quotations[0] };
  }, [id]);

  if (!data) return <Status loading={loading} error={error} />;
  const unitsAdded = () => { setAddingUnits(false); setTab("Units"); reload(); };
  const { project, cost, units, purchases, expenses, attendance, sales, quote } = data;
  const sum = (list, pick) => list.reduce((total, row) => total + pick(row), 0);
  const openUnit = (u) => "/builder/units/" + u.unitId;
  // Apartments are added a building at a time; row houses as a numbered row.
  const mode = addMode || (project.projectType === "Row Houses" ? "range" : "building");
  const ticked = units.filter((u) => chosen.includes(u.unitId));
  const tick = (id) => setChosen(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]);
  const allTicked = units.length > 0 && ticked.length === units.length;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{project.projectName}<Badge text={project.status} /></h1>
          <div className="meta">
            <span><Building2 size={16} aria-hidden="true" />{project.projectType}</span>
            {project.location && <span><MapPin size={16} aria-hidden="true" />{project.location}</span>}
            {project.landAreaSqYd > 0 && <span><LandPlot size={16} aria-hidden="true" />{num(project.landAreaSqYd)} sq yd of land</span>}
            {project.startDate && <span><CalendarDays size={16} aria-hidden="true" />Started {showDate(project.startDate)}</span>}
            {quote && <span><FileText size={16} aria-hidden="true" /><Link to={"/builder/quotations/" + quote.quotationId}>From quotation {quotationNumber(quote.quotationId)}</Link></span>}
          </div>
        </div>
        <span className="spacer" />
        <button className="btn btn-light" onClick={() => setEditing(true)}><Pencil size={16} aria-hidden="true" />Edit</button>
        <button className="btn" onClick={() => setAddingUnits(true)}><Plus size={16} aria-hidden="true" />Add units</button>
      </div>

      <Tabs tabs={TABS} value={tab} onChange={setTab}
        counts={{ Units: units.length, Purchases: purchases.length, Expenses: expenses.length, Sales: sales.length }} />

      {/* ----- Overview: what it cost, what it sold for, and the profit ----- */}
      {tab === "Overview" && (
        <>
          <div className="kpis">
            <StatTile label="Total cost" value={cost.totalCost}
              note={cost.costPerSqFt ? `${money(cost.costPerSqFt)} per sq ft built` : "add units to see the cost per sq ft"} />
            <StatTile label="Sales value" value={cost.salesValue} note={`${plural(cost.bookedCount + cost.soldCount, "unit")} booked or sold`} />
            <StatTile label="Received" value={cost.received} tone="green" note={cost.buyerDues > 0 ? `${money(cost.buyerDues)} still to come` : "nothing due from buyers"} />
            <StatTile label="Profit on units sold" value={cost.profit} tone={cost.profit < 0 ? "red" : "green"} closing
              note={`sale price − cost of those units (${money(cost.costOfUnitsSold)})`} />
          </div>

          <div className="two-col">
            <div className="card">
              <h3>What the project cost <span className="muted small">{inWords(cost.totalCost)}</span></h3>
              <CostSplit cost={cost} />
              <p className="muted small" style={{ marginTop: 12, marginBottom: 0 }}>
                Each unit carries its own costs plus a share of the common ones by its size. Wages paid to workers are not counted again.
              </p>
            </div>

            <div className="card">
              <h3>Land</h3>
              <div className="details">
                <div><span>Price</span>{money(project.landPrice)}</div>
                <div><span>Area</span>{project.landAreaSqYd ? `${num(project.landAreaSqYd)} sq yd` : "—"}</div>
                <div><span>Bought from</span>{project.landOwnerName || "—"}</div>
                <div><span>Bought on</span>{showDate(project.landPurchaseDate)}</div>
                <div><span>Units</span>{plural(project.unitCount, "unit")}</div>
                <div><span>Built area</span>{sqft(project.totalAreaSqFt)}</div>
              </div>
            </div>
          </div>

          {/* The approved estimate next to what was really spent. Shown side by side, never added together. */}
          {quote && (
            <div className="card">
              <h3>Estimate and actual <Link to={"/builder/quotations/" + quote.quotationId}>Quotation {quotationNumber(quote.quotationId)}</Link></h3>
              <div className="details">
                <div><span>Estimated investment</span>{money(quote.totalInvestment)}</div>
                <div><span>Spent so far</span>{money(cost.totalCost)}</div>
                <div><span>{cost.totalCost > quote.totalInvestment ? "Over the estimate" : "Left in the estimate"}</span>
                  <span className={cost.totalCost > quote.totalInvestment ? "red-text" : "green-text"}>{money(Math.abs(quote.totalInvestment - cost.totalCost))}</span></div>
                <div><span>Expected sales</span>{money(quote.expectedRevenue)}</div>
              </div>
            </div>
          )}

          <div className="card">
            <h3>Units <button className="btn-link" onClick={() => setTab("Units")}>Cost and profit of each unit</button></h3>
            {units.length > 0
              ? <UnitGrid units={units} linkTo={openUnit} />
              : <EmptyState title="No units yet" text="Add the row houses, flats or shops, all at once." />}
          </div>
        </>
      )}

      {/* ----- Units: the wall, then every unit with its cost, price and profit ----- */}
      {tab === "Units" && (
        <>
          {units.length === 0 ? (
            <div className="card">
              <EmptyState icon={Building2} title="No units yet" text="Add a whole building at once (A-101 to D-1502), or a row like RH-01 to RH-20."
                action={<button className="btn" onClick={() => setAddingUnits(true)}><Plus size={16} aria-hidden="true" />Add units</button>} />
            </div>
          ) : (
            <>
              <div className="card"><UnitGrid units={units} linkTo={openUnit} /></div>
              {/* Tick units to change many at once */}
              <div className="select-bar" aria-live="polite">
                {ticked.length === 0
                  ? <span className="muted small">Tick units to change their area, wing or floor all at once.</span>
                  : <>
                      <b>{plural(ticked.length, "unit")} ticked</b>
                      <button className="btn btn-sm" onClick={() => setEditingUnits(true)}><Pencil size={14} aria-hidden="true" />Change them</button>
                      <button className="btn-link small" onClick={() => setChosen([])}>Clear</button>
                    </>}
              </div>
              <div className="table-wrap">
                <table>
                  <thead><tr>
                    <th className="tick"><input type="checkbox" aria-label="Tick every unit" checked={allTicked}
                      onChange={() => setChosen(allTicked ? [] : units.map((u) => u.unitId))} /></th>
                    <th>Unit</th><th>Type</th><th className="right">Area</th><th>Status</th><th>Buyer</th>
                    <th className="right">Total cost (₹)</th><th className="right">Sale price (₹)</th><th className="right">Profit (₹)</th>
                  </tr></thead>
                  <tbody>
                    {units.map((u) => (
                      <tr key={u.unitId} {...clickableRow(() => navigate(openUnit(u)))} tabIndex={-1}
                        className={chosen.includes(u.unitId) ? "ticked" : undefined}>
                        <td className="tick" onClick={(e) => e.stopPropagation()}>
                          <input type="checkbox" aria-label={"Tick " + u.unitNumber} checked={chosen.includes(u.unitId)} onChange={() => tick(u.unitId)} />
                        </td>
                        {/* A real link too, so the unit can be opened in a new tab */}
                        <td className="nowrap"><Link className="row-link" to={openUnit(u)} onClick={(e) => e.stopPropagation()}>{u.unitNumber}</Link></td>
                        <td className="nowrap">{u.unitType}{u.wing ? `, wing ${u.wing}` : ""}{u.floorNumber !== null ? `, floor ${u.floorNumber}` : ""}</td>
                        <td className="right nowrap">{sqft(u.areaSqFt)}</td>
                        <td><Badge text={u.status} /></td>
                        <td>{u.buyerName || <span className="muted">—</span>}</td>
                        <td className="right">{num(u.totalCost)}</td>
                        <td className="right">{u.salePrice ? num(u.salePrice) : <span className="muted">—</span>}</td>
                        <td className={"right " + (u.profit < 0 ? "red-text" : u.profit > 0 ? "green-text" : "")}>
                          {u.profit === null ? <span className="muted">—</span> : num(u.profit)}
                        </td>
                      </tr>
                    ))}
                    <tr className="total">
                      <td colSpan="3">{plural(units.length, "unit")}</td>
                      <td className="right">{sqft(sum(units, (u) => u.areaSqFt))}</td>
                      <td colSpan="2" />
                      <td className="right">{num(sum(units, (u) => u.totalCost))}</td>
                      <td className="right">{num(sum(units, (u) => u.salePrice || 0))}</td>
                      <td className="right">{num(sum(units, (u) => u.profit || 0))}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}

      {/* ----- Purchases of this project ----- */}
      {tab === "Purchases" && (
        <LedgerTable
          rows={purchases}
          empty="No purchases yet."
          head={["Date", "Material", "For", "Quantity", "Rate (₹)", "Supplier", "Amount (₹)"]}
          numeric={[3, 4]}
          row={(p) => [showDate(p.purchaseDate), p.materialName, p.unitNumber || "Whole project",
            `${num(p.quantity)} ${p.measureUnit}`, num(p.rate), p.supplierName || "—"]}
          amount={(p) => p.amount}
          rowKey={(p) => p.purchaseId}
        />
      )}

      {/* ----- Expenses of this project ----- */}
      {tab === "Expenses" && (
        <LedgerTable
          rows={expenses}
          empty="No expenses yet."
          head={["Date", "Category", "Description", "For", "Paid to", "Amount (₹)"]}
          row={(e) => [showDate(e.expenseDate), e.category, e.description, e.unitNumber || "Whole project", e.paidTo || "—"]}
          amount={(e) => e.amount}
          rowKey={(e) => e.expenseId}
        />
      )}

      {/* ----- Attendance: one line per day, newest first ----- */}
      {tab === "Attendance" && (
        <LedgerTable
          rows={attendanceByDay(attendance)}
          empty="No attendance marked yet."
          head={["Date", "Present", "Half day", "Absent", "Wages (₹)"]}
          numeric={[1, 2, 3]}
          row={(d) => [showDate(d.date), d.present, d.half, d.absent]}
          amount={(d) => d.wages}
          rowKey={(d) => d.date}
        />
      )}

      {/* ----- Sales of this project ----- */}
      {tab === "Sales" && (
        <div className="table-wrap">
          <table>
            <thead><tr>
              <th>Unit</th><th>Buyer</th><th>Sale date</th><th>Status</th>
              <th className="right">Price (₹)</th><th className="right">Received (₹)</th><th className="right">Balance (₹)</th>
            </tr></thead>
            <tbody>
              {sales.length === 0 && <tr><td colSpan="7" className="empty">No units sold yet.</td></tr>}
              {sales.map((s) => (
                <tr key={s.saleId} {...clickableRow(() => navigate("/builder/sales/" + s.saleId))} tabIndex={-1}>
                  <td><Link className="row-link" to={"/builder/sales/" + s.saleId} onClick={(e) => e.stopPropagation()}>{s.unitNumber}</Link></td><td>{s.buyerName}</td><td className="nowrap">{showDate(s.saleDate)}</td>
                  <td><Badge text={s.unitStatus} /></td>
                  <td className="right">{num(s.salePrice)}</td><td className="right green-text">{num(s.received)}</td>
                  <td className={"right " + (s.balance > 0 ? "red-text" : "")}>{num(s.balance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <Modal title="Edit project" wide onClose={() => setEditing(false)}>
          <ProjectForm project={project} onCancel={() => setEditing(false)}
            onSaved={() => { setEditing(false); reload(); }} onDeleted={() => navigate("/builder/projects")} />
        </Modal>
      )}

      {addingUnits && (
        <Modal title="Add units" onClose={() => setAddingUnits(false)}>
          {/* A building of flats (A-101 ... D-1502), a numbered row (RH-01 ... RH-20), or one unit alone */}
          <div className="choice" role="group" aria-label="How to add" style={{ marginBottom: 16 }}>
            <button type="button" aria-pressed={mode === "building"} onClick={() => setAddMode("building")}>Whole building</button>
            <button type="button" aria-pressed={mode === "range"} onClick={() => setAddMode("range")}>Number range</button>
            <button type="button" aria-pressed={mode === "one"} onClick={() => setAddMode("one")}>One unit</button>
          </div>
          {mode === "one" && <UnitForm projectId={project.projectId} onCancel={() => setAddingUnits(false)} onSaved={unitsAdded} />}
          {mode === "range" && <AddUnitsForm projectId={project.projectId} existing={units} onSaved={unitsAdded} />}
          {mode === "building" && <BuildingUnitsForm projectId={project.projectId} existing={units} onSaved={unitsAdded} />}
        </Modal>
      )}

      {editingUnits && (
        <Modal title="Change many units" onClose={() => setEditingUnits(false)}>
          <EditUnitsForm projectId={project.projectId} units={ticked} onCancel={() => setEditingUnits(false)}
            onSaved={(message) => { toast(message); setEditingUnits(false); setChosen([]); reload(); }} />
        </Modal>
      )}
    </>
  );
}

// A table of entries with an amount in the last column and a total row closed with a double rule.
// row(entry) gives the other cells; numeric lists the columns (by position) that are numbers.
function LedgerTable({ rows, head, row, amount, rowKey, empty, numeric = [] }) {
  const total = rows.reduce((t, r) => t + amount(r), 0);
  const isNum = (i) => numeric.includes(i) || i === head.length - 1;
  return (
    <div className="table-wrap">
      <table>
        <thead><tr>{head.map((h, i) => <th key={h} className={isNum(i) ? "right" : ""}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={head.length} className="empty">{empty}</td></tr>}
          {rows.map((r) => (
            <tr key={rowKey(r)}>
              {row(r).map((cell, i) => <td key={i} className={isNum(i) ? "right" : i === 0 ? "nowrap" : ""}>{cell}</td>)}
              <td className="right">{num(amount(r))}</td>
            </tr>
          ))}
          {rows.length > 0 && (
            <tr className="total">
              <td colSpan={head.length - 1}>Total, {plural(rows.length, "entry", "entries")}</td>
              <td className="right">{num(total)}</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
