import { Link, useNavigate } from "react-router-dom";
import { ChevronRight, LogOut, UserRound } from "lucide-react";
import { BUILDER_MENU } from "../../lib/menus.js";
import { clearSession } from "../../lib/session.js";

// What each page is for, shown under its name.
const TEXT = {
  "/builder/quotations": "Estimate cost and profit before a project starts",
  "/builder/purchases": "Material bought, with quantity and rate",
  "/builder/expenses": "Land charges, transport, contracts, bills",
  "/builder/materials": "Cement, bricks, sand… and how each is measured",
  "/builder/attendance": "Mark the workers of a project for a day",
  "/builder/wages": "Earned, paid and balance; pay a worker",
  "/builder/reports": "Cost, profit, materials and dues; print or export",
  "/builder/users": "Supervisor logins and their projects"
};

// The "More" tab on a phone or tablet: every page that has no bottom tab of its own.
// On a computer all of these are in the side menu, so only the phone tabs link here.
export default function More() {
  const navigate = useNavigate();
  const tabs = BUILDER_MENU.tabs.map((t) => t.to);
  const groups = BUILDER_MENU.groups
    .filter((g) => g.name)
    .map((g) => ({ ...g, links: g.links.filter((l) => !tabs.includes(l.to)) }))
    .filter((g) => g.links.length > 0);

  function logout() {
    clearSession();
    navigate("/login");
  }

  return (
    <>
      <div className="page-head"><h1>More</h1></div>

      {[...groups, { name: "You", links: [{ label: "My profile", icon: UserRound, to: "/profile" }] }].map((group) => (
        <section key={group.name} className="menu-group">
          <h2>{group.name}</h2>
          <div className="menu-list">
            {group.links.map((link) => (
              <Link key={link.to} to={link.to}>
                <span className="icon-tile"><link.icon size={20} aria-hidden="true" /></span>
                <div><b>{link.label}</b><span className="muted small">{TEXT[link.to] || "Name, mobile and password"}</span></div>
                <ChevronRight className="chevron" size={18} aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>
      ))}

      <button className="btn btn-danger" onClick={logout}><LogOut size={16} aria-hidden="true" />Log out</button>
    </>
  );
}
