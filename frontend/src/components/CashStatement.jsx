import { money } from "../lib/format.js";

// Every line of the cash statement, in the order it is read: first what adds, then what subtracts.
// field = the name in GET /reports/cash
export const CASH_LINES = [
  { sign: 1, field: "ownMoneyIn", label: "Your own money put in" },
  { sign: 1, field: "loansReceived", label: "Loans received" },
  { sign: 1, field: "buyerReceipts", label: "Received from buyers" },
  { sign: -1, field: "landPaid", label: "Land bought" },
  { sign: -1, field: "purchases", label: "Material bought" },
  { sign: -1, field: "expenses", label: "Expenses" },
  { sign: -1, field: "workerPayments", label: "Paid to workers" },
  { sign: -1, field: "loansRepaid", label: "Loans repaid" },
  { sign: -1, field: "loanInterest", label: "Loan interest" },
  { sign: -1, field: "ownMoneyOut", label: "Your own money taken out" }
];

// How the cash in hand is worked out, line by line, so nobody has to trust one number.
//
//   <CashStatement cash={cash} />     cash = the answer of GET /reports/cash
export default function CashStatement({ cash }) {
  const group = (sign) => CASH_LINES.filter((l) => l.sign === sign);
  const sum = (lines) => lines.reduce((t, l) => t + cash[l.field], 0);
  return (
    <div className="cash-statement">
      {[{ name: "Money that came in", sign: 1 }, { name: "Money that went out", sign: -1 }].map((g) => (
        <section key={g.sign}>
          <h4>{g.name}</h4>
          <div className="sum-list">
            {group(g.sign).map((l) => (
              <div key={l.field} className={cash[l.field] === 0 ? "nothing" : ""}><span>{l.label}</span><b>{money(cash[l.field])}</b></div>
            ))}
            <div className="subtotal"><span>{g.sign > 0 ? "Came in" : "Went out"}</span><b className={g.sign > 0 ? "green-text" : ""}>{money(sum(group(g.sign)))}</b></div>
          </div>
        </section>
      ))}
      <div className="sum-list closing">
        <div className="total"><span>Cash in hand <span className="muted small">came in − went out</span></span><b className={cash.cashInHand < 0 ? "red-text" : ""}>{money(cash.cashInHand)}</b></div>
      </div>
      <p className="muted small" style={{ margin: "12px 0 0" }}>This counts everything bought as paid for. If a supplier is still to be paid, you have that much more in hand.</p>
    </div>
  );
}
