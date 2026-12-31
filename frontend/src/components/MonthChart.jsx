import { useState } from "react";
import { inWords, money, tidy } from "../lib/format.js";

const NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

// Amounts added up per month, for the last 12 months: one column a month. Pointing at a column (or
// tapping it, or reaching it with Tab) reads that month out above the chart; else it is this month.
//
//   <MonthChart entries={[{ date: "2026-12-08", amount: 56000 }]} />
export default function MonthChart({ entries }) {
  const months = lastMonths(12).map((m) => ({ ...m, total: entries.reduce((t, e) => (e.date.startsWith(m.key) ? t + e.amount : t), 0) }));
  const [picked, setPicked] = useState(months.length - 1);
  const largest = Math.max(...months.map((m) => m.total), 1);
  const month = months[picked];

  return (
    <div className="month-chart">
      <div className="read" aria-live="polite">
        <span className="muted">{LONG[month.month]} {month.year}</span>
        <b title={money(month.total)}>{money(tidy(month.total))}</b>
      </div>
      <div className="plot">
        {months.map((m, i) => (
          <button key={m.key} type="button" aria-pressed={i === picked} aria-label={`${LONG[m.month]} ${m.year}: ${inWords(m.total) || money(m.total)}`}
            onPointerEnter={() => setPicked(i)} onFocus={() => setPicked(i)} onClick={() => setPicked(i)} style={{ "--i": i }}>
            <i style={{ height: `${(m.total / largest) * 100}%` }} />
          </button>
        ))}
      </div>
      <div className="months" aria-hidden="true">{months.map((m, i) => <span key={m.key} className={i === picked ? "now" : ""}>{NAMES[m.month]}</span>)}</div>
    </div>
  );
}

// The last n months, oldest first: { key: "2026-12", month: 11, year: 2026 }
function lastMonths(n) {
  const now = new Date();
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (n - 1 - i), 1);
    return { key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, month: d.getMonth(), year: d.getFullYear() };
  });
}
