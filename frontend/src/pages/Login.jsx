import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { CircleAlert } from "lucide-react";
import { post } from "../lib/api.js";
import { getUser, homePath, saveSession } from "../lib/session.js";
import Field from "../components/Field.jsx";
import Logo from "../components/Logo.jsx";
import UnitGrid from "../components/UnitGrid.jsx";

// A small made-up wall for the left side: some units sold, some booked, the rest still to sell.
const WALL = ["Sold", "Sold", "Booked", "Available", "Sold", "Available", "Booked", "Sold", "Available", "Available",
  "Sold", "Booked", "Available", "Sold", "Available", "Available", "Sold", "Available", "Booked", "Available"]
  .map((status, i) => ({ unitId: i, unitNumber: "RH-" + String(i + 1).padStart(2, "0"), status }));

// S2 Login. There is no sign-up: the builder creates supervisor accounts.
// The logo goes back to the home page ("/").
export default function Login() {
  const navigate = useNavigate();
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Already logged in? Go straight to your home page.
  const user = getUser();
  if (user) return <Navigate to={homePath(user.role)} replace />;

  async function handleSubmit(e) {
    e.preventDefault(); // stop the browser from reloading the page
    setBusy(true);
    setError("");
    try {
      const r = await post("/auth/login", { phoneNumber, password });
      saveSession(r.token, {
        userId: r.userId, fullName: r.fullName, phoneNumber: r.phoneNumber,
        role: r.role, projectId: r.projectId, projectName: r.projectName
      });
      navigate(homePath(r.role));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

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

      {/* Right: the login form */}
      <main className="login-main">
        <div className="login-box">
          <Logo label="PlotToProfit home" />
          <h1>Log in</h1>
          <p className="muted">Use the mobile number your account was made with.</p>

          <form onSubmit={handleSubmit}>
            <Field label="Mobile number">
              <input type="tel" name="phone" autoComplete="username" inputMode="numeric" maxLength={15} value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)} placeholder="10-digit mobile…" spellCheck={false} required />
            </Field>
            <Field label="Password" hint="Forgot it? Ask the builder to reset it from the Users page.">
              <input type="password" name="password" autoComplete="current-password" value={password}
                onChange={(e) => setPassword(e.target.value)} required />
            </Field>
            {error && <div className="error-text" role="alert"><CircleAlert size={17} aria-hidden="true" />{error}</div>}
            <button className="btn btn-block" disabled={busy}>{busy ? "Logging in…" : "Log in"}</button>
          </form>
        </div>
      </main>
    </div>
  );
}
