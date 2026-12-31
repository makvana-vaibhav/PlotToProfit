import { useEffect, useRef } from "react";
import { floorName, money, sqyd } from "../lib/format.js";
import StoryModel from "../three/StoryModel.jsx";
import { BLOCKS, FLAT, LAND, PROJECT, UNITS } from "./example.js";
import FlatStory from "./FlatStory.jsx";

// The top of the page: a question on a blueprint, and its answer at the end of a scroll.
//
// The hero is a blueprint sheet with the front of Block A on it, and one flat marked. The page scrolls the
// sheet away; under its edge lies the studio table, where the same building goes up floor by floor, fills
// with buyers, and gives back that one flat with its cost and its profit (three/storyScene.js).
//
// How the model follows the scroll: every chapter has a moment of the story (`at`, 0 to 1) that is shown when
// the chapter is in the middle of the screen; in between, it is in between. The page tells the model directly
// (scene.setProgress), and writes the figures in the title block itself, so React draws nothing while scrolling.

const block = BLOCKS[0], units = UNITS.filter((u) => u.buildingId === block.buildingId);
const flat = <span className="nowrap">{FLAT.unitNumber}</span>; // never broken at its hyphen
const BUILD = [0.24, 0.56]; // the part of the story in which the floors go up (the same as in storyScene.js)

const CHAPTERS = [
  {
    at: 0.2,
    title: "The land is its first cost",
    text: <>You bought {sqyd(LAND.areaSqYd)} and {PROJECT.projectName} stands on {PROJECT.landAreaUsedSqYd.toLocaleString("en-IN")} of it. Every
      flat carries a part of that by its size, so {flat} has a cost before the first brick is laid.</>,
    lines: [["Its share of the land", FLAT.landCost]],
  },
  {
    at: 0.47,
    title: "Every bill finds its flat",
    text: "Enter a bill once: for the whole project, for one block, or for one flat. Cement, steel, wages and the lift are shared out by size while the floors go up.",
    lines: [["Land", FLAT.landCost], ["Materials", FLAT.materialCost], ["Labour", FLAT.labourCost], ["Other", FLAT.otherCost]],
    total: ["What it cost", FLAT.totalCost],
  },
  {
    at: 0.76,
    title: "Marigold is booked, cobalt is sold",
    text: "Each payment is written against its buyer. You can see at any time what came in, and what is still to come.",
    lines: [["Received", FLAT.received, "green-text"], ["Still to come", FLAT.salePrice - FLAT.received, "red-text"]],
    total: ["Sold for", FLAT.salePrice],
  },
  {
    at: 1,
    title: <>This flat made you <span className="nowrap">{money(FLAT.profit)}</span></>,
    text: "And you know the same for every other flat, shop and row house you build, while you are still building it.",
    lines: [["Sold for", FLAT.salePrice], ["What it cost", -FLAT.totalCost]],
    total: ["Profit", FLAT.profit, "green-text"],
  },
];

