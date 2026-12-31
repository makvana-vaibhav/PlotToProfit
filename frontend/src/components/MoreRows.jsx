import { useState } from "react";

const STEP = 50;

// The rows of a long table: the first 50, and under them a button for the next 50, so a list of
// hundreds of bills doesn't become a page without an end. Totals still count every row.
//
//   <MoreRows rows={expenses} columns={6}>{(e) => <tr key={e.expenseId}>…</tr>}</MoreRows>
export default function MoreRows({ rows, columns, children }) {
  const [shown, setShown] = useState(STEP);
  const left = rows.length - shown;
  return (
    <>
      {rows.slice(0, shown).map(children)}
      {left > 0 && (
        <tr className="more-rows">
          <td colSpan={columns}>
            <button type="button" className="btn btn-light btn-sm" onClick={() => setShown(shown + STEP)}>Show {Math.min(STEP, left)} more</button>
            <span className="muted small">{shown} of {rows.length} shown</span>
          </td>
        </tr>
      )}
    </>
  );
}
