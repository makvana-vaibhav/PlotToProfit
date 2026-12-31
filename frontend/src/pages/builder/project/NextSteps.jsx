import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import { plural, sqyd } from "../../../lib/format.js";

// The road from land to sale, shown on a new project until it has buildings, costs and a sale.
// One step is "now": the first one of buildings, costs and sales that is empty. Approvals take
// months, so they never hold the next step back; they only show how many have come.
export default function NextSteps({ project, hasCosts, hasSales }) {
  const page = "/builder/projects/" + project.projectId;
  const pid = project.projectId;
  const steps = [
    { name: "Land", done: true, text: `${sqyd(project.landAreaUsedSqYd)} of ${project.landName}` },
    {
      name: "Approvals", done: project.approvalsTotal > 0 && project.approvalsApproved === project.approvalsTotal,
      text: `${project.approvalsApproved} of ${project.approvalsTotal} approved`, action: "Update", to: page + "?tab=approvals", side: true
    },
    {
      name: "Buildings", done: project.unitCount > 0,
      text: project.unitCount > 0 ? `${plural(project.buildingCount, "building")}, ${plural(project.unitCount, "unit")}` : "Say how many floors, and what is on each",
      action: "Add a building", to: page + "/buildings/new"
    },
    { name: "Costs", done: hasCosts, text: hasCosts ? "Being recorded" : "Enter what you buy and pay for", action: "Add a purchase", to: `/builder/purchases?add=1&projectId=${pid}` },
    { name: "Sales", done: hasSales, text: hasSales ? "Started" : "Book a unit when a buyer comes", action: "Book a unit", to: `/builder/sales?add=1&projectId=${pid}` }
  ];
  const now = steps.find((s) => !s.done && !s.side);
  if (!now || project.status === "Completed") return null;

  return (
    <section className="card">
      <h3>Next: {now.action.toLowerCase()}</h3>
      <ol className="steps">
        {steps.map((s) => (
          <li key={s.name} className={s.done ? "done" : s === now ? "now" : ""} aria-current={s === now ? "step" : undefined}>
            <span className="step-mark" aria-hidden="true">{s.done && <Check size={15} />}</span>
            <div>
              <b>{s.name}{s.done && <span className="visually-hidden">, done</span>}</b>
              <span className="muted small">{s.text}</span>
              {s === now && <Link className="btn btn-sm" to={s.to}>{s.action}</Link>}
              {s.side && !s.done && <Link className="btn-link small" to={s.to}>{s.action}</Link>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
