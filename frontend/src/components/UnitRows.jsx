import { Plus, X } from "lucide-react";
import { changeKind, newRow } from "../lib/building.js";
import ConfigurationInput from "./ConfigurationInput.jsx";

// The lines of the layout builder: "2 × Flat, 3BHK, 1,400 sq ft each, asking ₹52,00,000".
// One line is one kind of unit. Used for each floor of a building, and for row houses.
//   rows     - the lines (see lib/building.js)
//   kinds    - what can be picked, e.g. ["Flat", "Shop", "Office"]; with one kind there is nothing to pick
//   idPrefix - starts the id of every box, so the page can put the cursor in the one to fix ("f1-0-count")
export default function UnitRows({ rows, kinds, idPrefix, onChange }) {
  const change = (i, values) => onChange(rows.map((r, n) => (n === i ? { ...r, ...values } : r)));

  return (
    <div className="unit-rows">
      {rows.map((r, i) => {
        const id = (name) => `${idPrefix}-${i}-${name}`;
        return (
          <div key={i} className={"unit-row" + (kinds.length === 1 ? " one-kind" : "")}>
            <label className="how-many"><span>How many</span>
              <input id={id("count")} name={id("count")} inputMode="numeric" value={r.count} autoComplete="off" onChange={(e) => change(i, { count: e.target.value })} />
            </label>
            {kinds.length > 1 && (
              <label><span>Kind</span>
                <select id={id("kind")} name={id("kind")} value={r.unitType} onChange={(e) => change(i, changeKind(r, e.target.value))}>
                  {kinds.map((k) => <option key={k}>{k}</option>)}
                </select>
              </label>
            )}
            <label><span>Configuration</span>
              <ConfigurationInput id={id("configuration")} unitType={r.unitType} value={r.configuration} placeholder="Optional…"
                onChange={(e) => change(i, { configuration: e.target.value })} />
            </label>
            <label><span>Area (sq ft)</span>
              <input id={id("area")} name={id("area")} inputMode="decimal" value={r.areaSqFt} autoComplete="off" onChange={(e) => change(i, { areaSqFt: e.target.value })} />
            </label>
            <label><span>Asking price (₹)</span>
              <input id={id("price")} name={id("price")} inputMode="decimal" value={r.askingPrice} placeholder="Optional…" autoComplete="off" onChange={(e) => change(i, { askingPrice: e.target.value })} />
            </label>
            {/* A single line of row houses can't be removed: there would be nothing to fill in */}
            {(kinds.length > 1 || rows.length > 1)
              ? <button type="button" className="icon-btn" onClick={() => onChange(rows.filter((_, n) => n !== i))} aria-label={`Remove line ${i + 1}`} title="Remove"><X size={18} aria-hidden="true" /></button>
              : <span />}
          </div>
        );
      })}
      <button type="button" className="btn-link small with-icon" onClick={() => onChange([...rows, newRow(rows.at(-1)?.unitType || kinds[0])])}>
        <Plus size={15} aria-hidden="true" />{rows.length ? "Another kind or size" : "Add units here"}
      </button>
    </div>
  );
}
