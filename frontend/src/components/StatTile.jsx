import { tidy } from "../lib/format.js";
import Money from "./Money.jsx";

// One figure in a .kpis row: a label, the amount, and a short note under it.
//   tone    - "green" (profit, received) or "red" (dues, loss)
//   lead    - the figure the page is about: bigger, and the first in the row
//   count   - show a plain number instead of rupees
//
//   <div className="kpis"><StatTile lead label="Profit on units sold" value={450000} tone="green" countUp /> ... </div>
export default function StatTile({ label, value, count, note, tone, lead, countUp }) {
  return (
    <div className={"kpi" + (lead ? " lead" : "")}>
      <div className="label">{label}</div>
      <div className={"value" + (tone ? ` ${tone}-text` : "")}>
        {count !== undefined ? count : <Money value={tidy(value)} countUp={countUp} />}
      </div>
      {note && <div className="note">{note}</div>}
    </div>
  );
}
