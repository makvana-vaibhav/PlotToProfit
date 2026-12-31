import { memo, useMemo, useRef } from "react";
import { num, plural, sqft } from "../lib/format.js";
import { furnitureOf, stairs } from "./furniture.js";
import { useWidth } from "./hooks.js";
import { floorName, isTerrace, onFloor, roomsOf, singleFloorPlan } from "./plan.js";
import { NOTE } from "./theme.js";
import "./three.css";

// A blueprint of one floor, drawn from the unit list: every unit to scale by its area, with the rooms
// its configuration implies, the corridor, stairs and lift, the measurements and a title strip.
//
//   <FloorPlan building={building} units={units} floor={2} selectedKey={key} onSelect={(key, unit) => ...} />
//
// Units may be the whole building's or the whole project's; only this building's floor is drawn.
// plan.js decides where everything goes (in feet); this file only turns feet into lines on the screen.
export default function FloorPlan({ building, units = [], floor = 0, selectedKey, onSelect, projectName }) {
  const boxRef = useRef(null);
  const width = useWidth(boxRef);

  const plan = useMemo(() => {
    const mine = units.filter((u) => u.buildingId == null || building.buildingId == null || u.buildingId === building.buildingId);
    return singleFloorPlan(building, mine, floor);
  }, [building, units, floor]);

  const terrace = isTerrace(building);
  const drawn = plan.floors.find((f) => f.index === floor) || plan.floors[0];
  const items = drawn?.items || [];
  const area = items.reduce((total, i) => total + (Number(i.unit.areaSqFt) || 0), 0);

  // As large as fits, but never so small that room names can't be read: then the drawing scrolls sideways
  const scale = Math.max(terrace ? 6 : 5.6, Math.min(13, (width - 96) / plan.length, 620 / plan.depth));
  // Balconies stick out past the building; the measurements go outside them
  const outside = items.some((i) => i.kind === "flat" && !i.ground) ? 4.5 * scale : 0;
  const margin = { left: 62, right: 34, top: 44 + outside, bottom: 84 + outside };
  const w = plan.length * scale, h = plan.depth * scale;
  const sheetW = Math.max(width, w + margin.left + margin.right), sheetH = h + margin.top + margin.bottom;
  const x0 = Math.max(margin.left, (sheetW - w) / 2), y0 = margin.top;
  const X = (feet) => x0 + feet * scale, Y = (feet) => y0 + feet * scale;

  const pen = Math.ceil(Math.max(0, ...items.flatMap((i) => [i.w, i.d]), drawn?.core?.w || 0, drawn?.core?.d || 0) * scale) + 1; // the longest wall, for the drawing motion

  const title = `${floorName(floor)}${building.buildingName ? `, ${building.buildingName}` : ""}`;

  return (
    <figure className="d3-plan" aria-label={`Floor plan: ${title}`}>
      <p className="d3-plan-note">{NOTE}</p>
      <div className="d3-plan-scroll" ref={boxRef} tabIndex={sheetW > width + 1 ? 0 : undefined} role={sheetW > width + 1 ? "group" : undefined} aria-label={sheetW > width + 1 ? "Floor plan, scrolls sideways" : undefined}>
        <svg width={sheetW} height={sheetH} viewBox={`0 0 ${sheetW} ${sheetH}`} role="group" aria-label={`${title}: ${plural(items.length, "unit")}`}>
          <defs>
            <pattern id="d3-fine" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M12 0H0V12" className="d3-grid" /></pattern>
            <pattern id="d3-coarse" width="60" height="60" patternUnits="userSpaceOnUse"><rect width="60" height="60" fill="url(#d3-fine)" /><path d="M60 0H0V60" className="d3-grid strong" /></pattern>
            <pattern id="d3-open" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V9" className="d3-hatch" /></pattern>
          </defs>
          <rect width={sheetW} height={sheetH} fill="url(#d3-coarse)" aria-hidden="true" />

          {/* A new key for every floor, so each one is drawn again when it opens (three.css, .d3-floor) */}
          <g key={`${building.buildingId}-${floor}`} className="d3-floor" style={{ "--pen": pen }}>
            <g aria-hidden="true">
              {terrace ? <Yards plan={plan} items={items} named={floor === 0} X={X} Y={Y} scale={scale} /> : (
                <>
                  <rect className="d3-slab" x={X(0)} y={Y(plan.slabFrom)} width={w} height={(plan.depth - plan.slabFrom) * scale} />
                  {(drawn?.open || []).map((o, i) => <OpenArea key={i} o={o} X={X} Y={Y} scale={scale} ground={floor === 0} />)}
                  <Corridor corridors={drawn?.corridors || []} core={drawn?.core} X={X} Y={Y} scale={scale} />
                  {drawn?.core && <Core core={drawn.core} lifts={plan.floors[0].lifts} depth={plan.depth} corridors={drawn.corridors} X={X} Y={Y} scale={scale} />}
                </>
              )}
            </g>

            {items.map((item) => (
              <Unit key={item.key} item={item} X0={x0} Y0={y0} scale={scale} selected={item.key === selectedKey} onSelect={onSelect} />
            ))}
          </g>

          <g aria-hidden="true">
            <Measurements plan={plan} items={items} terrace={terrace} from={Y(plan.depth) + outside} X={X} Y={Y} />
            <text className="d3-road-name" x={X(plan.length / 2)} y={sheetH - 14}>{terrace ? "Road" : "Road side"}</text>
            <NorthArrow x={sheetW - 34} y={34} />
            {!items.length && <text className="d3-plan-empty" x={sheetW / 2} y={Y(plan.depth * 0.62)}>No units on this floor yet</text>}
          </g>
        </svg>
      </div>
      <figcaption className="d3-title">
        <div className="d3-title-name"><b>{building.buildingName || "Building"}</b><span>{building.projectName || projectName || building.buildingType}</span></div>
        <div><span>Drawing</span><b>{floorName(floor)} plan</b></div>
        <div><span>{terrace ? "Houses" : "Units"}</span><b>{num(items.length)}</b></div>
        <div><span>Total area</span><b>{sqft(area)}</b></div>
        <div><span>Scale</span><ScaleBar scale={scale} /></div>
      </figcaption>
    </figure>
  );
}

