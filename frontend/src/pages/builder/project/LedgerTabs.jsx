import { Link, useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import { attendanceByDay } from "../../../lib/attendance.js";
import { num, plural, showDate } from "../../../lib/format.js";
import { clickableRow } from "../../../lib/rows.js";
import { inArea, isBuilder } from "../../../lib/session.js";
import Badge from "../../../components/Badge.jsx";
import MoreRows from "../../../components/MoreRows.jsx";
import { costFor } from "../../../components/CostFor.jsx";

// The Costs and Sales tabs of a project: its purchases, expenses, attendance and sales as tables.
// Each one has a button to add to it; changing an entry is done on its own page.

export function PurchasesTab({ project, purchases }) {
  return (
    <LedgerTable
      rows={purchases} empty="No purchases yet."
      add={{ label: "Add purchase", to: inArea("/purchases?add=1&projectId=" + project.projectId) }}
      head={["Date", "Material", "For", "Quantity", "Rate (₹)", "Supplier", "Amount (₹)"]} numeric={[3, 4]} main={1} hide={[4, 5]}
      row={(p) => [showDate(p.purchaseDate), p.materialName, costFor(p), `${num(p.quantity)} ${p.measureUnit}`,
        p.rate == null ? "—" : num(p.rate), p.supplierName || "—"]}
      amount={(p) => p.amount} rowKey={(p) => p.purchaseId}
    />
  );
}

export function ExpensesTab({ project, expenses }) {
  return (
    <LedgerTable
      rows={expenses} empty="No expenses yet."
      add={{ label: "Add expense", to: inArea("/expenses?add=1&projectId=" + project.projectId) }}
      head={["Date", "Kind", "What for", "For", "Paid to", "Amount (₹)"]} main={2} hide={[4]}
      row={(e) => [showDate(e.expenseDate), e.category, e.description, costFor(e), e.paidTo || "—"]}
      amount={(e) => e.amount} rowKey={(e) => e.expenseId}
    />
  );
}

// One line per day, newest first
export function AttendanceTab({ project, attendance }) {
  return (
    <LedgerTable
      rows={attendanceByDay(attendance)} empty="No attendance marked yet."
      add={{ label: isBuilder() ? "Mark attendance" : "Open attendance", to: inArea("/attendance?projectId=" + project.projectId) }}
      head={["Date", "Present", "Half day", "Absent", "Wages (₹)"]} numeric={[1, 2, 3]}
      row={(d) => [showDate(d.date), d.present, d.half, d.absent]} named={[1, 2, 3]}
      amount={(d) => d.wages} rowKey={(d) => d.date}
    />
  );
}

export function SalesTab({ project, sales }) {
  const navigate = useNavigate();
  return (
    <>
      {isBuilder() && project.unitCount > 0 && <TabAction label="Book a unit" to={"/builder/sales?add=1&projectId=" + project.projectId} />}
      <div className="table-wrap">
        <table className="stack">
          <thead><tr>
            <th>Unit</th><th>Buyer</th><th>Sale date</th><th>Status</th>
            <th className="right">Price (₹)</th><th className="right">Received (₹)</th><th className="right">Balance (₹)</th>
          </tr></thead>
          <tbody>
            {sales.length === 0 && <tr><td colSpan="7" className="empty">No units booked or sold yet.</td></tr>}
            {sales.map((s) => {
              const page = inArea("/sales/" + s.saleId);
              return (
                <tr key={s.saleId} {...clickableRow(() => navigate(page))} tabIndex={-1}>
                  <td className="t-main"><Link className="row-link" to={page} onClick={(e) => e.stopPropagation()}>{s.unitNumber}</Link></td>
                  <td>{s.buyerName}</td><td className="nowrap t-hide">{showDate(s.saleDate)}</td>
                  <td><Badge text={s.unitStatus} /></td>
                  <td className="right t-amount">{num(s.salePrice)}</td><td className="right green-text t-hide">{num(s.received)}</td>
                  <td data-label={s.balance > 0 ? "owes" : "balance"} className={"right t-side " + (s.balance > 0 ? "red-text" : "")}>{num(s.balance)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

const TabAction = ({ label, to }) => (
  <div className="tab-action"><Link className="btn btn-light btn-sm" to={to}><Plus size={15} aria-hidden="true" />{label}</Link></div>
);

// A table of entries with an amount in the last column and a total row.
// row(entry) gives the other cells; numeric lists the columns (by position) that are numbers.
// On a phone each entry is a small list item: main is the column that names it,
// hide the ones left out there, named the ones that keep their heading in front.
function LedgerTable({ rows, head, row, amount, rowKey, empty, add, numeric = [], main = 0, hide = [], named = [] }) {
  const total = rows.reduce((t, r) => t + (amount(r) || 0), 0);
  const isNum = (i) => numeric.includes(i) || i === head.length - 1;
  return (
    <>
      <TabAction {...add} />
      <div className="table-wrap">
        <table className="stack">
          <thead><tr>{head.map((h, i) => <th key={i} className={isNum(i) ? "right" : ""}>{h}</th>)}</tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={head.length} className="empty">{empty}</td></tr>}
            <MoreRows rows={rows} columns={head.length}>{(r) => (
              <tr key={rowKey(r)}>
                {row(r).map((cell, i) => <td key={i} data-label={named.includes(i) ? head[i] : undefined} className={(isNum(i) ? "right" : i === 0 ? "nowrap" : "") + (i === main ? " t-main" : "") + (hide.includes(i) ? " t-hide" : "")}>{cell}</td>)}
                {/* Material a supervisor received: the accountant still fills in the rate */}
                <td className={"right t-amount" + (amount(r) == null ? " no-sign" : "")}>{amount(r) == null ? <Badge text="Rate missing" colour="ochre" /> : num(amount(r))}</td>
              </tr>
            )}</MoreRows>
            {rows.length > 0 && (
              <tr className="total">
                <td colSpan={head.length - 1}>Total, {plural(rows.length, "entry", "entries")}</td>
                <td className="right t-amount">{num(total)}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
