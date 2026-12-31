import { money, tidy } from "../lib/format.js";

// Parts of a total as bars under each other, biggest first, each with its amount.
// With more than "most" parts the small ones are added up in one last line. That line has no bar:
// it is many things together, and its bar would make the real ones look small.
//
//   <RankBars rows={purchases} name={(p) => p.materialName} value={(p) => p.amount} />
export default function RankBars({ rows, name, value, most = 8, one }) {
  const sums = new Map();
  for (const row of rows) sums.set(name(row), (sums.get(name(row)) || 0) + (value(row) || 0));
  let parts = [...sums.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  if (parts.length > most) {
    const rest = parts.slice(most - 1);
    parts = [...parts.slice(0, most - 1), [`${rest.length} others`, rest.reduce((t, [, v]) => t + v, 0), "together"]];
  }
  if (parts.length === 0) return null;
  const largest = parts[0][1];

  return (
    <ul className={"rank" + (one ? " one" : "")}>
      {parts.map(([label, v, together]) => (
        <li key={label}><span>{label}</span>{together ? <span /> : <i style={{ width: `${(v / largest) * 100}%` }} aria-hidden="true" />}<b>{money(tidy(v))}</b></li>
      ))}
    </ul>
  );
}
