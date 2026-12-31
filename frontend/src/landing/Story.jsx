import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { money, sqft, sqyd } from "../lib/format.js";
import StoryModel from "../three/StoryModel.jsx";
import Badge from "../components/Badge.jsx";
import { FLAT, LAND, PROJECT } from "./example.js";

// Only for a device without 3D
const FlatStory = lazy(() => import("./FlatStory.jsx"));

// The hero and the scroll story: an empty plot, its blueprint, the floors going up, the flats sold.
// The words scroll by as on any page; the 3D model stays beside them (above them on a phone) and
// follows. The story keeps the account of one flat, A-302, from its share of the land to its profit.
//
// How the model follows: each chapter has a picture (`at`, the model's progress from 0 to 1) that is
// shown when the chapter reaches the middle of the space next to the model. Between two chapters the
// progress is in between. Only <Stage> re-renders, at most once per frame, never the words.

const flat = <span className="nowrap">{FLAT.unitNumber}</span>; // never broken at its hyphen

const CHAPTERS = [
  {
    at: 0.06,
    title: "It starts with the land",
    text: <>You bought {sqyd(LAND.areaSqYd)} and {PROJECT.projectName} uses {PROJECT.landAreaUsedSqYd.toLocaleString("en-IN")} of it. Flat {flat} is
      still thin air, but it already has a cost: its share of that land.</>,
    lines: [["Share of the land", FLAT.landCost]],
    total: [`${FLAT.unitNumber} so far`, FLAT.landCost],
  },
  {
    at: 0.3,
    title: "You lay out the floors",
    text: "Say what is on each floor: shops below, flats above. Every unit is made, numbered and drawn, before there is a single brick.",
    lines: [["Flat", FLAT.unitNumber], ["Kind", `${FLAT.configuration}, floor ${FLAT.floorNumber}`], ["Size", sqft(FLAT.areaSqFt)], ["Asking price", FLAT.askingPrice]],
  },
  {
    at: 0.6,
    title: "The costs come in as it goes up",
    text: <>Cement, steel, wages, the lift. Each bill is entered once, for the project, one block or one flat. {flat} carries
      its own bills and a share of the rest, by size.</>,
    lines: [["Land", FLAT.landCost], ["Materials", FLAT.materialCost], ["Labour", FLAT.labourCost], ["Other", FLAT.otherCost]],
    total: [`${FLAT.unitNumber} cost`, FLAT.totalCost],
  },
  {
    at: 0.88,
    title: "Buyers book, then pay",
    text: "Ochre is booked, brick is sold. Every payment is written against its buyer, so you always know what is still to come.",
    lines: [["Sold for", FLAT.salePrice], ["Received", FLAT.received, "green-text"], ["Still to come", FLAT.salePrice - FLAT.received, "red-text"]],
  },
  {
    at: 1,
    title: "And you know what it made",
    text: "Not only for the whole project at the end. For this flat, and for every flat, shop and row house you build.",
    lines: [["Sold for", FLAT.salePrice], [`${FLAT.unitNumber} cost`, FLAT.totalCost]],
    total: ["Profit", FLAT.profit, "green-text"],
  },
];

export default function Story({ children }) {
  const storyRef = useRef(null);
  return (
    <section ref={storyRef} className="lp-hero" aria-labelledby="hero-title">
      <div className="lp-hero-copy">{children}</div>
      <Stage storyRef={storyRef} />
      <ol className="lp-chapters">
        {CHAPTERS.map((c) => (
          <li key={c.title} className="lp-chapter">
            <h2>{c.title}</h2>
            <p>{c.text}</p>
            <dl className="lp-account">
              {c.lines.map((line) => <Line key={line[0]} line={line} />)}
              {c.total && <Line line={c.total} total />}
            </dl>
          </li>
        ))}
      </ol>
    </section>
  );
}

// One line of the account: a name and an amount (or a few words)
function Line({ line: [name, value, tone], total }) {
  return (
    <div className={total ? "total" : ""}>
      <dt>{name}</dt>
      <dd className={tone}>{typeof value === "number" ? money(value) : value}</dd>
    </div>
  );
}

// ---------- The model, which stays in view ----------

const stageName = (p) => (p < 0.1 ? "Empty plot" : p < 0.33 ? "Planned" : p < 0.72 ? "Under Construction" : "Completed");

// Can this device draw 3D? Asked once, and the test canvas is given back at once.
function has3D() {
  const gl = document.createElement("canvas").getContext("webgl2");
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return gl !== null;
}

function Stage({ storyRef }) {
  const boxRef = useRef(null);
  const [in3D] = useState(has3D);
  const progress = useStoryProgress(storyRef, boxRef);
  return (
    <div ref={boxRef} className="lp-stage">
      <div className="lp-model" aria-hidden="true">
        {in3D ? <StoryModel progress={progress} /> : <Suspense fallback={null}><FlatStory progress={progress} /></Suspense>}
      </div>
      <p className="lp-stamp"><b>{PROJECT.projectName}</b><Badge text={stageName(progress)} /><span>Example<span className="hide-phone"> project, made-up figures</span></span></p>
    </div>
  );
}

// Turns the scroll position into the model's progress.
// Where the chapters are is measured once (and again when something changes size); while scrolling
// only window.scrollY is read, so the browser never has to work out the layout again.
function useStoryProgress(storyRef, boxRef) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const story = storyRef.current, box = boxRef.current;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let marks = [], frame = 0;

    function measure() {
      const top = window.scrollY, screen = window.innerHeight;
      const style = getComputedStyle(box);
      if (style.position !== "sticky") { marks = []; show(); return; } // a very low screen: no pinned model
      // The middle of the space where the words are read: the whole screen, or what is left under the model
      const stacked = box.offsetWidth >= story.clientWidth * 0.95;
      const middle = stacked ? (box.offsetHeight + screen) / 2 : screen / 2;
      marks = [{ y: 0, at: 0 }];
      story.querySelectorAll(".lp-chapter").forEach((element, i) => {
        const r = element.getBoundingClientRect();
        marks.push({ y: Math.max(1, r.top + r.height / 2 + top - middle), at: CHAPTERS[i].at });
      });
      show();
    }

    function show() {
      frame = 0;
      if (!marks.length) { setProgress(1); return; }
      const y = window.scrollY, last = marks[marks.length - 1];
      const next = marks.findIndex((m) => m.y > y);
      if (next === -1) { setProgress(last.at); return; }
      const a = marks[Math.max(0, next - 1)], b = marks[next];
      const between = (y - a.y) / (b.y - a.y);
      // "Reduce motion": one still picture per chapter, changed when the next chapter is nearer
      const p = still.matches ? (between < 0.5 ? a.at : b.at) : a.at + (b.at - a.at) * between;
      setProgress(Math.round(p * 2000) / 2000); // the same number again means no work at all
    }

    const onScroll = () => { if (!frame) frame = requestAnimationFrame(show); };
    const sizes = new ResizeObserver(measure); // also fires once at the start, and when the font arrives
    sizes.observe(story);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      sizes.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", measure);
      cancelAnimationFrame(frame);
    };
  }, [storyRef, boxRef]);

  return progress;
}
