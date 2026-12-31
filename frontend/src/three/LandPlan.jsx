import { useRef } from "react";
import { Link } from "react-router-dom";
import { num, percent, plural } from "../lib/format.js";
import { useWidth } from "./hooks.js";
import { landShares } from "./plan.js";
import "./three.css";

// A plan of a plot of land: the share of each project to scale, and what is left hatched.
// The amounts are written in the drawing where they fit, and always in the list under it.
//
//   <LandPlan areaSqYd={4800} projects={projects} projectPath={(p) => "/builder/projects/" + p.projectId} />
//
// The shape of the plot isn't known, only its size, so it is drawn as a plain rectangle.
export default function LandPlan({ areaSqYd, projects = [], projectPath }) {
  const boxRef = useRef(null);
  const width = useWidth(boxRef, 640);

  const pad = { left: 26, right: 26, top: 42, road: 46 };
  const plotW = Math.max(180, width - pad.left - pad.right);
  const plotH = Math.min(320, Math.max(180, plotW * 0.46));
  const height = pad.top + plotH + pad.road + 22;
  const { pieces, total, left, leftBox } = landShares(areaSqYd, projects, plotW, plotH);
  const x0 = pad.left, y0 = pad.top;
  const used = total - left;
  const label = `Plan of the plot, ${num(total)} sq yd: ${pieces.map((p) => `${p.project.projectName} ${num(p.area)}`).concat(left > 0 ? `${num(left)} left` : []).join(", ")}`;

  return (
    <figure className="d3-land">
      <div ref={boxRef}>
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
          <defs>
            <pattern id="d3-land-fine" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M12 0H0V12" className="d3-grid" /></pattern>
            <pattern id="d3-land-coarse" width="60" height="60" patternUnits="userSpaceOnUse"><rect width="60" height="60" fill="url(#d3-land-fine)" /><path d="M60 0H0V60" className="d3-grid strong" /></pattern>
            <pattern id="d3-land-left" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V10" className="d3-hatch" /></pattern>
          </defs>
          <rect width={width} height={height} fill="url(#d3-land-coarse)" />

          {/* the road along the front */}
          <path className="d3-land-road" d={`M0 ${y0 + plotH + 14}H${width}M0 ${y0 + plotH + 48}H${width}`} />
          <path className="d3-land-road middle" d={`M0 ${y0 + plotH + 31}H${width}`} />
          <text className="d3-land-road-name" x={x0 + 34} y={y0 + plotH + 35}>Road</text>
          <text className="d3-land-total" x={x0 + plotW / 2} y="25">Whole plot, {num(total)} sq yd</text>

          {pieces.map((p, i) => <Share key={p.project.projectId ?? i} piece={p} number={i + 1} x0={x0} y0={y0} total={total} />)}
          {leftBox && leftBox.w > 1 && (
            <g>
              <rect className="d3-land-left" x={x0 + leftBox.x} y={y0} width={leftBox.w} height={plotH} fill="url(#d3-land-left)" />
              <ShareText lines={["Left", `${num(left)} sq yd`, percent(left, total)]} short="Left" box={{ x: x0 + leftBox.x, y: y0, w: leftBox.w, h: plotH }} />
            </g>
          )}
          {/* the boundary, as a surveyor draws it: long and short dashes, with a peg at each corner */}
          <rect className="d3-land-edge" x={x0} y={y0} width={plotW} height={plotH} />
          {[[0, 0], [plotW, 0], [0, plotH], [plotW, plotH]].map(([x, y]) => (
            <g key={`${x},${y}`} className="d3-land-peg"><circle cx={x0 + x} cy={y0 + y} r="5" /><circle cx={x0 + x} cy={y0 + y} r="1.5" className="dot" /></g>
          ))}
        </svg>
      </div>
      <figcaption>
        <ul>
          {pieces.map((p, i) => (
            <li key={p.project.projectId ?? i}>
              <span className="d3-land-no">{i + 1}</span>
              {projectPath ? <Link to={projectPath(p.project)}>{p.project.projectName}</Link> : <span className="name">{p.project.projectName}</span>}
              <b>{num(p.area)} sq yd</b><span className="part">{percent(p.area, total)}</span>
            </li>
          ))}
          <li className="left">
            <span className="d3-land-no" aria-hidden="true" /><span className="name">{left > 0 ? "Left for later" : "Nothing left"}</span>
            <b>{num(left)} sq yd</b><span className="part">{percent(left, total)}</span>
          </li>
        </ul>
        <span className="visually-hidden">{plural(pieces.length, "project")} on {num(used)} sq yd</span>
      </figcaption>
    </figure>
  );
}

function Share({ piece, number, x0, y0, total }) {
  const box = { x: x0 + piece.x, y: y0 + piece.y, w: piece.w, h: piece.h };
  const inset = Math.min(7, box.w / 6, box.h / 6);
  return (
    <g className="d3-land-piece" style={{ "--n": number - 1 }}>
      <rect className="d3-land-share" x={box.x} y={box.y} width={box.w} height={box.h} />
      <rect className="d3-land-inner" x={box.x + inset} y={box.y + inset} width={Math.max(0, box.w - 2 * inset)} height={Math.max(0, box.h - 2 * inset)} />
      <ShareText lines={[piece.project.projectName, `${num(piece.area)} sq yd`, percent(piece.area, total)]} short={String(number)} box={box} />
    </g>
  );
}

// Writes as much as fits: name (on two lines if needed), size and share. A small piece gets only its number in the list.
function ShareText({ lines, short, box }) {
  if (lines.length > 2 && lines[1].length * 7.4 > box.w - 18) lines = [lines[0], lines[2]]; // no room for the size
  const wide = (text, size) => text.length * size * 0.6;
  const space = box.w - 24, // inside the dashed line
    x = box.x + box.w / 2;
  let name = [lines[0]];
  if (wide(lines[0], 16) > space) {
    const words = lines[0].split(" ");
    name = [];
    for (const word of words) {
      const last = name[name.length - 1];
      if (last && wide(`${last} ${word}`, 16) <= space) name[name.length - 1] = `${last} ${word}`; else name.push(word);
    }
  }
  const rest = lines.slice(1);
  const height = name.length * 18 + rest.length * 17;
  if (name.length > 3 || name.some((l) => wide(l, 16) > space) || rest.some((l) => wide(l, 13) > space) || height > box.h - 14) {
    return short && box.w > 14 && box.h > 16 ? <text className="d3-land-text name" x={x} y={box.y + box.h / 2 + 5}>{short}</text> : null;
  }
  let y = box.y + box.h / 2 - height / 2 + 14;
  return (
    <g>
      {name.map((l, i) => <text key={i} className="d3-land-text name" x={x} y={y + i * 18}>{l}</text>)}
      {rest.map((l, i) => { const at = y + name.length * 18 + i * 17; return <text key={l} className="d3-land-text" x={x} y={at}>{l}</text>; })}
    </g>
  );
}
