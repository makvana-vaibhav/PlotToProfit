import { Link } from "react-router-dom";
import { Building2 } from "lucide-react";
import { isBuilder } from "../lib/session.js";
import EmptyState from "./EmptyState.jsx";

// Shown instead of a form that needs a project (a purchase, an expense, a sale) while there is none yet.
//   {projects.length === 0 ? <NeedProject /> : <ExpenseForm ... />}
export default function NeedProject() {
  return (
    <EmptyState icon={Building2} title="Start a project first"
      text={isBuilder() ? "Every cost and sale belongs to a project." : "Every cost and sale belongs to a project. The builder starts it."}
      action={isBuilder() && <Link className="btn" to="/builder/projects?add=1">Start a project</Link>} />
  );
}