// ---------- One unit ----------

const Unit = memo(function Unit({ item, X0, Y0, scale, selected, onSelect }) {
  const inside = roomsOf(item);
  const point = (u, v) => { const p = onFloor(item, u, v); return [X0 + p.x * scale, Y0 + p.z * scale]; };
  const box = (r) => { // a rectangle inside the unit, on the screen
    const [ax, ay] = point(r.x, r.y), [bx, by] = point(r.x + r.w, r.y + r.d);
    return { x: Math.min(ax, bx), y: Math.min(ay, by), width: Math.abs(bx - ax), height: Math.abs(by - ay) };
  };
  const line = (x1, y1, x2, y2) => { const [ax, ay] = point(x1, y1), [bx, by] = point(x2, y2); return `M${f(ax)} ${f(ay)}L${f(bx)} ${f(by)}`; };
  const whole = box({ x: 0, y: 0, w: item.w, d: item.d });
  const { unit } = item;
  const status = unit.status || "Available";
  const outer = Math.max(3, 0.62 * scale), inner = Math.max(1.6, 0.34 * scale);

  const walls = { outer: "", inner: "" };
  for (const wall of inside.walls) if (!wall.low) walls[wall.outer ? "outer" : "inner"] += line(wall.x1, wall.y1, wall.x2, wall.y2);
  let glass = "";
  for (const p of inside.windows) glass += windowPath(p, item, point, outer);
  let doors = "";
  for (const door of inside.doors) doors += doorPath(door, point, scale);

  // Furniture as one path. Left out when the drawing is too small for it.
  let things = "";
  if (scale > 5) {
    for (const room of inside.rooms) {
      for (const s of furnitureOf(room, inside.doors)) {
        if (s.r) { const [cx, cy] = point(s.cx, s.cy), r = s.r * scale; things += `M${f(cx - r)} ${f(cy)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0`; }
        else if (s.line) things += line(...s.line);
        else { const b = box(s); things += b.width < 0.5 || b.height < 0.5 ? line(s.x, s.y, s.x + s.w, s.y + s.d) : `M${f(b.x)} ${f(b.y)}h${f(b.width)}v${f(b.height)}h${f(-b.width)}Z`; }
      }
    }
  }

  // The unit's number goes into its largest living space; the other rooms carry their names
  const main = inside.rooms.reduce((best, r) => (weight(r) > weight(best) ? r : best));
  const press = onSelect ? () => onSelect(item.key, unit) : undefined;
  const label = [`${unit.unitNumber || "Unit without a number"}`, unit.configuration, sqft(unit.areaSqFt), status].filter(Boolean).join(", ");

  return (
    <g className={`d3-unit ${status}${selected ? " selected" : ""}${onSelect ? " can-press" : ""}`}
      {...(onSelect ? {
        role: "button", tabIndex: 0, "aria-pressed": selected, "aria-label": label, onClick: press,
        onKeyDown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); press(); } },
      } : { role: "img", "aria-label": label })}>
      <rect className="d3-unit-fill" {...whole} />
      {inside.balcony && <Balcony balcony={inside.balcony} box={box} scale={scale} />}
      <path className="d3-things" d={things} />
      <path className="d3-wall" d={walls.inner} strokeWidth={inner} />
      <path className="d3-wall outer" d={walls.outer} strokeWidth={outer} />
      <path className="d3-glass" d={glass} />
      <path className="d3-door" d={doors} />
      {inside.rooms.map((r, i) => r !== main && <RoomName key={i} room={r} box={box(r)} scale={scale} />)}
      <UnitName unit={unit} status={status} room={main} box={box(main)} scale={scale} />
      <rect className="d3-unit-edge" {...whole} />
    </g>
  );
});

