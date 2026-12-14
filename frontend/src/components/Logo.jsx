import { Link } from "react-router-dom";

// Three bricks in a running bond + the name. Links to the given page.
export default function Logo({ to = "/", label }) {
  return (
    <Link to={to} className="logo" aria-label={label}>
      <span className="logo-mark" aria-hidden="true"><i /><i /><i /></span>
      PlotToProfit
    </Link>
  );
}
