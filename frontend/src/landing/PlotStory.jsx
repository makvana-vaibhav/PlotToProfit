import { useEffect, useRef, useState } from "react";
import { ChevronsDown } from "lucide-react";
import { money } from "../lib/format.js";

// The hero's scroll story: an empty plot, row houses going up one by one, "Sold" tags,
// and RH-07's cost ledger filling in until the profit climbs.
//
// Scrolling only changes one number, `step` (0 to 11), about a dozen times in the whole
// story. Everything that moves is a CSS transition on transform or opacity (landing.css,
// "Scroll story"), so nothing is worked out per frame. With "reduce motion" switched on,
// styles.css turns the transitions off and the picture jumps from step to step.

// The five chapters, in the client's own order: land, units, materials and workers, sale, profit.
// `from` is the first step of each chapter.
const CHAPTERS = [
  { from: 0, title: "Land", text: "The builder buys the plot. Its price is a cost that every unit on it shares." },
  { from: 1, title: "Units", text: "RH-01 to RH-08 are added in one go, each with its size." },
  { from: 2, title: "Build", text: "Cement, steel and wages are booked as they happen, to the whole project or to one unit." },
  { from: 10, title: "Sell", text: "Units are booked and sold. Every payment from a buyer is recorded." },
  { from: 11, title: "Profit", text: "Each unit carries its own bills plus a share of the common costs, by size. Price minus cost is the profit." },
];
const LAST_STEP = 11;

// Eight row houses. Their status once the selling starts uses the app's unit colours:
// sold is fired brick, booked is sun-dried ochre, available stays plain.
const UNITS = [
  { name: "RH-01", status: "Sold" },
  { name: "RH-02", status: "Sold" },
  { name: "RH-03", status: "Booked" },
  { name: "RH-04", status: "Available" },
  { name: "RH-05", status: "Sold" },
  { name: "RH-06", status: "Available" },
  { name: "RH-07", status: "Sold" },
  { name: "RH-08", status: "Sold" },
];
// RH-07's tag drops first (it's the unit in the ledger), the others follow, quicker and quicker.
const TAG_DELAY = { "RH-07": 0, "RH-05": 90, "RH-08": 160, "RH-02": 215, "RH-01": 255, "RH-03": 285 };

// RH-07's ledger. Each line shows up at its step. The amounts are sample figures.
const COSTS = [
  { from: 0, label: "Land, its share", amount: 480000 },
  { from: 3, label: "Materials", amount: 410000 },
  { from: 5, label: "Labour, from attendance", amount: 195000 },
  { from: 7, label: "Other expenses", amount: 65000 },
];
const COST_STEP = 9;
const SOLD_STEP = 10;
const PROFIT_STEP = 11;
const COST = 1150000;
const SALE_PRICE = 1600000;
const PROFIT = SALE_PRICE - COST;

const GROUND = 470;          // the ground line in the drawing
const HOUSE_X = 100;         // left edge of RH-01
const HOUSE_W = 125;         // each house is this wide

