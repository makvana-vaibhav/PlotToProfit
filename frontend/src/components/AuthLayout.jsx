import { Outlet, useLocation } from "react-router-dom";
import BlueprintDrawing from "./BlueprintDrawing.jsx";
import Logo from "./Logo.jsx";

// The frame around Log in, Sign up and Forgot password: a blueprint that draws itself, and the form.
// It stays in place while going from one form to the other, so the drawing is made only once.
// On phones and tablets the drawing is a band above the form. The logo goes back to the home page ("/").
export default function AuthLayout() {
  const { pathname } = useLocation();
  return (
    <div className="login-page">
      <aside className="login-side">
        <Logo label="PlotToProfit home" />
        <h2>What every flat cost, and what it earned</h2>
        <div className="login-drawing"><BlueprintDrawing /></div>
      </aside>

      <main className="login-main">
        <div className="login-box" key={pathname}><Outlet /></div>
      </main>
    </div>
  );
}
