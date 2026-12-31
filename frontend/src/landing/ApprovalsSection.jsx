import { useState } from "react";
import { showDate, addDays, plural } from "../lib/format.js";

// Some of the app's list for a residential project in Gujarat (DOCS/06_Rebuild_Plan.md, M4), with made-up dates.
// back: when the office sent it back; again: when it was handed in once more. till: how long it is valid.
const APPROVALS = [
  { name: "NA permission", applied: "2025-12-08", approved: "2026-02-26" },
  { name: "Development permission", applied: "2026-02-10", back: "2026-04-14", again: "2026-05-06", approved: "2026-07-17" },
  { name: "RERA registration", applied: "2026-06-20", approved: "2026-08-24" },
  { name: "Fire NOC", applied: "2026-05-28", approved: "2026-07-20", till: "2027-07-19" },
  { name: "Environment clearance", applied: "2026-07-24", back: "2026-10-12", again: "2026-11-20", approved: "2027-02-08" },
  { name: "Electricity connection", applied: "2026-12-10", approved: "2027-03-02" },
  { name: "Lift licence", applied: "2027-04-12", approved: "2027-06-04" },
  { name: "BU permission", applied: "2027-07-01", approved: "2027-09-14" },
];
const FROM = "2025-12-01", TO = "2027-10-01", FIRST_DAY = 379; // 15 December 2026
const day = (date) => Math.round((new Date(date + "T00:00:00Z") - new Date(FROM + "T00:00:00Z")) / 86400000);
const LENGTH = day(TO);
const MONTHS = Array.from({ length: 22 }, (_, i) => new Date(Date.UTC(2025, 11 + i, 1)));
const short = (date) => date.toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" });

// How one approval stands on a day: [what to say, its kind, a few more words]
function stateOn(a, date) {
  const from = (start) => plural(day(date) - day(start), "day");
  if (date < a.applied) return ["Not applied yet", "none", ""];
  if (a.till && date > a.till) return ["Run out", "bad", `since ${showDate(a.till)}`];
  if (date >= a.approved) {
    const left = a.till ? day(a.till) - day(date) : Infinity;
    return left <= 60 ? ["Renew it", "warn", `${plural(left, "day")} left`] : ["Approved", "good", `on ${showDate(a.approved)}`];
  }
  if (a.back && date >= a.back && date < a.again) return ["Sent back", "bad", `${from(a.back)} ago`];
  return ["Waiting", "wait", from(a.back && date >= a.again ? a.again : a.applied)];
}

// "Which permissions am I waiting for?": the approvals of a project on one line of time. Pull the day along,
// and the sentence above says what is open on that day.
export default function ApprovalsSection() {
  const [at, setAt] = useState(FIRST_DAY);
  const date = addDays(FROM, at);
  const states = APPROVALS.map((a) => stateOn(a, date));
  const count = (kind) => states.filter((s) => s[1] === kind).length;
  const good = count("good") + count("warn"), wait = count("wait"), bad = count("bad"), warn = count("warn");

  return (
    <section id="approvals" className="lp-section lp-approvals" aria-labelledby="approvals-title">
      <div className="lp-wrap">
        <div className="lp-head">
          <h2 id="approvals-title">Which permissions are you still waiting for?</h2>
          <p>The app fills in this list when you start a project, with the names used in Gujarat. Each approval keeps its dates, its number and its papers. Pull the day along to see how it goes.</p>
        </div>

        <p className="lp-today" aria-live="polite">
          <b>{showDate(date)}</b>
          <span>{good} of {APPROVALS.length} approved{wait ? `, waiting for ${wait}` : ""}{bad ? `, ${bad} to put right` : ""}{warn ? `, ${warn} to renew` : ""}</span>
        </p>

        <div className="lp-time" style={{ "--at": at / LENGTH }}>
          <div className="lp-months" aria-hidden="true">
            {MONTHS.map((m, i) => <span key={i} className={m.getUTCMonth() === 0 ? "year" : ""}>{m.getUTCMonth() === 0 ? m.getUTCFullYear() : short(m)}</span>)}
          </div>
          <input type="range" name="day" aria-label="The day" min="0" max={LENGTH - 1} value={at} aria-valuetext={showDate(date)} onChange={(e) => setAt(Number(e.target.value))} />
          <ul>
            {APPROVALS.map((a, i) => (
              <li key={a.name} className={states[i][1]}>
                <span className="lp-approval"><b>{a.name}</b><small><em>{states[i][0]}</em> {states[i][2]}</small></span>
                <span className="lp-track" aria-hidden="true"><Bar from={a.applied} to={a.back || a.approved} kind="wait" date={date} />
                  {a.back && <Bar from={a.back} to={a.again} kind="bad" date={date} />}
                  {a.back && <Bar from={a.again} to={a.approved} kind="wait" date={date} />}
                  <Bar from={a.approved} to={a.till || TO} kind="good" date={date} />
                  {a.till && <Bar from={a.till} to={TO} kind="bad" date={date} />}</span>
              </li>
            ))}
          </ul>
          <div className="lp-now" aria-hidden="true"><i /></div>
        </div>
        <p className="lp-small">Example dates. The app reminds you before an approval runs out.</p>
      </div>
    </section>
  );
}

// One stretch of an approval. What lies after the chosen day is only an outline: it hasn't happened yet.
function Bar({ from, to, kind, date }) {
  const start = day(from), size = day(to) - start, done = Math.min(1, Math.max(0, (day(date) - start) / size));
  return (
    <i className={kind} style={{ left: (start / LENGTH) * 100 + "%", width: (size / LENGTH) * 100 + "%" }}>
      <i style={{ transform: `scaleX(${done})` }} />
    </i>
  );
}
