import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Building2, Layers, Pencil, Ruler, Tag } from "lucide-react";
import { get } from "../../lib/api.js";
import { money, num, percent, plural, showDate, sqft } from "../../lib/format.js";
import { useLoad } from "../../lib/useLoad.js";
import Badge from "../../components/Badge.jsx";
import CostSplit from "../../components/CostSplit.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import Modal from "../../components/Modal.jsx";
import StatTile from "../../components/StatTile.jsx";
import Status from "../../components/Status.jsx";
import UnitForm from "./UnitForm.jsx";

// S7 Unit details: what this one unit cost (its own costs + its share of the common ones),
// what it sold for, and the profit.
export default function UnitDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);

  const { data, loading, error, reload } = useLoad(async () => {
    const unit = await get("/units/" + id);
    // Its own costs are the purchases and expenses tagged with this unit
    const [project, purchases, expenses] = await Promise.all([
      get("/projects/" + unit.projectId),
      get("/purchases", { unitId: id }),
      get("/expenses", { unitId: id })
    ]);
    return { unit, project, purchases, expenses };
  }, [id]);

  if (!data) return <Status loading={loading} error={error} />;
  const { unit, project, purchases, expenses } = data;
  const sold = unit.saleId != null;
  const balance = sold ? unit.salePrice - unit.received : 0;

  // Its own costs, purchases and expenses together, newest first
  const ownCosts = [
    ...purchases.map((p) => ({ key: "p" + p.purchaseId, date: p.purchaseDate, what: `${p.materialName}, ${num(p.quantity)} ${p.measureUnit} at ${money(p.rate)}`, kind: "Purchase", amount: p.amount })),
    ...expenses.map((e) => ({ key: "e" + e.expenseId, date: e.expenseDate, what: e.description, kind: e.category, amount: e.amount }))
  ].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{unit.unitNumber}<Badge text={unit.status} /></h1>
          <div className="meta">
            <span><Building2 size={16} aria-hidden="true" /><Link to={`/builder/projects/${unit.projectId}?tab=units`}>{unit.projectName}</Link></span>
            <span><Tag size={16} aria-hidden="true" />{unit.unitType}</span>
            <span><Ruler size={16} aria-hidden="true" />{sqft(unit.areaSqFt)}</span>
            {(unit.wing || unit.floorNumber != null) && (
              <span><Layers size={16} aria-hidden="true" />{[unit.wing && `Wing ${unit.wing}`, unit.floorNumber != null && `Floor ${unit.floorNumber}`].filter(Boolean).join(", ")}</span>
            )}
          </div>
        </div>
        <span className="spacer" />
        <button className="btn btn-light" onClick={() => setEditing(true)}><Pencil size={16} aria-hidden="true" />Edit</button>
        {sold
          ? <Link className="btn" to={"/builder/sales/" + unit.saleId}>Open sale</Link>
          : <Link className="btn" to={`/builder/sales?add=1&projectId=${unit.projectId}&unitId=${unit.unitId}`}>Sell this unit</Link>}
      </div>

      <div className="kpis">
        <StatTile label="Total cost" value={unit.totalCost} note={`${money(unit.totalCost / unit.areaSqFt)} per sq ft`} />
        <StatTile label="Sale price" value={unit.salePrice || 0} note={sold ? `to ${unit.buyerName}, ${showDate(unit.saleDate)}` : "not sold yet"} />
        <StatTile label="Received" value={unit.received || 0} tone={sold ? "green" : undefined}
          note={sold ? (balance > 0 ? `${money(balance)} still to come` : "paid in full") : "—"} />
        <StatTile label="Profit" value={unit.profit || 0} tone={!sold ? undefined : unit.profit < 0 ? "red" : "green"} closing
          note={sold ? "sale price − total cost" : "shows once the unit is booked"} />
      </div>

      <div className="two-col">
        <div className="card">
          <h3>What {unit.unitNumber} cost</h3>
          <CostSplit cost={unit} />
        </div>

        <div className="card">
          <h3>How it adds up</h3>
          {/* Own costs + its share of the common ones = total. The share is by area. */}
          <div className="sum-list">
            <div><span>Its own costs <span className="muted small">{plural(ownCosts.length, "entry", "entries")} tagged {unit.unitNumber}</span></span><b>{money(unit.ownCost)}</b></div>
            <div>
              <span>Share of the common costs <span className="muted small">{percent(unit.areaSqFt, project.totalAreaSqFt)} of the built area</span></span>
              <b>{money(unit.commonShare)}</b>
            </div>
            <div className="total"><span>Total cost</span><b>{money(unit.totalCost)}</b></div>
          </div>
          <p className="muted small" style={{ marginTop: 12, marginBottom: 0 }}>
            The common costs are the land, purchases and expenses for the whole project, and all wages.
            Each unit carries them by its size: {sqft(unit.areaSqFt)} of {sqft(project.totalAreaSqFt)}.
          </p>
        </div>
      </div>

      <h2 className="section-title">Its own costs</h2>
      {ownCosts.length === 0 ? (
        <div className="card">
          <EmptyState title="No costs for this unit alone" text={`Tag a purchase or expense with ${unit.unitNumber} when it was only for this unit, like its tiles or its POP work.`} />
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Date</th><th>What</th><th>Kind</th><th className="right">Amount (₹)</th></tr></thead>
            <tbody>
              {ownCosts.map((c) => (
                <tr key={c.key}>
                  <td className="nowrap">{showDate(c.date)}</td><td>{c.what}</td><td>{c.kind}</td><td className="right">{num(c.amount)}</td>
                </tr>
              ))}
              <tr className="total"><td colSpan="3">Total of its own costs</td><td className="right">{num(unit.ownCost)}</td></tr>
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <Modal title={"Edit " + unit.unitNumber} onClose={() => setEditing(false)}>
          <UnitForm projectId={unit.projectId} unit={unit} onCancel={() => setEditing(false)}
            onSaved={() => { setEditing(false); reload(); }}
            onDeleted={() => navigate(`/builder/projects/${unit.projectId}?tab=units`)} />
        </Modal>
      )}
    </>
  );
}