export default function PlotStory() {
  const storyRef = useRef(null);
  const [step, setStep] = useState(0);

  // Turn the scroll position inside the story into a step.
  // Measured at most once per frame; React only re-renders when the step changes.
  useEffect(() => {
    const story = storyRef.current;
    let frame = 0;
    function measure() {
      frame = 0;
      const box = story.getBoundingClientRect();
      const travel = box.height - window.innerHeight;
      // A screen too short for the pinned picture (a phone on its side) shows the finished story
      // (landing.css un-pins it at the same height).
      const tooShort = window.innerHeight <= 560 || travel <= 0;
      const progress = tooShort ? 1 : Math.min(1, Math.max(0, -box.top / travel));
      // The last step gets a longer stretch, so the profit stays up for a while.
      setStep(Math.min(LAST_STEP, Math.floor(progress * (LAST_STEP + 2))));
    }
    function onScroll() {
      if (!frame) frame = requestAnimationFrame(measure);
    }
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  const chapter = CHAPTERS.findLastIndex((c) => step >= c.from);

  return (
    <div ref={storyRef} className="lp-story">
      <div className="lp-stage">
        <ol className="lp-chapters" aria-label="From plot to profit">
          {CHAPTERS.map((c, i) => (
            <li key={c.title} className={i < chapter ? "is-done" : i === chapter ? "is-now" : ""} aria-current={i === chapter ? "step" : undefined}>
              <span className="lp-chapter-num">{i + 1}</span>{c.title}
            </li>
          ))}
        </ol>
        {/* All five sentences share one spot and cross-fade, so the picture below never jumps */}
        <div className="lp-chapter-text">
          {CHAPTERS.map((c, i) => (
            <p key={c.title} className={i === chapter ? "is-now" : ""} aria-hidden={i !== chapter}>{c.text}</p>
          ))}
        </div>

        <PlotDrawing step={step} />

        <Ledger step={step} />

        <p className={"lp-scroll-hint" + (step > 0 ? " is-gone" : "")} aria-hidden="true">
          <ChevronsDown size={16} />Scroll to build
        </p>
      </div>
    </div>
  );
}

// The drawing: an elevation of the plot, like the front view on a building drawing.
function PlotDrawing({ step }) {
  const planned = step >= 1;
  const selling = step >= SOLD_STEP;
  return (
    <svg className="lp-drawing" viewBox="0 190 1200 370" aria-hidden="true" focusable="false">
      <defs>
        {/* Houses rise from below the ground line, so they are cut off at the ground */}
        <clipPath id="lp-above-ground"><rect x="0" y="0" width="1200" height={GROUND} /></clipPath>
      </defs>

      {/* ---------- The ground and the empty plot ---------- */}
      <rect className="lp-soil" x="0" y={GROUND} width="1200" height={560 - GROUND} />
      <rect className="ink" x="0" y={GROUND - 2} width="1200" height="4" />
      {/* tufts of grass, gone once building starts */}
      <g className={"lp-grass" + (step >= 2 ? " is-gone" : "")}>
        {[170, 330, 520, 640, 810, 990].map((x) => (
          <path key={x} d={`M${x} ${GROUND} l-6 -14 M${x + 6} ${GROUND} l0 -18 M${x + 12} ${GROUND} l6 -13`} />
        ))}
      </g>
      {/* survey pegs with flags at the two corners of the plot */}
      {[72, 1128].map((x) => (
        <g key={x}>
          <rect className="ink" x={x - 2} y={GROUND - 46} width="4" height="50" />
          <path className="lp-flag" d={`M${x + 2} ${GROUND - 46} l26 8 l-26 8 Z`} />
        </g>
      ))}
      {/* dimension line under the plot */}
      <g className="lp-dimension">
        <path d={`M72 532 H1128 M72 522 V542 M1128 522 V542`} />
        <rect x="472" y="514" width="256" height="34" />
        <text x="600" y="540">Plot, 20,000 sq ft</text>
      </g>

      {/* the builder's board on the empty plot, taken down once the units are marked out */}
      <g className={"lp-board" + (planned ? " is-gone" : "")}>
        <rect className="ink" x="520" y="392" width="8" height={GROUND - 390} />
        <rect className="ink" x="672" y="392" width="8" height={GROUND - 390} />
        <rect className="lp-board-face" x="440" y="300" width="320" height="104" rx="6" />
        <text className="lp-board-title" x="600" y="342">Shivam Row Houses</text>
        <text x="600" y="376">20,000 sq ft, bought for ₹96,00,000</text>
      </g>

      {/* ---------- The row houses ---------- */}
      {UNITS.map((u, i) => {
        const x = HOUSE_X + i * HOUSE_W;
        const built = step >= 2 + i;
        const paint = selling && u.status !== "Available" ? (u.status === "Sold" ? " is-sold" : " is-booked") : "";
        return (
          <g key={u.name} className={"lp-unit" + (planned ? " is-planned" : "") + (built ? " is-built" : "") + paint}>
            {/* the unit marked out on the plot, before it's built */}
            <rect className="lp-outline" x={x + 6} y={GROUND - 222} width={HOUSE_W - 12} height="222" />
            <g clipPath="url(#lp-above-ground)">
              <g className="lp-house">
                <House x={x} />
              </g>
            </g>
            {u.status === "Sold" && (
              <g className="lp-tag" style={{ transitionDelay: selling ? `${TAG_DELAY[u.name]}ms` : "0ms" }}>
                <path className="lp-tag-string" d={`M${x + 48} ${GROUND - 236} L${x + 62} ${GROUND - 262} L${x + 76} ${GROUND - 236}`} />
                <rect x={x + 22} y={GROUND - 240} width="80" height="36" rx="6" />
                <text x={x + 62} y={GROUND - 214}>Sold</text>
              </g>
            )}
            <text className={"lp-unit-name" + (u.name === "RH-07" && step >= COST_STEP ? " is-ours" : "")} x={x + HOUSE_W / 2} y={GROUND + 36}>{u.name}</text>
          </g>
        );
      })}
    </svg>
  );
}

// One two-storey row house, drawn from its left edge.
function House({ x }) {
  const top = GROUND - 230;
  return (
    <>
      <rect className="lp-wall" x={x + 6} y={top + 10} width={HOUSE_W - 12} height="220" />
      {/* booked or sold paint fades in over the plain wall */}
      <rect className="lp-paint" x={x + 6} y={top + 10} width={HOUSE_W - 12} height="220" />
      <rect className="ink" x={x} y={top} width={HOUSE_W} height="12" />
      <rect className="ink" x={x + 6} y={top + 114} width={HOUSE_W - 12} height="6" />
      {/* upstairs: two windows; downstairs: the door and a window */}
      <rect className="ink" x={x + 22} y={top + 42} width="30" height="40" rx="2" />
      <rect className="ink" x={x + 73} y={top + 42} width="30" height="40" rx="2" />
      <rect className="ink" x={x + 20} y={top + 146} width="34" height="84" rx="2" />
      <rect className="ink" x={x + 70} y={top + 152} width="34" height="40" rx="2" />
      <rect className="lp-sill" x={x + 66} y={top + 192} width="42" height="5" />
    </>
  );
}

// RH-07's cost, line by line, then the sale and the profit.
function Ledger({ step }) {
  const profitRef = useRef(null);
  const showProfit = step >= PROFIT_STEP;

  // The profit counts up once each time it appears (no count with "reduce motion").
  useEffect(() => {
    const el = profitRef.current;
    if (!showProfit) {
      el.textContent = money(0);
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.textContent = money(PROFIT);
      return;
    }
    const duration = 900;
    let start = 0;
    let frame = requestAnimationFrame(function tick(now) {
      if (!start) start = now;
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = money(Math.round((PROFIT * eased) / 1000) * 1000);
      if (t < 1) frame = requestAnimationFrame(tick);
    });
    // A tab in the background pauses animation frames: still end on the right amount.
    const settle = setTimeout(() => { el.textContent = money(PROFIT); }, duration + 150);
    return () => { cancelAnimationFrame(frame); clearTimeout(settle); };
  }, [showProfit]);

  return (
    <div className="lp-ledger">
      <div className="lp-ledger-head">
        <b>RH-07</b>
        <span>Row house, 1,000 sq ft</span>
      </div>
      <div className="lp-ledger-cols">
        <dl className="lp-lines">
          {COSTS.map((c) => (
            <div key={c.label} className={"lp-line" + (step >= c.from ? " is-on" : "")}>
              <dt>{c.label}</dt>
              <dd>{money(c.amount)}</dd>
            </div>
          ))}
          <div className={"lp-line lp-total" + (step >= COST_STEP ? " is-on" : "")}>
            <dt>What RH-07 cost</dt>
            <dd>{money(COST)}</dd>
          </div>
        </dl>
        <dl className="lp-lines">
          <div className={"lp-line" + (step >= SOLD_STEP ? " is-on" : "")}>
            <dt>Sold for</dt>
            <dd>{money(SALE_PRICE)}</dd>
          </div>
          <div className={"lp-line lp-profit" + (showProfit ? " is-on" : "")}>
            <dt>Profit</dt>
            <dd>
              <span ref={profitRef} aria-hidden="true">{money(0)}</span>
              <span className="visually-hidden">{money(PROFIT)}</span>
            </dd>
          </div>
          <div className={"lp-line lp-note" + (showProfit ? " is-on" : "")}>
            <dt>sale price − cost</dt>
          </div>
        </dl>
      </div>
    </div>
  );
}
