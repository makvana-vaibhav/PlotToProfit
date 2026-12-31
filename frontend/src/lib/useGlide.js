import { useLayoutEffect, useRef } from "react";

// The mark behind (or under) the picked item of a row slides to the next one instead of jumping.
// The row holds one extra element, <span className="glide" />; this hook puts it where the picked
// item is. The sliding itself is a CSS transition (.ready .glide in styles.css), so picking another
// item halfway simply turns it around.
//
//   const row = useGlide((glide, item) => { glide.style.transform = `translateX(${item.offsetLeft}px)`; });
//   <div ref={row}> <span className="glide" /> ...items, the picked one has aria-selected or aria-pressed="true"... </div>
//
// place(glide, item, row) - item is null when nothing is picked.
export function useGlide(place) {
  const row = useRef(null);
  const put = useRef(null);
  put.current = () => {
    const element = row.current;
    if (element) place(element.querySelector(".glide"), element.querySelector('[aria-selected="true"], [aria-pressed="true"], [aria-current]'), element);
  };

  // After every drawing of the row: the picked item may have changed
  useLayoutEffect(() => put.current());

  // The items get another size when the font arrives or the window changes.
  // "ready" comes one frame later, so the mark doesn't slide in from nowhere the first time.
  useLayoutEffect(() => {
    const element = row.current;
    const observer = new ResizeObserver(() => put.current());
    observer.observe(element);
    for (const child of element.children) observer.observe(child);
    const frame = requestAnimationFrame(() => element.classList.add("ready"));
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, []);

  return row;
}