const f = (n) => Math.round(n * 10) / 10;
const weight = (r) => r.w * r.d * (r.kind === "living" || r.kind === "hall" || r.kind === "shop" ? 3 : 1);

// A window: the two faces of the wall and the glass between them
function windowPath(p, item, point, thickness) {
  const upright = p.side === "left" || p.side === "right";
  const at = p.side === "front" || p.side === "left" ? 0 : p.side === "back" ? item.d : item.w;
  const [ax, ay] = upright ? point(at, p.from) : point(p.from, at);
  const [bx, by] = upright ? point(at, p.to) : point(p.to, at);
  const t = thickness / 2;
  return [-t, 0, t].map((o) => (upright ? `M${f(ax + o)} ${f(ay)}V${f(by)}` : `M${f(ax)} ${f(ay + o)}H${f(bx)}`)).join("")
    + (upright ? `M${f(ax - t)} ${f(ay)}h${f(2 * t)}M${f(ax - t)} ${f(by)}h${f(2 * t)}` : `M${f(ax)} ${f(ay - t)}v${f(2 * t)}M${f(bx)} ${f(ay - t)}v${f(2 * t)}`);
}

// A door: the leaf standing open, and the quarter circle it swings through
function doorPath(door, point, scale) {
  const leaf = (x, y, dx, dy, size) => {
    const [hx, hy] = point(x, y);                                                   // hinge
    const [ox, oy] = point(x + door.nx * size, y + door.ny * size);                 // end of the open leaf
    const [cx, cy] = point(x + dx * size, y + dy * size);                           // where it closes
    const turn = (ox - hx) * (cy - hy) - (oy - hy) * (cx - hx) > 0 ? 1 : 0;
    const r = f(size * scale);
    return `M${f(hx)} ${f(hy)}L${f(ox)} ${f(oy)}A${r} ${r} 0 0 ${turn} ${f(cx)} ${f(cy)}`;
  };
  if (!door.double) return leaf(door.x, door.y, door.dx, door.dy, door.size);
  const half = door.size / 2;
  return leaf(door.x, door.y, door.dx, door.dy, half) + leaf(door.x + door.dx * door.size, door.y + door.dy * door.size, -door.dx, -door.dy, half);
}

