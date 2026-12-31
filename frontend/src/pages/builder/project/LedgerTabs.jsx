import { Link, useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import { attendanceByDay } from "../../../lib/attendance.js";
import { num, plural, showDate } from "../../../lib/format.js";
import { clickableRow } from "../../../lib/rows.js";
import { inArea, isBuilder } from "../../../lib/session.js";
import Badge from "../../../components/Badge.jsx";
import { costFor } from "../../../components/CostFor.jsx";

// The Costs and Sales tabs of a project: its purchases, expenses, attendance and sales as ledger tables.
// Each one has a button to add to it; changing an entry is done on its own page.

export function PurchasesTab({ project, purchases }) {
  return (
    <LedgerTable
      rows={purchases} empty="No purchases yet."
      add={{ label: "Add purchase", to: inArea("/purchases?add=1&projectId=" + project.projectId) }}
      head={["Date", "Material", "For", "Quantity", "Rate (₹)", "Supplier", "Amount (₹)"]} numeric={[3, 4]}
      row={(p) => [showDate(p.purchaseDate), p.materialName, costFor(p), `${num(p.quantity)} ${p.measureUnit}`,
        p.rate == null ? <Badge text="Rate missing" colour="ochre" /> : num(p.rate), p.supplierName || "—"]}
      amount={(p) => p.amount} rowKey={(p) => p.purchaseId}
    />
  );
}

export function ExpensesTab({ project, expenses }) {
  return (
    <LedgerTable
      rows={expenses} empty="No expenses yet."
      add={{ label: "Add expense", to: inArea("/expenses?add=1&projectId=" + project.projectId) }}
      head={["Date", "Kind", "What for", "For", "Paid to", "Amount (₹)"]}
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
      row={(d) => [showDate(d.date), d.present, d.half, d.absent]}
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
        <table>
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
                  <td><Link className="row-link" to={page} onClick={(e) => e.stopPropagation()}>{s.unitNumber}</Link></td>
                  <td>{s.buyerName}</td><td className="nowrap">{showDate(s.saleDate)}</td>
                  <td><Badge text={s.unitStatus} /></td>
                  <td className="right">{num(s.salePrice)}</td><td className="right green-text">{num(s.received)}</td>
                  <td className={"right " + (s.balance > 0 ? "red-text" : "")}>{num(s.balance)}</td>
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

// A table of entries with an amount in the last column and a total row closed with a double rule.
// row(entry) gives the other cells; numeric lists the columns (by position) that are numbers.
function LedgerTable({ rows, head, row, amount, rowKey, empty, add, numeric = [] }) {
  const total = rows.reduce((t, r) => t + (amount(r) || 0), 0);
  const isNum = (i) => numeric.includes(i) || i === head.length - 1;
  return (
    <>
      <TabAction {...add} />
      <div className="table-wrap">
        <table>
          <thead><tr>{head.map((h, i) => <th key={i} className={isNum(i) ? "right" : ""}>{h}</th>)}</tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={head.length} className="empty">{empty}</td></tr>}
            {rows.map((r) => (
              <tr key={rowKey(r)}>
                {row(r).map((cell, i) => <td key={i} className={isNum(i) ? "right" : i === 0 ? "nowrap" : ""}>{cell}</td>)}
                <td className="right">{amount(r) == null ? "—" : num(amount(r))}</td>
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
    </>
  );
}
