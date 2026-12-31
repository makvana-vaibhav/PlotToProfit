import { useGlide } from "../lib/useGlide.js";

// A row of buttons of which one is picked. The plate behind the picked one slides along.
// The buttons are written out, each with aria-pressed:
//
//   <Choice> <button type="button" aria-pressed={kind === "Wage"} onClick={...}>Wage</button> ... </Choice>
//
//   view  - it switches what the page shows (white plate) instead of answering a question in a form (cobalt)
//   wrap  - long words: the buttons go onto more lines instead of getting squeezed
//   label - says what the row is for, when there is no field label above it
export default function Choice({ view, wrap, label, className = "", children }) {
  const row = useGlide((glide, item, element) => {
    if (!item) { glide.style.clipPath = "inset(50%)"; return; }
    const right = element.clientWidth - item.offsetLeft - item.offsetWidth;
    const bottom = element.clientHeight - item.offsetTop - item.offsetHeight;
    glide.style.clipPath = `inset(${item.offsetTop}px ${right}px ${bottom}px ${item.offsetLeft}px round 8px)`;
  });
  return (
    <div ref={row} className={`choice ${view ? "view " : ""}${wrap ? "wrap " : ""}${className}`} role={label ? "group" : undefined} aria-label={label}>
      <span className="glide" aria-hidden="true" />
      {children}
    </div>
  );
}