function Balcony({ balcony, box, scale }) {
  const b = box({ x: balcony.from, y: -balcony.depth, w: balcony.to - balcony.from, d: balcony.depth });
  return (
    <g>
      <rect className="d3-balcony" {...b} />
      {b.width > 54 && scale * balcony.depth > 13 && <text className="d3-room outdoors" x={b.x + b.width / 2} y={b.y + b.height / 2 + 4}>Balcony</text>}
    </g>
  );
}

// About how wide a text is, without measuring it (a letter of Mona Sans is a little over half as wide as high)
const textWidth = (text, size) => text.length * size * 0.56;

function RoomName({ room, box, scale }) {
  const size = 11;
  if (room.kind === "passage" || box.height < 13) return null;
  const words = room.name.split(" ");
  const middle = words.length > 1 ? Math.ceil(words.length / 2) : 1;
  const choices = [[room.name], words.length > 1 ? [words.slice(0, middle).join(" "), words.slice(middle).join(" ")] : null, [room.short]];
  const lines = choices.find((c) => c && c.every((l) => textWidth(l, size) < box.width - 6) && c.length * 13 < box.height);
  // A narrow room gets its name upright
  const upright = !lines && textWidth(room.short, size) < box.height - 6 && box.width > 13;
  if (!lines && !upright) return null;
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  if (upright) return <text className="d3-room" x={x} y={y + 4} transform={`rotate(-90 ${f(x)} ${f(y)})`}>{room.short}</text>;
  const sizeText = `${Math.round(room.w)} × ${Math.round(room.d)} ft`; // clear room sizes, only where there is space for them
  const showSize = room.kind !== "bath" && room.kind !== "stairs" && scale > 7 && box.height > lines.length * 13 + 34 && textWidth(sizeText, 10) < box.width - 8;
  return (
    <text className="d3-room" x={x} y={y + 4 - ((lines.length - 1) * 13) / 2 - (showSize ? 6 : 0)}>
      {lines.map((l, i) => <tspan key={i} x={x} dy={i ? 13 : 0}>{l}</tspan>)}
      {showSize && <tspan className="d3-room-size" x={x} dy={13}>{sizeText}</tspan>}
    </text>
  );
}

function UnitName({ unit, status, room, box, scale }) {
  const x = box.x + box.width / 2;
  const number = String(unit.unitNumber || "—");
  let size = 19;
  while (size > 10 && textWidth(number, size) > box.width - 13) size -= 1;
  const upright = textWidth(number, size) > box.width - 4 && box.height > box.width; // a very narrow unit
  const rows = [
    unit.configuration, sqft(unit.areaSqFt), status,
    room.kind === "living" && scale > 6 ? room.name : null,
  ].filter((t) => t && textWidth(t, 11.5) < box.width - 4);
  const room4 = Math.max(0, Math.floor((box.height - size - 8) / 14));
  const shown = upright ? [] : rows.slice(0, room4);
  const y = box.y + box.height / 2 - (shown.length * 14) / 2 + size * 0.35;
  return (
    <text className="d3-unit-name" x={x} y={y} transform={upright ? `rotate(-90 ${f(x)} ${f(box.y + box.height / 2)})` : undefined}>
      <tspan x={x} fontSize={size} className="number">{number}</tspan>
      {shown.map((t, i) => <tspan key={i} x={x} dy={i ? 14 : 15} className={t === status ? "status" : t === room.name ? "room" : ""}>{t}</tspan>)}
    </text>
  );
}

// ---------- The rest of the floor ----------

