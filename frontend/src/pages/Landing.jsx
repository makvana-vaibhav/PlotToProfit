import { Link } from "react-router-dom";
import { getUser, homePath } from "../lib/session.js";
import Logo from "../components/Logo.jsx";
import Story from "../landing/Story.jsx";
import LandSection from "../landing/LandSection.jsx";
import FloorsSection from "../landing/FloorsSection.jsx";
import ModelSection from "../landing/ModelSection.jsx";
import ApprovalsSection from "../landing/ApprovalsSection.jsx";
import PeopleSection from "../landing/PeopleSection.jsx";
import CostSection from "../landing/CostSection.jsx";
// The landing page has its own styles. They load with this page only, so the app
// itself does not get any bigger. Every class starts with "lp-".
import "../landing/landing.css";

// The sections under the story. Each one is a question a builder asks, answered by a working piece of the app.
const SECTIONS = [["land", "Land"], ["floors", "Floors"], ["model", "3D and blueprint"], ["approvals", "Approvals"], ["people", "Logins"], ["cost", "Cost"]];

// S1 Landing page ("/"). Everyone sees it, logged in or not (DOCS/06_Rebuild_Plan.md, section 7).
// The main button opens the app for someone who is already logged in, otherwise it goes to Sign up
// with Log in beside it (and in the top bar and the footer).
// Every name and amount on the page is made up, in landing/example.js.
export default function Landing() {
  const user = getUser();
  const start = user
    ? { to: homePath(user.role), label: "Open PlotToProfit" }
    : { to: "/signup", label: "Create an account" };
  const top = user ? start : { to: "/login", label: "Log in" };

  return (
    <div className="lp">
      <title>PlotToProfit: what every unit cost, and what it made</title>
      <a href="#main" className="skip-link">Skip to content</a>

      <header className="lp-top">
        <Logo to="/" label="PlotToProfit home" />
        <nav className="lp-nav" aria-label="On this page">
          {SECTIONS.map(([id, name]) => <a key={id} href={"#" + id}>{name}</a>)}
        </nav>
        <Link to={top.to} className="btn btn-light lp-top-btn">{top.label}</Link>
      </header>

      <main id="main" tabIndex={-1}>
        <Story>
          <h1 id="hero-title">From an empty plot to the profit on every unit</h1>
          <p className="lp-lead">
            PlotToProfit keeps a builder's land, papers, floors, bills and sales in one place, and works
            out what each flat, shop or row house cost and what it made.
          </p>
          <div className="lp-actions">
            <Link to={start.to} className="btn lp-btn">{start.label}</Link>
            {!user && <Link to="/login" className="btn btn-light lp-btn">Log in</Link>}
          </div>
          <p className="lp-hint" aria-hidden="true">Scroll, and build it</p>
        </Story>

        <LandSection />
        <FloorsSection />
        <ModelSection />
        <ApprovalsSection />
        <PeopleSection />
        <CostSection />
        <FinalCall start={start} user={user} />
      </main>

      <footer className="lp-foot">
        <div className="lp-wrap lp-foot-grid">
          <div>
            <Logo to="/" label="PlotToProfit home" />
            <p>What every unit cost, and what it made.</p>
          </div>
          <p>PlotToProfit is a college project. Shivam Heights, its land, its flats and every amount on this page are made up to show how it works.</p>
          <nav className="lp-foot-links" aria-label="Footer">
            {SECTIONS.map(([id, name]) => <a key={id} href={"#" + id}>{name}</a>)}
            <Link to={top.to}>{top.label}</Link>
            {top !== start && <Link to={start.to}>{start.label}</Link>}
          </nav>
        </div>
      </footer>
    </div>
  );
}

function FinalCall({ start, user }) {
  return (
    <section className="lp-final" aria-labelledby="final-title">
      <div className="lp-wrap">
        <h2 id="final-title">Start with the land you own now</h2>
        {user ? (
          <p className="lp-lead">You're logged in as {user.fullName}. Pick up where you left off.</p>
        ) : (
          <p className="lp-lead">
            Create an account with your name, mobile number and email, and add your first plot. Your records are
            private to you, and to the people you give a login.
          </p>
        )}
        <div className="lp-actions">
          <Link to={start.to} className="btn lp-btn">{start.label}</Link>
          {!user && <Link to="/login" className="btn lp-btn lp-btn-outline">Log in</Link>}
        </div>
      </div>
    </section>
  );
}
