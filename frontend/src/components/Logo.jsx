import { Link } from "react-router-dom";

// The mark + the name. The mark is the whole app in two houses on one plot: the left one is still
// a line drawing, the right one is built. Links to the given page.
export default function Logo({ to = "/", label }) {
  return (
    <Link to={to} className="logo" aria-label={label}>
      <svg className="logo-mark" viewBox="0 0 28 28" aria-hidden="true">
        <path className="line" d="M4.5 25V13.5h7" />
        <path className="solid" d="M11.5 4.5a1.5 1.5 0 0 1 1.5-1.5h9.5a1.5 1.5 0 0 1 1.5 1.5V25H11.5z" />
        <path className="line" d="M1.5 25h25" />
      </svg>
      PlotToProfit
    </Link>
  );
}
