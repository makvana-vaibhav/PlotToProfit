import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowDown } from "lucide-react";
import { getUser, homePath } from "../lib/session.js";
import Logo from "../components/Logo.jsx";
import Header, { SECTIONS } from "../landing/Header.jsx";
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

// S1 Landing page ("/"). Everyone sees it, logged in or not (DOCS/06_Rebuild_Plan.md, section 7).
// It asks one question, "How much did this flat make you?", and answers it while the page scrolls. Then each
// section is a working piece of the app that shows one thing it does.
// The main button opens the app for someone who is already logged in, otherwise it goes to Sign up
// with Log in beside it (and in the top bar and the footer).
// Every name and amount on the page is made up, in landing/example.js.
export default function Landing() {
  const user = getUser();
  const start = user
    ? { to: homePath(user.role), label: "Open PlotToProfit" }
    : { to: "/signup", label: "Create an account" };
  const top = user ? start : { to: "/login", label: "Log in" };

  // A link such as "/#cost" from somewhere else: the section exists only now, so go to it here
  useEffect(() => {
    if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
  }, []);

  return (
    <div className="lp on-sheet">
      <title>PlotToProfit: what every flat cost, and what it made</title>
      <a href="#main" className="skip-link">Skip to content</a>
      <Header top={top} />

      <main id="main" tabIndex={-1}>
        <Story>
          <h1 id="hero-title">How much did this flat make you?</h1>
          <p>
            PlotToProfit keeps a builder's land, floors, bills and buyers in one place, and works out what
            every flat, shop and row house cost and what it made.
          </p>
          <div className="lp-actions">
            <Link to={start.to} className="btn lp-btn lp-btn-white">{start.label}</Link>
            {!user && <Link to="/login" className="btn lp-btn lp-btn-outline">Log in</Link>}
          </div>
          <p className="lp-hint" aria-hidden="true"><ArrowDown size={18} />Scroll to build it and find out</p>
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
        <div className="lp-wrap">
          <Logo to="/" label="PlotToProfit home" />
          <p>A college project. Shivam Heights, its land, its flats, its buyers and every amount on this page are made up to show how it works.</p>
          <nav aria-label="Footer">
            {SECTIONS.map(([id, name]) => <a key={id} href={"#" + id}>{name}</a>)}
          </nav>
        </div>
      </footer>
    </div>
  );
}

// The last sheet of the set is still empty: a plot with its pegs and a building that has yet to be drawn.
function FinalCall({ start, user }) {
  return (
    <section className="lp-final" aria-labelledby="final-title">
      <div className="lp-wrap">
        <div>
          <h2 id="final-title">The next sheet is your plot</h2>
          <p>
            {user ? `You're logged in as ${user.fullName}. Pick up where you left off.`
              : "Sign up with your name, mobile number and email, and add the land you own now. Your records are private to you and to the people you give a login."}
          </p>
          <div className="lp-actions">
            <Link to={start.to} className="btn lp-btn lp-btn-white">{start.label}</Link>
            {!user && <Link to="/login" className="btn lp-btn lp-btn-outline">Log in</Link>}
          </div>
        </div>
        <svg className="lp-empty" viewBox="0 0 520 330" aria-hidden="true">
          <path className="dash" d="M150 250V70H370V250M150 160H370M150 205H370M150 115H370M260 70V250" />
          <path className="line" d="M20 251H500M80 251v18M440 251v18M80 290H440M75 295l10-10M435 295l10-10" />
          <path className="line" d="M80 251v-26M440 251v-26" />
          <path className="mark" d="M76 225h8v-9h-8ZM436 225h8v-9h-8Z" />
          <text x="260" y="316">Your plot</text>
        </svg>
      </div>
    </section>
  );
}