function Corridor({ corridors, core, X, Y, scale }) {
  const main = corridors[0];
  if (!main) return null;
  const name = main.lobby ? "Lobby" : "Corridor";
  const wide = main.w * scale, high = main.d * scale;
  // Beside the stairs rather than in front of them, where the lift doors are
  const x = main.lobby || !core ? main.x + main.w / 2 : core.x > main.w - core.x - core.w ? core.x / 2 : (core.x + core.w + main.x + main.w) / 2;
  return (
    <g>
      {corridors.map((c, i) => <rect key={i} className="d3-corridor" x={X(c.x)} y={Y(c.z)} width={c.w * scale} height={c.d * scale} />)}
      {wide > 70 && high > 16 && <text className="d3-room" x={X(x)} y={Y(main.z + main.d / 2) + 4}>{name}</text>}
    </g>
  );
}

function OpenArea({ o, X, Y, scale, ground }) {
  const w = o.w * scale, h = o.d * scale;
  if (w < 4 || h < 4) return null;
  const name = ground ? "Open area" : "Open terrace";
  return (
    <g>
      <rect className="d3-open" x={X(o.x)} y={Y(o.z)} width={w} height={h} fill="url(#d3-open)" />
      {w > 78 && h > 22 && <text className="d3-room" x={X(o.x) + w / 2} y={Y(o.z) + h / 2 + 4}>{name}</text>}
    </g>
  );
}

// Stairs against the outside wall, lifts beside the corridor
function Core({ core, lifts, X, Y, scale }) {
  const wall = Math.max(3, 0.62 * scale);
  const stairW = lifts ? Math.min(8.5, core.w) : core.w;
  const stairD = Math.min(15, core.d);
  const steps = stairs({ x: core.x + 0.5, y: 0.5, w: stairW - 1, d: stairD - 1.5 });
  const liftSize = Math.min(6.5, core.d);
  const px = (x, z, w, d) => ({ x: X(x), y: Y(z), width: w * scale, height: d * scale });
  let path = "";
  for (const s of steps) path += `M${f(X(s.line[0]))} ${f(Y(s.line[1]))}L${f(X(s.line[2]))} ${f(Y(s.line[3]))}`;
  return (
    <g className="d3-core">
      <rect className="d3-core-fill" {...px(core.x, 0, core.w, core.d)} />
      <path className="d3-things strong" d={path} />
      <path className="d3-wall" strokeWidth={wall} d={`M${f(X(core.x))} ${f(Y(core.d))}V${f(Y(0))}H${f(X(core.x + core.w))}V${f(Y(core.d))}`} />
      {lifts > 0 && <path className="d3-wall" strokeWidth={Math.max(1.6, 0.34 * scale)} d={`M${f(X(core.x + stairW))} ${f(Y(0))}V${f(Y(core.d - liftSize))}`} />}
      <text className="d3-room" x={X(core.x + stairW / 2)} y={Y(stairD * 0.45)}>Stairs</text>
      {Array.from({ length: lifts || 0 }, (_, i) => {
        const b = px(core.x + stairW + i * 6.5, core.d - liftSize, 6.5, liftSize);
        return (
          <g key={i}>
            <rect className="d3-lift" {...b} strokeWidth={Math.max(1.6, 0.34 * scale)} />
            <path className="d3-things strong" d={`M${f(b.x)} ${f(b.y)}l${f(b.width)} ${f(b.height)}m0 ${f(-b.height)}l${f(-b.width)} ${f(b.height)}`} />
            <text className="d3-room" x={b.x + b.width / 2} y={b.y + b.height / 2 + 4}>Lift</text>
          </g>
        );
      })}
      {lifts > 0 && core.d - liftSize > 5 && textWidth("Services", 11) < 6.5 * lifts * scale - 4 && <text className="d3-room" x={X(core.x + stairW + (6.5 * lifts) / 2)} y={Y((core.d - liftSize) / 2) + 4}>Services</text>}
    </g>
  );
}

