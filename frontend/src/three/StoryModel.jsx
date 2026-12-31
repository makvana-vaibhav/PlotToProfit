import { useEffect, useRef } from "react";
import { prefersLessMotion, useScene } from "./hooks.js";
import "./three.css";

// The landing page's model: a drawing that becomes a building (storyScene.js). It fills its parent and holds
// no text except the measurements of the drawing: the page writes the words next to it.
//
//   <StoryModel building={block} units={units} flat="A-302" onShow={(progress) => ...}
//     onReady={(scene) => { scene.setProgress(0.4); scene.setSheet(0.5); scene.setPlace({ x: 0.4, w: 0.6 }); }}
//     fallback={<FlatStory />} />
//
// The page moves it by calling the scene itself, not with props, so that scrolling never makes React draw again.
export default function StoryModel({ building, units, flat, onReady, onShow, fallback = null }) {
  const boxRef = useRef(null);
  const [scene, state] = useScene(boxRef, (engine, box) => engine.createStoryScene(box, { building, units, flat, onShow, still: prefersLessMotion() }));

  const ready = useRef(onReady);
  ready.current = onReady;
  useEffect(() => { if (scene) ready.current?.(scene); }, [scene]);

  return (
    <div className="d3-story" aria-hidden="true">
      <div className={"d3-box" + (state === "ready" ? " ready" : "")} ref={boxRef} hidden={state === "none"} />
      {state === "none" && fallback}
    </div>
  );
}
