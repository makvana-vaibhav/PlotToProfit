import { useEffect, useRef, useState } from "react";

// Shows its children only when the visitor has scrolled near them, so a drawing further down the page
// costs nothing at the start. The box keeps the drawing's room meanwhile (its height is in landing.css),
// so nothing moves when it arrives.
//
//   <Near className="lp-explorer"><ProjectExplorer ... /></Near>
export default function Near({ className, children }) {
  const boxRef = useRef(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const watcher = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setNear(true);
      watcher.disconnect();
    }, { rootMargin: "500px 0px" });
    watcher.observe(boxRef.current);
    return () => watcher.disconnect();
  }, []);

  return <div ref={boxRef} className={className}>{near && children}</div>;
}
