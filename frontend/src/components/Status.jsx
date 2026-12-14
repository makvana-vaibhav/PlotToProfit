import { CircleAlert } from "lucide-react";

// Shown while a page is loading its data, or when loading failed.
// Loading shows grey bars in the shape of a page (skeletons), not a spinner,
// so the page doesn't jump when the data arrives.
//
//   if (!data) return <Status loading={loading} error={error} />;
export default function Status({ loading, error }) {
  if (error) {
    return <p className="status-msg" role="alert"><CircleAlert size={18} aria-hidden="true" />{error}</p>;
  }
  if (loading) {
    return (
      <div className="skeleton" role="status" aria-busy="true">
        <p className="visually-hidden">Loading…</p>
        <span style={{ width: "34%", height: 30 }} />
        <span className="tall" />
        <span /><span /><span /><span />
      </div>
    );
  }
  return null;
}
