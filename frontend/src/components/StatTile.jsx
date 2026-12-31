import { tidy } from "../lib/format.js";
import Money from "./Money.jsx";

// One figure in a .kpis strip: a label, the amount, and a short note under it.
//   tone    - "green" (profit, received) or "red" (dues, loss)
//   closing - the figure the page is about: drawn with a double rule under it, like a ledger total
//   count   - show a plain number instead of rupees
//
//   <div className="kpis"><StatTile label="Profit on units sold" value={450000} tone="green" closing countUp /></div>
export default function StatTile({ label, icon: Icon, value, count, note, tone, closing, countUp }) {
  return (
    <div className={"kpi" + (closing ? " closing" : "")}>
      <div className="label">{Icon && <Icon size={16} aria-hidden="true" />}{label}</div>
      <div className={"value" + (tone ? ` ${tone}-text` : "")}>
        {count !== undefined ? count : <Money value={tidy(value)} countUp={countUp} />}
      </div>
      {note && <div className="note">{note}</div>}
    </div>
  );
}
