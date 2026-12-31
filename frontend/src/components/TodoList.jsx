import { Link } from "react-router-dom";
import { ChevronRight, CircleAlert, CircleCheck, FileClock, Hourglass } from "lucide-react";
import { expiryFlag } from "../lib/approvals.js";
import { plural } from "../lib/format.js";
import { inArea } from "../lib/session.js";

// What needs doing, one line each: an icon, what it is, and a link to where it is done.
//   items: [{ icon, title, text, to, urgent }]   urgent = drawn in red
export default function TodoList({ items, done }) {
  if (items.length === 0) return <p className="all-done"><CircleCheck size={18} aria-hidden="true" />{done}</p>;
  return items.map((item) => (
    <Link key={item.title} to={item.to} className="list-item todo">
      <span className={"icon-tile small-tile" + (item.urgent ? " urgent" : "")}><item.icon size={17} aria-hidden="true" /></span>
      <div><b>{item.title}</b><div className="muted small">{item.text}</div></div>
      <ChevronRight className="chevron" size={17} aria-hidden="true" />
    </Link>
  ));
}

// The lines the builder's dashboard and the accountant's home both have.
export function officeTodos({ waitingRates, approvals }) {
  const runningOut = approvals.filter(expiryFlag);
  const applied = approvals.filter((a) => a.status === "Applied");
  // The same approval can wait in two projects, so each name is said once
  const names = (list) => {
    const all = [...new Set(list.map((a) => a.approvalName))];
    return all.slice(0, 2).join(", ") + (all.length > 2 ? ` and ${all.length - 2} more` : "");
  };
  return [
    waitingRates.length > 0 && {
      icon: FileClock, title: `${plural(waitingRates.length, "purchase")} ${waitingRates.length === 1 ? "needs" : "need"} a rate`,
      text: "Fill it in from the bill", to: inArea("/purchases?needsRate=true")
    },
    runningOut.length > 0 && {
      icon: CircleAlert, urgent: true, title: `${plural(runningOut.length, "approval")} running out`, text: names(runningOut), to: inArea("/approvals?show=expiring")
    },
    applied.length > 0 && {
      icon: Hourglass, title: `${plural(applied.length, "approval")} waiting for an answer`, text: names(applied), to: inArea("/approvals?show=applied")
    }
  ].filter(Boolean);
}
