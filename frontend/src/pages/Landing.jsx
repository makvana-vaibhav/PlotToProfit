import { Link } from "react-router-dom";
import { getUser, homePath } from "../lib/session.js";
import Logo from "../components/Logo.jsx";
import PlotStory from "../landing/PlotStory.jsx";
import { BuilderScreen, SupervisorScreen } from "../landing/Mockups.jsx";
// The landing page has its own styles. They load with this page only, so the app
// itself does not get any bigger. Every class starts with "lp-".
import "../landing/landing.css";

// S1 Landing page ("/"). Everyone sees it, logged in or not (DOCS/04_Build_Plan.md section 9).
// The main button opens the app for someone who is already logged in, otherwise it goes to Sign up
// with Log in beside it (and in the top bar and the footer).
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
          <a href="#problem">The problem</a>
          <a href="#how">How it works</a>
          <a href="#people">Who uses it</a>
        </nav>
        <Link to={top.to} className="btn lp-top-btn">{top.label}</Link>
      </header>

      <main id="main" tabIndex={-1}>
        <section className="lp-hero" aria-labelledby="hero-title">
          <div className="lp-hero-copy">
            <h1 id="hero-title">From an empty plot to the profit on every unit</h1>
            <p className="lp-lead">
              PlotToProfit is the register for builders of row houses, flats and shops. Record the land,
              every bag of cement and every day's wages as you go. When a unit sells, you see what it
              cost and what it made.
            </p>
            <div className="lp-actions">
              <Link to={start.to} className="btn lp-btn">{start.label}</Link>
              {!user && <Link to="/login" className="btn btn-light lp-btn">Log in</Link>}
              <a href="#how" className="lp-link">See how it works</a>
            </div>
          </div>
          <PlotStory />
        </section>

        <Problem />
        <HowItWorks />
        <People />
        <FinalCall start={start} user={user} />
      </main>

      <Footer start={start} top={top} />
    </div>
  );
}

// ---------- The problem: a paper register that can't answer the question ----------

const REGISTER = [
  { date: "02-06", what: "Bricks, 1,50,000", amount: "13,50,000" },
  { date: "03-06", what: "Sand, 120 brass", amount: "5,40,000" },
  { date: "08-06", what: "Wages, week 1", amount: "38,600", struck: true },
  { date: "08-06", what: "Wages, week 1 (again)", amount: "41,200" },
  { date: "12-06", what: "Steel, 40,000 kg", amount: "26,00,000" },
  { date: "15-06", what: "Ramesh, POP, RH-07?", amount: "45,000" },
];

