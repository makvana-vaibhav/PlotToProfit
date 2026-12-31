import { useEffect, useRef } from "react";
import { prefersLessMotion, useScene } from "./hooks.js";
import "./three.css";

// The landing page's model: an empty plot that becomes a sold building. `progress` (0 to 1) decides what is
// shown, usually the scroll position. It fills its parent, has a see-through background and holds no text:
// the page writes the words next to it.
//
//   <div style={{ height: 560 }}><StoryModel progress={progress} /></div>
export default function StoryModel({ progress = 0 }) {
  const boxRef = useRef(null);
  const [scene, state] = useScene(boxRef, (engine, box) => engine.createStoryScene(box, { still: prefersLessMotion() }));

  useEffect(() => { scene?.setProgress(progress); }, [scene, progress]);

  return (
    <div className="d3-story" aria-hidden="true">
      <div className="d3-box" ref={boxRef} hidden={state === "none"} />
      {state === "none" && <FlatStory progress={progress} />}
    </div>
  );
}

// Without 3D: the front of the building, floor by floor, in the same order as the story
function FlatStory({ progress }) {
  const floors = 7, bays = 4, w = 74, h = 44;
  const built = Math.floor(Math.max(0, (progress - 0.33) / 0.37) * floors + 0.001);
  const drawn = progress > 0.08;
  return (
    <svg className="d3-story-flat" viewBox="0 0 420 400" preserveAspectRatio="xMidYMax meet">
      <path className="ground" d="M10 370H410" />
      {drawn && Array.from({ length: floors * bays }, (_, i) => {
        const floor = Math.floor(i / bays), sells = 0.72 + ((i * 37) % 28) / 200;
        const status = progress > sells + 0.09 && i % 4 !== 3 ? "Sold" : progress > sells && i % 9 !== 8 ? "Booked" : "Available";
        return <rect key={i} className={floor < built ? status : "planned"} x={62 + (i % bays) * w} y={370 - (floor + 1) * h} width={w - 4} height={h - 4} rx="2" />;
      })}
    </svg>
  );
}
