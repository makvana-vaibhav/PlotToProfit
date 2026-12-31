import { useEffect } from "react";
import { useBlocker } from "react-router-dom";

// Asks before leaving a page with work that isn't saved, whichever way it is left: a link, the Back
// button (useBlocker), or closing or refreshing the browser tab (beforeunload).
//
//   const unsaved = useRef(false);     set it to true when something changes, to false after saving
//   useLeaveWarning(unsaved, "This building is not saved. Leave anyway?");
export function useLeaveWarning(unsaved, question) {
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    unsaved.current && currentLocation.pathname !== nextLocation.pathname);

  useEffect(() => {
    if (blocker.state !== "blocked") return;
    if (window.confirm(question)) blocker.proceed();
    else blocker.reset();
  }, [blocker, question]);

  useEffect(() => {
    const ask = (e) => { if (unsaved.current) e.preventDefault(); };
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [unsaved]);
}
