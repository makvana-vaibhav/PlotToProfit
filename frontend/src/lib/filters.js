import { useSearchParams } from "react-router-dom";

// Filters that live in the address (?projectId=2&from=2026-12-01), so a filtered list
// can be linked, and Back returns to it as it was.
//
//   const [filters, setFilter] = useFilters({ projectId: "", from: monthStart(), to: today() });
//   <select value={filters.projectId} onChange={(e) => setFilter("projectId", e.target.value)}>
//
// A filter left at its default is not written in the address, to keep it short.
export function useFilters(defaults) {
  const [params, setParams] = useSearchParams();
  const filters = {};
  for (const [key, value] of Object.entries(defaults)) {
    filters[key] = params.has(key) ? params.get(key) : value;
  }

  // Builds on the address as it is now, so two filters can be set one after the other.
  function setFilter(key, value) {
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (value === defaults[key]) next.delete(key);
      else next.set(key, value);
      return next;
    }, { replace: true });
  }

  return [filters, setFilter];
}

// "?add=1" opens a page's add form (the dashboard's "+ Purchase" button links to it).
// Returns [open, setOpen]; closing the form takes ?add=1 out of the address, and with it the
// starting values that only that form used:
//   const [adding, setAdding] = useAddParam("landId");   for /projects?add=1&landId=3
export function useAddParam(...startingValues) {
  const [params, setParams] = useSearchParams();
  const open = params.get("add") === "1";
  function setOpen(value) {
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (value) next.set("add", "1");
      else ["add", ...startingValues].forEach((key) => next.delete(key));
      return next;
    }, { replace: true });
  }
  return [open, setOpen];
}