export default function Story({ children }) {
  const storyRef = useRef(null), stageRef = useRef(null), blockRef = useRef(null), sceneRef = useRef(null);
  const place = useStoryScroll(storyRef, stageRef, sceneRef);

  return (
    <section ref={storyRef} className="lp-story lp-hero" aria-labelledby="hero-title">
      <div className="lp-sheet">
        <div className="lp-hero-copy">{children}</div>
      </div>
      <div ref={stageRef} className="lp-stage">
        <StoryModel building={block} units={units} flat={FLAT.unitNumber}
          onReady={(scene) => { sceneRef.current = scene; place.current?.(); }}
          onShow={(progress) => writeTitleBlock(blockRef.current, progress)}
          fallback={<FlatStory sceneRef={sceneRef} onReady={() => place.current?.()} onShow={(progress) => writeTitleBlock(blockRef.current, progress)} />} />
        <dl ref={blockRef} className="lp-titleblock" aria-hidden="true">
          <div><dt>{PROJECT.projectName}</dt><dd>{block.buildingName}, made-up example</dd></div>
          <div><dt>Drawing</dt><dd data-stage>Front of the building</dd></div>
          <div><dt data-name>Flat</dt><dd data-amount>{FLAT.unitNumber}, {FLAT.configuration}</dd></div>
        </dl>
      </div>
      <ol className="lp-chapters">
        {CHAPTERS.map((c, i) => (
          <li key={i} className="lp-chapter">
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

// One line of the flat's account: a name, an amount, and a bar as long as its part of the sale price
function Line({ line: [name, value, tone], total }) {
  return (
    <div className={total ? "total" : ""}>
      <dt>{name}</dt>
      <dd className={tone}>{money(value)}</dd>
      <i className={tone} style={{ "--part": Math.abs(value) / FLAT.salePrice }} aria-hidden="true" />
    </div>
  );
}

// ---------- The title block of the drawing: what the picture shows now, and what the flat cost up to there ----------

function writeTitleBlock(element, p) {
  if (!element) return;
  const floors = block.floorCount, up = Math.min(1, Math.max(0, (p - BUILD[0]) / (BUILD[1] - BUILD[0])));
  const level = Math.floor(up * (floors + 1));
  const spent = FLAT.landCost + (FLAT.totalCost - FLAT.landCost) * up;
  const [stage, name, amount] = p < 0.1 ? ["Front of the building", "Flat", `${FLAT.unitNumber}, ${FLAT.configuration}`]
    : p < BUILD[0] ? ["Plan on the plot", `${FLAT.unitNumber} so far`, money(FLAT.landCost)]
    : up < 1 ? [level < floors ? `${floorName(level)} going up` : "Roof going on", `${FLAT.unitNumber} so far`, money(Math.round(spent / 1000) * 1000)]
    : p < 0.9 ? ["Built, now selling", `${FLAT.unitNumber} cost`, money(FLAT.totalCost)]
    : [`${FLAT.unitNumber}, sold`, "Profit", money(FLAT.profit)];
  const write = (key, text) => { const e = element.querySelector(`[data-${key}]`); if (e.textContent !== text) e.textContent = text; };
  write("stage", stage); write("name", name); write("amount", amount);
}

// ---------- Scrolling ----------

// Tells the model where the page is: its progress in the story, how much of it the sheet still covers, and
// the part of the picture that is free of words. The places are measured once (and again when something
// changes size); while scrolling only window.scrollY is read, so the browser never has to work out the layout again.
// Returns a ref with the function that does it all once more, for when the model has loaded.
function useStoryScroll(storyRef, stageRef, sceneRef) {
  const again = useRef(null);

  useEffect(() => {
    const story = storyRef.current, stage = stageRef.current, page = story.closest(".lp");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let marks = [], frame = 0, sheetEnd = 0, stageTop = 0, stageHigh = 0, pinned = true, stacked = false, free = {}, head = -1;

    function measure() {
      const top = window.scrollY, screen = window.innerHeight;
      pinned = getComputedStyle(stage).position === "sticky"; // not on a very low screen (a phone on its side)
      stacked = getComputedStyle(story).getPropertyValue("--stacked").trim() === "1"; // the model above the words
      const copy = story.querySelector(".lp-sheet").getBoundingClientRect();
      stageHigh = stage.offsetHeight;
      stageTop = stacked ? copy.bottom + top : story.getBoundingClientRect().top + top; // where it starts, before it sticks
      sheetEnd = copy.bottom + top + (stacked ? stageHigh : 0);
      const middle = stacked ? (stageHigh + screen) / 2 : screen / 2;
      marks = [{ y: 0, at: 0 }];
      story.querySelectorAll(".lp-chapter").forEach((element, i) => {
        const r = element.getBoundingClientRect();
        marks.push({ y: Math.max(1, r.top + r.height / 2 + top - middle), at: CHAPTERS[i].at });
      });
      if (sceneRef.current) {
        const wide = stage.clientWidth, block = stage.querySelector(".lp-titleblock").offsetHeight + 28;
        const from = stacked ? 0 : story.querySelector(".lp-chapter").getBoundingClientRect().right + 8;
        free = { x: from / wide, w: 1 - from / wide - (stacked ? 0 : 0.015), below: block };
        head = -1;
      }
      show();
    }

    // The model keeps clear of the top bar. On a phone it only reaches the bar when it sticks to the top.
    function keepClear(stageAt) {
      const next = stacked ? Math.max(6, 68 - Math.max(0, stageAt)) : 72;
      if (next === head) return;
      head = next;
      sceneRef.current.setPlace({ x: free.x, w: free.w, y: head / stageHigh, h: 1 - (head + free.below) / stageHigh });
    }

    function show() {
      frame = 0;
      const y = window.scrollY, scene = sceneRef.current;
      const edge = sheetEnd - y; // where the sheet ends on the screen
      page.classList.toggle("on-sheet", edge > 40);
      page.classList.toggle("moved", y > 8);
      stage.classList.toggle("on-sheet", edge > (pinned ? Math.max(0, stageTop - y) : stageTop - y) + stageHigh - 60);
      if (!scene) return;
      const stageAt = pinned ? Math.max(0, stageTop - y) : stageTop - y;
      const last = marks[marks.length - 1], next = marks.findIndex((m) => m.y > y);
      keepClear(stageAt);
      let p = last.at, part = Math.min(1, Math.max(0, (edge - stageAt) / stageHigh));
      if (next !== -1) {
        const a = marks[Math.max(0, next - 1)], b = marks[next], between = (y - a.y) / (b.y - a.y);
        p = a.at + (b.at - a.at) * between;
        if (still.matches) p = between < 0.5 ? a.at : b.at; // "reduce motion": one still picture per chapter
      }
      if (!pinned) { p = 1; part = 0; }
      stage.classList.toggle("close-up", p > 0.86); // the plot reaches under the words now: they get a plain ground
      scene.setSheet(part);
      scene.setProgress(p);
    }

    again.current = measure;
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
  }, [storyRef, stageRef, sceneRef]);

  return again;
}
