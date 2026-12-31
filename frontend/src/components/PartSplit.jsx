import { splitParts } from "../lib/building.js";
import { num, plural, sqft, tidy } from "../lib/format.js";

// How the shops and offices of a project do beside its flats and houses: what each part cost, what it sold
// for, at what price per sq ft, and its profit. Nothing is drawn when all the units are of one part.
//
//   <PartSplit units={units} profitLabel="Profit so far" />
//
// units: [{ unitType, status, areaSqFt, totalCost, salePrice, profit }]. Without profitLabel there is no profit
// column: the accountant doesn't get the profit from the API.
export default function PartSplit({ units, profitLabel }) {
  const parts = splitParts(units);
  if (parts.length === 0) return null;
  const rows = [...parts.map((p) => figures(p.name, p.units)), figures("Total", units)];

  return (
    <section className="card">
      <h3>Commercial and residential</h3>
      <div className="table-wrap"><table className="stack part-split">
        <thead><tr>
          <th>Part</th><th className="right">Area</th><th className="right">Cost (₹)</th><th className="right">Sales value (₹)</th>
          <th className="right">Sold per sq ft (₹)</th>{profitLabel && <th className="right">{profitLabel} (₹)</th>}
        </tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name} className={r.name === "Total" ? "total" : undefined}>
              <td className="t-main"><b>{r.name}</b><div className="muted small">{plural(r.count, "unit")}, {r.taken} booked or sold</div></td>
              <td className="right t-hide">{sqft(r.area)}</td>
              <td className="right" data-label="Cost">{num(tidy(r.cost))}</td>
              <td className={"right" + (profitLabel ? "" : " t-amount")} data-label={profitLabel ? "Sales" : undefined}>{num(tidy(r.sales))}</td>
              <td className="right t-hide">{r.soldArea > 0 ? num(Math.round(r.sales / r.soldArea)) : <span className="muted">—</span>}</td>
              {profitLabel && <td className={"right t-amount " + (r.profit < 0 ? "red-text" : r.profit > 0 ? "green-text" : "")}>{num(tidy(r.profit))}</td>}
            </tr>
          ))}
        </tbody>
      </table></div>
    </section>
  );
}

function figures(name, units) {
  const taken = units.filter((u) => u.status !== "Available");
  const sum = (list, pick) => list.reduce((t, u) => t + (pick(u) || 0), 0);
  return {
    name, count: units.length, taken: taken.length,
    area: sum(units, (u) => u.areaSqFt), cost: sum(units, (u) => u.totalCost),
    sales: sum(taken, (u) => u.salePrice), soldArea: sum(taken, (u) => u.areaSqFt), profit: sum(taken, (u) => u.profit)
  };
}
