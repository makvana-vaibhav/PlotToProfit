import { CircleAlert } from "lucide-react";

// Shown while a page is loading its data, or when loading failed.
// Loading shows grey shapes in the form of a page (a skeleton), not a spinner,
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
        <span className="title" />
        <div className="figures"><span /><span /><span /><span /></div>
        {[1, 2, 3, 4, 5].map((n) => <span key={n} className="line" />)}
      </div>
    );
  }
  return null;
}
