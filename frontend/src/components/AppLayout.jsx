import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import { clearSession, getUser } from "../lib/session.js";
import { useGlide } from "../lib/useGlide.js";
import Logo from "./Logo.jsx";

// Is this URL on the link's page or below it? "/builder/projects/5" is inside "/builder/projects".
// With end: true only the exact URL counts (otherwise "/builder" would match every builder page).
function isInside(path, to, end) {
  return end ? path === to : path === to || path.startsWith(to + "/");
}
const isActive = (path, link) => isInside(path, link.to, link.end) || link.also?.some((to) => isInside(path, to));

// The frame around every page, for every role. "menu" comes from lib/menus.js.
//
// - Computers: a menu down the left side, in groups, with the user and "Log out" at the bottom.
//   The page is a white sheet beside it; the open page's name sits on a white tab that is joined to
//   the sheet, and the tab slides to the next page.
// - Phones and tablets: a top bar with the logo and the avatar, and the menu as tab buttons
//   at the bottom of the screen, where the thumb can reach them.
//
// Both menus are always in the page; styles.css shows the one that fits the screen width.
export default function AppLayout({ menu }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const user = getUser();
  // Under the name: a supervisor's project, or the role of the others
  const subtitle = user.role === "Supervisor" ? user.projectName : user.role;

  // Puts the white tab behind the open page's link, and keeps that link in view in a low window.
  // The profile has no link in the menu, so then there is no tab.
  const nav = useGlide((tab, link) => {
    const inMenu = link?.classList.contains("nav-link");
    tab.style.opacity = inMenu ? 1 : 0;
    if (inMenu) tab.style.transform = `translateY(${link.offsetTop}px)`;
  });
  const openTab = menu.tabs.findIndex((tab) => isActive(pathname, tab));

  function logout() {
    clearSession();
    navigate("/login");
  }

  return (
    <div className="app">
      {/* For keyboard users: the first Tab press shows this link, which jumps past the menu */}
      <a href="#main" className="skip-link">Skip to content</a>

      {/* Side menu (computers) */}
      <nav className="side-nav" aria-label="Main" ref={nav}>
        <span className="glide nav-tab" aria-hidden="true" />
        <Logo to={menu.home} label="PlotToProfit home" />
        {menu.groups.map((group, i) => (
          <div className="nav-group" key={i}>
            {group.name && <span className="nav-group-name">{group.name}</span>}
            {group.links.map((link) => {
              const active = isActive(pathname, link);
              return (
                <Link key={link.to} to={link.to} className={"nav-link" + (active ? " active" : "")} aria-current={active ? "page" : undefined}>
                  <link.icon size={18} aria-hidden="true" />
                  {link.label}
                </Link>
              );
            })}
          </div>
        ))}
        <div className="side-foot">
          <Link to={menu.profile} className={"user-chip" + (pathname === menu.profile ? " active" : "")} aria-label="My profile" aria-current={pathname === menu.profile ? "page" : undefined}>
            <span className="avatar" aria-hidden="true">{user.fullName[0]}</span>
            <span className="who">{user.fullName}<span>{subtitle}</span></span>
          </Link>
          <button className="icon-btn" onClick={logout} aria-label="Log out" title="Log out">
            <LogOut size={18} aria-hidden="true" />
          </button>
        </div>
      </nav>

      <div className="work">
        {/* Top bar (phones and tablets) */}
        <header className="top-bar">
          <Logo to={menu.home} label="PlotToProfit home" />
          <span className="spacer" />
          <Link to={menu.profile} className="user-chip" aria-label="My profile">
            <span className="avatar" aria-hidden="true">{user.fullName[0]}</span>
          </Link>
        </header>

        <main className="page" id="main" tabIndex={-1}>
          <Outlet />
        </main>
      </div>

      {/* Bottom tabs (phones and tablets) */}
      <nav className="bottom-tabs" aria-label="Main" style={{ "--of": menu.tabs.length, "--at": openTab }}>
        {openTab >= 0 && <span className="glide" aria-hidden="true" />}
        {menu.tabs.map((tab) => {
          const active = isActive(pathname, tab);
          return (
            <Link key={tab.to} to={tab.to} className={active ? "active" : ""} aria-current={active ? "page" : undefined}>
              <tab.icon size={22} aria-hidden="true" />
              {tab.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
