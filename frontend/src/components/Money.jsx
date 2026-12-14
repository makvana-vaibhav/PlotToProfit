import { useEffect, useRef } from "react";
import { money } from "../lib/format.js";

// An amount in rupees. With countUp, it counts up from 0 once when the page opens
// (used for the dashboard figures). The number is written straight into the element
// on each frame, not through React state, so counting doesn't re-render the page.
// People who turn off animations see the final amount at once.
//
//   <Money value={450000} countUp />
export default function Money({ value, countUp, className }) {
  const ref = useRef(null);

  useEffect(() => {
    const element = ref.current;
    const target = Number(value || 0);
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!countUp || reduceMotion || target === 0) {
      element.textContent = money(target);
      return;
    }

    const duration = 800;
    const start = performance.now();
    let frame;
    const step = (now) => {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3); // fast at first, then settles
      element.textContent = money(t < 1 ? Math.round(target * eased) : target);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    // A page in a background tab gets no animation frames, so make sure the final amount
    // still arrives (timers keep running there, only slower).
    const settle = setTimeout(() => { element.textContent = money(target); }, duration + 150);
    return () => { cancelAnimationFrame(frame); clearTimeout(settle); };
  }, [value, countUp]);

  // Screen readers read the hidden final amount, never a half-counted one.
  return (
    <span className={className}>
      <span ref={ref} aria-hidden="true">{money(value)}</span>
      <span className="visually-hidden">{money(value)}</span>
    </span>
  );
}
