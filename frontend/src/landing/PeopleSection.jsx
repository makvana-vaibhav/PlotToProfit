import { money, sqft, unitKind } from "../lib/format.js";
import { FLAT } from "./example.js";

const LOGINS = [
  { name: "You, the builder", text: "Add land, buildings and sales. Yours is the only login that sees profit, or can delete anything." },
  { name: "Your accountant", text: "Enters bills, wages and buyers' payments for all your projects, and keeps the approvals up to date." },
  { name: "Your site supervisor", text: "Marks attendance and the material that came, on one site, from a phone. Never sees money." },
];

// The same flat on each login. `sees`: how many of the three logins, from the left, are shown this line.
const LINES = [
  { name: "Kind", value: unitKind(FLAT), sees: 3 },
  { name: "Size", value: sqft(FLAT.areaSqFt), sees: 3 },
  { name: "Status", value: FLAT.status, sees: 3 },
  { name: "Sold for", value: money(FLAT.salePrice), sees: 2 },
  { name: "Received", value: money(FLAT.received), sees: 2 },
  { name: "Cost", value: money(FLAT.totalCost), sees: 2 },
  { name: "Profit", value: money(FLAT.profit), sees: 1 },
];

// "Can someone else enter the money?": one flat as each of the three logins sees it
export default function PeopleSection() {
  return (
    <section id="people" className="lp-section" aria-labelledby="people-title">
      <div className="lp-wrap">
        <div className="lp-head">
          <h2 id="people-title">Can someone else enter the money without seeing my profit?</h2>
          <p>Yes. Everyone gets their own login and sees only what their work needs. This is flat {FLAT.unitNumber} on all three.</p>
        </div>
        <table className="lp-sees">
          <caption className="visually-hidden">What each login sees of flat {FLAT.unitNumber}</caption>
          <thead>
            <tr>
              <th scope="col">{FLAT.unitNumber}</th>
              {LOGINS.map((l) => <th key={l.name} scope="col">{l.name}</th>)}
            </tr>
          </thead>
          <tbody>
            {LINES.map((line) => (
              <tr key={line.name} className={line.name === "Profit" ? "profit" : ""}>
                <th scope="row">{line.name}</th>
                {LOGINS.map((l, i) => (i < line.sees
                  ? <td key={l.name}>{line.value}</td>
                  : <td key={l.name} className="hidden"><span className="visually-hidden">Not shown</span></td>))}
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="lp-jobs">
          {LOGINS.map((l) => <div key={l.name}><dt>{l.name}</dt><dd>{l.text}</dd></div>)}
        </dl>
      </div>
    </section>
  );
}