// Front yards, back yards and the lanes of a row-house project
function Yards({ plan, items, named, X, Y, scale }) {
  return items.map((i) => (
    <g key={i.key}>
      <rect className="d3-yard" x={X(i.x)} y={Y(i.z + i.d)} width={i.w * scale} height={plan.yard * scale} />
      <rect className="d3-yard" x={X(i.x)} y={Y(i.z - plan.backYard)} width={i.w * scale} height={plan.backYard * scale} />
      {named && i.w * scale > 40 && <text className="d3-room outdoors" x={X(i.x + i.w / 2)} y={Y(i.z + i.d + plan.yard / 2) + 4}>Yard</text>}
    </g>
  ));
}

// 35.5 -> 35′ 6″
function feet(value) {
  const inches = Math.round(value * 12);
  return `${Math.floor(inches / 12)}′ ${inches % 12}″`;
}

// Measurements along the front (each unit, then the whole) and down the left side
function Measurements({ plan, items, terrace, from, X, Y }) {
  const row = items.filter((i) => i.facing === "front" && (!terrace || i.row === 0)).sort((a, b) => a.x - b.x);
  const chain = row.length > 1 && row.length <= 24;
  const top = Y(plan.slabFrom);
  return (
    <g className="d3-dims">
      {chain && row.map((i) => <Dimension key={i.key} x1={X(i.x)} x2={X(i.x + i.w)} y={from + 24} text={feet(i.w)} />)}
      <Dimension x1={X(0)} x2={X(plan.length)} y={from + (chain ? 48 : 28)} text={feet(plan.length)} strong />
      <DimensionUp y1={top} y2={Y(plan.depth)} x={X(0) - 26} text={feet(plan.depth - plan.slabFrom)} />
    </g>
  );
}

// A measurement line with a slanted tick at each end and its length in the middle
function Dimension({ x1, x2, y, text, strong }) {
  const fits = textWidth(text, 11) < x2 - x1 - 8;
  return (
    <g>
      <path d={`M${f(x1)} ${y}H${f(x2)}M${f(x1 - 4)} ${y + 4}l8 -8M${f(x2 - 4)} ${y + 4}l8 -8M${f(x1)} ${y - 9}v14M${f(x2)} ${y - 9}v14`} />
      {fits && <text className={strong ? "strong" : ""} x={(x1 + x2) / 2} y={y - 4}>{text}</text>}
    </g>
  );
}

function DimensionUp({ y1, y2, x, text }) {
  const middle = (y1 + y2) / 2;
  return (
    <g>
      <path d={`M${f(x)} ${f(y1)}V${f(y2)}M${f(x - 4)} ${f(y1 + 4)}l8 -8M${f(x - 4)} ${f(y2 + 4)}l8 -8M${f(x - 5)} ${f(y1)}h16M${f(x - 5)} ${f(y2)}h16`} />
      <text className="strong" x={x - 5} y={middle} transform={`rotate(-90 ${f(x - 5)} ${f(middle)})`}>{text}</text>
    </g>
  );
}

function NorthArrow({ x, y }) {
  return (
    <g className="d3-north" transform={`translate(${f(x)} ${y})`}>
      <circle r="13" /><path d="M0 -19 L5.5 8 L0 4 Z" className="solid" /><path d="M0 -19 L-5.5 8 L0 4 Z" />
      <text y="-22">N</text>
    </g>
  );
}

// A bar of 0, 10, 20 feet at the size of the drawing
function ScaleBar({ scale }) {
  const step = scale * 10;
  return (
    <svg className="d3-scale" width={step * 2 + 40} height="20" role="img" aria-label="Scale bar, 20 feet">
      <rect x="4" y="2" width={step} height="5" className="solid" /><rect x={4 + step} y="2" width={step} height="5" />
      <text x="4" y="18">0</text><text x={4 + step} y="18" textAnchor="middle">10</text><text x={4 + step * 2} y="18" textAnchor="middle">20 ft</text>
    </svg>
  );
}
