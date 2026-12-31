import { useEffect, useLayoutEffect, useRef, useState } from "react";

// The width of an element, measured again when the screen changes. The drawings use it so that
// their lines and letters keep the same size on a phone and on a computer.
export function useWidth(ref, firstGuess = 800) {
  const [width, setWidth] = useState(firstGuess);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => { if (element.clientWidth) setWidth(element.clientWidth); };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

// Loads the 3D engine (and with it the `three` library, in its own file) and starts one scene in a box.
//
//   const boxRef = useRef(null);
//   const [scene, state] = useScene(boxRef, (engine, box) => engine.createSiteScene(box, {...}));
//
// state: "loading", "ready", or "none" when this device can't show 3D, so the page can show a flat drawing.
// React's StrictMode starts every effect twice while developing; `cancelled` makes sure that only one scene stays.
export function useScene(boxRef, create) {
  const [scene, setScene] = useState(null);
  const [state, setState] = useState("loading");
  const createRef = useRef(create);
  createRef.current = create;

  useEffect(() => {
    let cancelled = false;
    let made = null;
    import("./engine.js")
      .then((engine) => {
        if (cancelled) return;
        made = createRef.current(engine, boxRef.current); // throws when there is no WebGL
        setScene(made);
        setState("ready");
      })
      .catch((error) => {
        if (cancelled) return;
        console.info("3D is not available here, showing the flat drawing instead.", error?.message || "");
        setState("none");
      });
    return () => {
      cancelled = true;
      made?.dispose();
      setScene(null);
      setState("loading");
    };
  }, [boxRef]);

  return [scene, state];
}

export function prefersLessMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
