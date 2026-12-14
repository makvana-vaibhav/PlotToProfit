import { money, plural } from "../../lib/format.js";
import Status from "../../components/Status.jsx";

// "Entered today" beside a supervisor's entry form: what was saved today, newest first,
// with the day's total on top. rows: [{ key, title, sub, amount }]; justAdded marks the newest.
// error: the message to show if today's entries could not be loaded.
export default function TodayList({ title, rows, empty, justAdded, error }) {
  if (!rows) return <div className="card"><h3>{title}</h3><Status loading={!error} error={error} /></div>;
  const total = rows.reduce((t, r) => t + r.amount, 0);
  return (
    <div className="card">
      <h3>{title}</h3>
      <div className="panel-total"><span className="muted">{plural(rows.length, "entry", "entries")}</span><b>{money(total)}</b></div>
      {rows.length === 0 && <p className="muted" style={{ marginTop: 12 }}>{empty}</p>}
      {rows.map((r) => (
        <div key={r.key} className={"list-item" + (r.key === justAdded ? " just-added" : "")}>
          <div><b>{r.title}</b><div className="muted small">{r.sub}</div></div>
          <b className="num">{money(r.amount)}</b>
        </div>
      ))}
    </div>
  );
}