function Problem() {
  return (
    <section id="problem" className="lp-section lp-problem" aria-labelledby="problem-title">
      <div className="lp-wrap lp-split">
        <div>
          <h2 id="problem-title">Today it lives in a register and three Excel sheets</h2>
          <p className="lp-lead">
            The land, the cement and the wages are paid for the whole project, not for one house.
            So when RH-07 sells for ₹16,00,000, nobody can say what it cost, or whether the price was
            a good one.
          </p>
          <ul className="lp-points">
            <li>Bills are in one book, wages in another, buyers' payments in a third.</li>
            <li>Common costs are never shared out fairly between big units and small ones.</li>
            <li>The profit is known at the end of the project, if at all.</li>
          </ul>
        </div>
        <figure className="lp-register">
          <table aria-label="A page from a site register">
            <tbody>
              {REGISTER.map((r) => (
                <tr key={r.what} className={r.struck ? "is-struck" : ""}>
                  <td>{r.date}</td>
                  <td>{r.what}</td>
                  <td>{r.amount}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <figcaption><span>RH-07 cost</span> <b>= ?</b></figcaption>
        </figure>
      </div>
    </section>
  );
}

// ---------- How it works: the five steps, then the cost rule worked out for RH-07 ----------

const STEPS = [
  { title: "Land", who: "Builder", text: "Add the project with the plot's price and charges: registration, stamp duty, NA conversion." },
  { title: "Units", who: "Builder", text: "Add RH-01 to RH-20 in one go, each with its size in square feet." },
  { title: "Materials and workers", who: "Supervisor", text: "Log purchases, expenses and attendance at the site, for the whole project or for one unit." },
  { title: "Sale", who: "Builder", text: "Book a unit for a buyer and record each payment. The balance works itself out." },
  { title: "Profit", who: "Worked out", text: "Every unit's cost and profit, always up to date. Nothing is typed in twice." },
];

function HowItWorks() {
  return (
    <section id="how" className="lp-section" aria-labelledby="how-title">
      <div className="lp-wrap">
        <h2 id="how-title">How it works</h2>
        <p className="lp-lead">Five steps, in the order a project really goes.</p>
        <ol className="lp-steps">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <span className="lp-step-num">{i + 1}</span>
              <h3>{s.title}</h3>
              <span className="lp-step-who">{s.who}</span>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>

        <div className="lp-split lp-rule">
          <div>
            <h3 className="lp-h3">How a unit's cost is worked out</h3>
            <p>
              A unit carries its own bills, plus a share of everything spent on the whole project: the
              land, common purchases and expenses, and all wages. The share follows its size, so a
              1,000 sq ft house carries twice what a 500 sq ft shop does.
            </p>
            <p className="lp-muted">
              Wages count once, from attendance. Paying a worker only settles what they are owed, so
              labour is never counted twice.
            </p>
          </div>
          <dl className="lp-sum" aria-label="RH-07's cost, worked out">
            <div><dt>RH-07's own bills <span>3 entries tagged to RH-07</span></dt><dd>₹1,50,000</dd></div>
            <div><dt>Its share of the common costs <span>1,000 of the project's 20,000 sq ft, 5% of ₹2,00,00,000</span></dt><dd>₹10,00,000</dd></div>
            <div className="lp-sum-total"><dt>What RH-07 cost</dt><dd>₹11,50,000</dd></div>
            <div><dt>Sold for</dt><dd>₹16,00,000</dd></div>
            <div className="lp-sum-profit"><dt>Profit</dt><dd>₹4,50,000</dd></div>
          </dl>
        </div>
      </div>
    </section>
  );
}

// ---------- Who uses it: the builder in the office, the supervisor at the site ----------

function People() {
  return (
    <section id="people" className="lp-section lp-people" aria-labelledby="people-title">
      <div className="lp-wrap">
        <h2 id="people-title">One login for the office, one for the site</h2>
        <div className="lp-people-grid">
          <article className="lp-person">
            <BuilderScreen />
            <h3 className="lp-h3">The builder</h3>
            <ul className="lp-points">
              <li>Sees the money for every project: spent, received, still owed.</li>
              <li>Opens any unit to see what it cost and what it made.</li>
              <li>Pays wages, records buyers' payments, prints reports.</li>
            </ul>
          </article>
          <article className="lp-person">
            <SupervisorScreen />
            <h3 className="lp-h3">The site supervisor</h3>
            <ul className="lp-points">
              <li>Marks attendance with one tap per worker.</li>
              <li>Logs purchases and expenses the moment they happen.</li>
              <li>Gives advances. Never sees prices or profit.</li>
            </ul>
          </article>
        </div>
      </div>
    </section>
  );
}

// ---------- Last call ----------

function FinalCall({ start, user }) {
  return (
    <section className="lp-final" aria-labelledby="final-title">
      <div className="lp-wrap">
        <h2 id="final-title">Start with the plot you're building on now</h2>
        {user ? (
          <p className="lp-lead">You're logged in as {user.fullName}. Pick up where you left off.</p>
        ) : (
          <p className="lp-lead">
            Create an account with your name and mobile number. Your projects are private to you, and you
            give each site supervisor their own login.
          </p>
        )}
        <div className="lp-final-actions">
          <Link to={start.to} className="btn lp-btn">{start.label}</Link>
          {!user && <Link to="/login" className="btn lp-btn lp-btn-outline">Log in</Link>}
        </div>
      </div>
    </section>
  );
}

function Footer({ start, top }) {
  return (
    <footer className="lp-foot">
      <div className="lp-wrap lp-foot-grid">
        <div>
          <Logo to="/" label="PlotToProfit home" />
          <p>What every unit cost, and what it made.</p>
        </div>
        <p className="lp-foot-note">
          PlotToProfit is a college project. Shivam Row Houses, its workers and every amount on this
          page are sample data.
        </p>
        <nav className="lp-foot-links" aria-label="Footer">
          <a href="#problem">The problem</a>
          <a href="#how">How it works</a>
          <a href="#people">Who uses it</a>
          <Link to={top.to}>{top.label}</Link>
          {top !== start && <Link to={start.to}>{start.label}</Link>}
        </nav>
      </div>
    </footer>
  );
}
