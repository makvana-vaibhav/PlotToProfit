import { Link, useNavigate } from "react-router-dom";
import { ChevronRight, LogOut, UserRound } from "lucide-react";
import { menuFor } from "../../lib/menus.js";
import { clearSession, getUser } from "../../lib/session.js";

// The "More" tab on a phone or tablet (builder and accountant): every page that has no bottom tab of its own.
// On a computer all of these are in the side menu, so only the phone tabs link here.
export default function More() {
  const navigate = useNavigate();
  const menu = menuFor(getUser().role);
  const tabs = menu.tabs.map((t) => t.to);
  const groups = menu.groups
    .map((g) => ({ name: g.name || "Planning", links: g.links.filter((l) => !tabs.includes(l.to)) }))
    .filter((g) => g.links.length > 0);

  function logout() {
    clearSession();
    navigate("/login");
  }

  return (
    <>
      <div className="page-head"><h1>More</h1></div>

      {[...groups, { name: "You", links: [{ label: "My profile", icon: UserRound, to: "/profile", text: "Name, mobile, email and password" }] }].map((group) => (
        <section key={group.name} className="menu-group">
          <h2>{group.name}</h2>
          <div className="menu-list">
            {group.links.map((link) => (
              <Link key={link.to} to={link.to}>
                <span className="icon-tile"><link.icon size={20} aria-hidden="true" /></span>
                <div><b>{link.label}</b><span className="muted small">{link.text}</span></div>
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
