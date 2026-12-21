import Logo from "./Logo.jsx";
import UnitGrid from "./UnitGrid.jsx";

// A small made-up wall for the left side: some units sold, some booked, the rest still to sell.
const WALL = ["Sold", "Sold", "Booked", "Available", "Sold", "Available", "Booked", "Sold", "Available", "Available",
  "Sold", "Booked", "Available", "Sold", "Available", "Available", "Sold", "Available", "Booked", "Available"]
  .map((status, i) => ({ unitId: i, unitNumber: "RH-" + String(i + 1).padStart(2, "0"), status }));

// The frame around Log in and Sign up. The logo goes back to the home page ("/").
export default function AuthLayout({ children }) {
  return (
    <div className="login-page">
      {/* Left: the question the app answers (hidden on phones and tablets) */}
      <aside className="login-side">
        <Logo label="PlotToProfit home" />
        <div>
          <h2>What did <span className="nowrap">RH-07</span> really cost?</h2>
          <p>Land, cement, wages and every bill, shared out over each unit, so you know the profit on every sale.</p>
        </div>
        <div aria-hidden="true"><UnitGrid units={WALL} legend={false} /></div>
      </aside>

      {/* Right: the form */}
      <main className="login-main">
        <div className="login-box">
          <Logo label="PlotToProfit home" />
          {children}
        </div>
      </main>
    </div>
  );
}
