import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Building2, Layers, Pencil, Ruler, Tag } from "lucide-react";
import { get } from "../../lib/api.js";
import { profitName, SO_FAR_NOTE, stillBuilding } from "../../lib/costs.js";
import { floorName, money, num, percent, plural, showDate, sqft, unitKind } from "../../lib/format.js";
import { inArea, isBuilder } from "../../lib/session.js";
import { useLoad } from "../../lib/useLoad.js";
import Badge from "../../components/Badge.jsx";
import CostSplit from "../../components/CostSplit.jsx";
import Elevation from "../../components/Elevation.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import Modal from "../../components/Modal.jsx";
import StatTile from "../../components/StatTile.jsx";
import Status from "../../components/Status.jsx";
import UnitForm from "./UnitForm.jsx";

// Unit details: what this one unit cost, in three steps (its own costs, its share of its building's
// and its share of the project's), what it sold for and, for the builder, the profit.
// A small drawing of its building shows where it is.
export default function UnitDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);

  const { data, loading, error, reload } = useLoad(async () => {
    const unit = await get("/units/" + id);
    // Its own costs are the purchases and expenses tagged with this unit
    const [project, building, neighbours, purchases, expenses] = await Promise.all([
      get("/projects/" + unit.projectId),
      get("/buildings/" + unit.buildingId),
      get("/units", { projectId: unit.projectId }),
      get("/purchases", { unitId: id }),
      get("/expenses", { unitId: id })
    ]);
    return { unit, project, building, neighbours, purchases, expenses };
  }, [id]);

  if (!data) return <Status loading={loading} error={error} />;
  const { unit, project, building, neighbours, purchases, expenses } = data;
  const builder = isBuilder();
  const listPage = inArea(`/projects/${unit.projectId}?tab=units`);
  const sold = unit.saleId != null;
  const balance = sold ? unit.salePrice - unit.received : 0;

  // Its own costs, purchases and expenses together, newest first
  const ownCosts = [
    ...purchases.map((p) => ({ key: "p" + p.purchaseId, date: p.purchaseDate, what: `${p.materialName}, ${num(p.quantity)} ${p.measureUnit} ${p.rate == null ? "rate missing" : `at ${money(p.rate)}`}`, kind: "Purchase", amount: p.amount })),
    ...expenses.map((e) => ({ key: "e" + e.expenseId, date: e.expenseDate, what: e.description, kind: e.category, amount: e.amount }))
  ].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{unit.unitNumber}<Badge text={unit.status} /></h1>
          <div className="meta">
            <span><Building2 size={16} aria-hidden="true" /><Link to={listPage}>{unit.projectName}</Link></span>
            <span><Tag size={16} aria-hidden="true" />{unitKind(unit)}</span>
            <span><Ruler size={16} aria-hidden="true" />{sqft(unit.areaSqFt)}</span>
            <span><Layers size={16} aria-hidden="true" />{[unit.buildingName, unit.floorNumber != null && floorName(unit.floorNumber)].filter(Boolean).join(", ")}</span>
          </div>
        </div>
        <span className="spacer" />
        {builder && <button className="btn btn-light" onClick={() => setEditing(true)}><Pencil size={16} aria-hidden="true" />Edit</button>}
        {sold
          ? <Link className="btn" to={inArea("/sales/" + unit.saleId)}>Open sale</Link>
          : builder && <Link className="btn" to={`/builder/sales?add=1&projectId=${unit.projectId}&unitId=${unit.unitId}`}>Sell this unit</Link>}
      </div>

      <div className="kpis">
        {builder && (sold
          ? <StatTile label={profitName([project])} value={unit.profit} tone={unit.profit < 0 ? "red" : "green"} lead note={stillBuilding(project) ? SO_FAR_NOTE : "sale price − total cost"} />
          : <StatTile label="Profit at the asking price" value={unit.askingPrice ? unit.askingPrice - unit.totalCost : undefined} count={unit.askingPrice ? undefined : "—"} lead
              note={!unit.askingPrice ? "shows once a price is set" : stillBuilding(project) ? "price − cost so far; it falls as you build" : "if it sells at that price"} />)}
        <StatTile label="Total cost" value={unit.totalCost} note={`${money(unit.totalCost / unit.areaSqFt)} per sq ft`} />
        {sold
          ? <StatTile label="Sold for" value={unit.salePrice} note={<>to {unit.buyerName}, <span className="nowrap">{showDate(unit.saleDate)}</span></>} />
          : <StatTile label="Asking price" value={unit.askingPrice || undefined} count={unit.askingPrice ? undefined : "Not set"}
              note={unit.askingPrice ? "not sold yet" : "a new sale starts at this price"} />}
        <StatTile label="Received" value={unit.received || 0} tone={sold ? "green" : undefined}
          note={sold ? (balance > 0 ? `${money(balance)} still to come` : "paid in full") : "nothing yet"} />
      </div>

      <div className="two-col">
        <div className="card">
          <h3>What {unit.unitNumber} cost</h3>
          <CostSplit cost={unit} />
        </div>

        <div className="card">
          <h3>Where it is</h3>
          <div className="key-plan">
            <div className="drawing"><Elevation buildings={[building]} units={neighbours} here={unit.unitId} /></div>
            <p className="muted small">{unit.unitNumber} in {unit.buildingName}{unit.floorNumber != null && `, ${floorName(unit.floorNumber).toLowerCase()}`}. The other units are drawn lighter.</p>
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3>How it adds up</h3>
          {/* Three steps, from the unit outwards. A share is by size: the unit's area ÷ the area of all units there. */}
          <div className="sum-list cost-steps">
            <div>
              <span><b>1. Its own costs</b><span className="muted small">{ownCosts.length ? `${plural(ownCosts.length, "entry", "entries")} for ${unit.unitNumber} alone` : "nothing bought for it alone"}</span></span>
              <b>{money(unit.ownCost)}</b>
            </div>
            <div>
              <span><b>2. Share of {unit.buildingName}</b><span className="muted small">{percent(unit.areaSqFt, building.totalAreaSqFt)} of what was spent on this building alone, like its lift</span></span>
              <b>{money(unit.buildingShare)}</b>
            </div>
            <div>
              <span><b>3. Share of the project</b><span className="muted small">{percent(unit.areaSqFt, project.totalAreaSqFt)} of the land, the common purchases and expenses, and all wages</span></span>
              <b>{money(unit.commonShare)}</b>
            </div>
            <div className="total"><span>Total cost</span><b>{money(unit.totalCost)}</b></div>
          </div>
          <p className="muted small" style={{ marginTop: 12, marginBottom: 0 }}>
            Shares go by size: this unit is {sqft(unit.areaSqFt)} of {sqft(building.totalAreaSqFt)} in {unit.buildingName} and {sqft(project.totalAreaSqFt)} in the project.
          </p>
        </div>

        <div className="card">
          <h3>Its own costs</h3>
          {ownCosts.length === 0 ? (
            <EmptyState title="No costs for this unit alone" text={`When a purchase or expense is only for this unit, like its tiles, pick “One unit” and ${unit.unitNumber} in its form.`} />
          ) : (
            <div className="table-wrap">
              <table className="stack">
                <thead><tr><th>Date</th><th>What</th><th>Kind</th><th className="right">Amount (₹)</th></tr></thead>
                <tbody>
                  {ownCosts.map((c) => (
                    <tr key={c.key}>
                      <td className="nowrap">{showDate(c.date)}</td><td className="t-main">{c.what}</td><td>{c.kind}</td><td className="right t-amount">{c.amount == null ? "—" : num(c.amount)}</td>
                    </tr>
                  ))}
                  <tr className="total"><td colSpan="3">Total of its own costs</td><td className="right t-amount">{num(unit.ownCost)}</td></tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {editing && (
        <Modal title={"Edit " + unit.unitNumber} onClose={() => setEditing(false)}>
          <UnitForm unit={unit} onCancel={() => setEditing(false)}
            onSaved={() => { setEditing(false); reload(); }}
            onDeleted={() => navigate(listPage)} />
        </Modal>
      )}
    </>
  );
}
