import { Link } from "react-router-dom";
import { profitName, SO_FAR_NOTE, stillBuilding } from "../../../lib/costs.js";
import { inWords, money, plural, sqft, sqyd, tidy } from "../../../lib/format.js";
import { inArea, isBuilder } from "../../../lib/session.js";
import BlueprintCard from "../../../components/BlueprintCard.jsx";
import CostSplit from "../../../components/CostSplit.jsx";
import PartSplit from "../../../components/PartSplit.jsx";
import StatTile from "../../../components/StatTile.jsx";
import NextSteps from "./NextSteps.jsx";

// The first tab of a project: what it cost, what it sold for and, for the builder, the profit.
// A new project shows its next step first.
export default function Overview({ data }) {
  const { project, cost, buildings, units, purchases, expenses, attendance, sales } = data;
  const builder = isBuilder();
  const sum = (pick) => sales.reduce((t, s) => t + pick(s), 0);
  const salesValue = sum((s) => s.salePrice), received = sum((s) => s.received), owed = sum((s) => s.balance);
  const hasCosts = purchases.length + expenses.length + attendance.length > 0;

  return (
    <>
      {builder && <NextSteps project={project} hasCosts={hasCosts} hasSales={sales.length > 0} />}

      <div className="kpis">
        {builder ? (
          <StatTile label={profitName([project], "Profit on units sold")} value={cost.profit} tone={cost.profit < 0 ? "red" : "green"} lead
            note={stillBuilding(project) ? SO_FAR_NOTE : `sale price − cost of those units (${money(tidy(cost.costOfUnitsSold))})`} />
        ) : (
          <StatTile label="Buyers still owe" value={owed} tone={owed > 0 ? "red" : undefined} lead note={plural(sales.filter((s) => s.balance > 0).length, "buyer")} />
        )}
        <StatTile label="Total cost" value={cost.totalCost}
          note={cost.costPerSqFt ? `${money(Math.round(cost.costPerSqFt))} per sq ft built` : inWords(cost.totalCost) || "land and everything after it"} />
        <StatTile label="Sales value" value={salesValue} note={`${plural(sales.length, "unit")} booked or sold`} />
        <StatTile label="Received" value={received} tone="green" note={owed > 0 ? `${money(owed)} still to come` : "nothing due from buyers"} />
      </div>

      {buildings.length > 0 && <BlueprintCard name={project.projectName} to="?tab=3d" buildings={buildings} units={units} />}

      <PartSplit units={units} profitLabel={builder && profitName([project])} />

      <div className="two-col">
        <div className="card">
          <h3>What the project cost <span className="muted small">{inWords(cost.totalCost)}</span></h3>
          <CostSplit cost={cost} />
          <p className="muted small" style={{ marginTop: 12, marginBottom: 0 }}>
            Each unit carries its own costs, a share of its building's and a share of the project's, by its size.
          </p>
        </div>
        <div className="card">
          <h3>About it</h3>
          <div className="details">
            <div><span>Land</span><Link className="btn-link" to={inArea("/lands/" + project.landId)}>{project.landName}</Link></div>
            <div><span>Land used</span>{sqyd(project.landAreaUsedSqYd)} of {sqyd(project.landAreaSqYd)}</div>
            <div><span>Its land cost</span>{money(project.landCost)}</div>
            <div><span>Buildings</span>{project.buildingCount}</div>
            <div><span>Units</span>{project.unitCount}{project.unitCount > 0 && `, ${project.availableCount} to sell`}</div>
            <div><span>Built area</span>{sqft(project.totalAreaSqFt)}</div>
            <div><span>Approvals</span><Link className="btn-link" to="?tab=approvals">{project.approvalsApproved} of {project.approvalsTotal} approved</Link></div>
          </div>
        </div>
      </div>
    </>
  );
}
