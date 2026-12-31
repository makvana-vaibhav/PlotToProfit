import { useState } from "react";
import { money, sqft, unitKind } from "../lib/format.js";
import { FLAT } from "./example.js";

const LOGINS = [
  { name: "You", role: "the builder", text: "Add land, buildings and sales. Yours is the only login that sees profit, or can delete anything." },
  { name: "Your accountant", role: "all your projects", text: "Enters bills, wages and buyers' payments, and keeps the approvals up to date. Never sees what you made." },
  { name: "Your supervisor", role: "one site, on a phone", text: "Marks attendance and the material that came. Never sees money." },
];

// One flat, as each login sees it. `sees`: how many of the three logins, from the first, are shown this line.
const LINES = [
  { name: "Kind", value: unitKind(FLAT), sees: 3 },
  { name: "Size", value: sqft(FLAT.areaSqFt), sees: 3 },
  { name: "Status", value: FLAT.status, sees: 3 },
  { name: "Sold for", value: money(FLAT.salePrice), sees: 2 },
  { name: "Received", value: money(FLAT.received), sees: 2 },
  { name: "Cost", value: money(FLAT.totalCost), sees: 2 },
  { name: "Profit", value: money(FLAT.profit), sees: 1 },
];

// "Can someone else enter the money without seeing my profit?": choose who is looking, and the lines that
// person doesn't get are covered up.
export default function PeopleSection() {
  const [who, setWho] = useState(1); // the accountant first: that is the question
  const hidden = LINES.filter((l) => who >= l.sees);
  return (
    <section id="people" className="lp-section lp-people" aria-labelledby="people-title">
      <div className="lp-wrap">
        <div className="lp-people-words">
          <h2 id="people-title">Let someone else enter the money, not see the profit</h2>
          <p>Everyone gets their own login and sees only what their work needs. Choose who is looking at flat&nbsp;{FLAT.unitNumber}.</p>
          <div role="group" aria-label="Who is looking">
            {LOGINS.map((l, i) => (
              <button key={l.name} type="button" aria-pressed={i === who} onClick={() => setWho(i)}>
                <b>{l.name}</b><small>{l.role}</small>
              </button>
            ))}
            <i style={{ "--who": who }} aria-hidden="true" />
          </div>
        </div>

        <div className="lp-record">
          <h3>{FLAT.unitNumber}<small>seen by {LOGINS[who].name.toLowerCase()}</small></h3>
          <dl>
            {LINES.map((line, i) => {
              const covered = who >= line.sees;
              return (
                <div key={line.name} className={(covered ? "covered" : "") + (line.name === "Profit" ? " profit" : "")} style={{ "--i": Math.max(0, i - 3) }}>
                  <dt>{line.name}</dt>
                  <dd>{covered ? <span className="visually-hidden">Not shown</span> : null}<span aria-hidden={covered}>{line.value}</span><i aria-hidden="true" /></dd>
                </div>
              );
            })}
          </dl>
          <p aria-live="polite">{LOGINS[who].text}{hidden.length > 0 && <span className="visually-hidden"> Not shown: {hidden.map((l) => l.name.toLowerCase()).join(", ")}.</span>}</p>
        </div>
      </div>
    </section>
  );
}
