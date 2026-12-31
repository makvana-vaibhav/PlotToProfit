// Turns the layout of a building (plan.js) into a list of boxes for the 3D model.
// An architect's card model is made of boxes, and so is this one: slabs, walls, windows, balconies,
// awnings, the parapet and the water tank are all boxes of different sizes. No three.js here, only numbers.
//
// The front is a white frame: the slabs and the walls between the units stick out, and each unit's own wall,
// in the colour of its status, lies back in its opening. So the picture stays calm however many are sold.
//
// A part is { key, level, unit, x, y, z, w, h, d, colour, ... } in feet:
//   x, z    its corner on the building's plan; y is measured from the floor it belongs to
//   level   the floor it moves with: 0 is the ground floor, floors.length is the roof, -1 the plinth
//   colour  a name in theme.js, or the unit's status
//   when    "solid": only while the floor is closed. "open": only while the floor is cut open. Otherwise always
//   ghost   not built yet: a light dashed outline, with few lines, so that what stands behind shows through
//   stuff   what it is made of: "card" (left out), "glass", "wall", "rail" or "ground" (boxes.js draws each its own way)
//   panes   how many window panes (or stripes) to draw on it; the part after the dot is a chance number for its curtain
//   tilt    slope of an awning; ink: how strong its outline is
//   pull    1 or -1: the direction the unit slides out when it is selected

import { furnitureOf } from "./furniture.js";
import { roomsOf } from "./plan.js";

export const SLAB = 0.9;          // thickness of a floor slab
const EDGE = 1.3;                 // the slabs and the frame stick out this far past the walls
const LEDGE = 3.4;                // and the ledge between shops and flats this far
const WALL_CUT = 4.2;             // height of the walls when a floor is cut open
export const ROOF_HEIGHT = 19;     // up to the top of the water tank

// How high a part stands while its floor goes up (grow 0 to 1) and while it is cut open (cut 0 to 1).
// Think of a line moving up or down: everything above it isn't there.
export function standing(part, floorHeight, grow, cut) {
  if (grow <= 0) return 0;
  let top = part.y + part.h;
  if (grow < 1) top = Math.min(top, floorHeight * grow);
  if (part.when === "solid") top = Math.min(top, (floorHeight + 1) * (1 - cut));
  if (part.when === "open") top = Math.min(top, part.y + part.h * cut);
  return Math.max(0, top - part.y);
}

// A number between 0 and 1 that only looks random: the same window always gets the same curtain
const chance = (...parts) => { const n = Math.sin(parts.reduce((t, p, i) => t + p * (12.9898 + i * 65.233), 1.7)) * 43758.5453; return n - Math.floor(n); };
const windowPanes = (count, ...where) => count + 0.02 + chance(...where) * 0.95;

export function buildingParts(plan) {
  const parts = [];
  const add = (part) => { parts.push(part); };
  const levels = plan.floors.length;
  if (plan.type === "terrace") {
    if (!plan.floors[0].items.length) return parts;
    plan.floors.forEach((floor) => terraceFloor(add, plan, floor));
    terraceRoof(add, plan, levels);
  } else {
    plinth(add, plan);
    plan.floors.forEach((floor) => blockFloor(add, plan, floor));
    blockRoof(add, plan, levels);
  }
  return parts;
}

// ---------- Residential and commercial blocks ----------

function plinth(add, plan) {
  const from = plan.slabFrom;
  add({ key: "plinth", level: -1, x: -2.2, y: 0, z: from - 2.2, w: plan.length + 4.4, h: 1.5, d: plan.depth - from + 4.4, colour: "core" });
  add({ key: "step", level: -1, x: -3.6, y: 0, z: from - 3.6, w: plan.length + 7.2, h: 0.75, d: plan.depth - from + 7.2, colour: "core" });
}

function blockFloor(add, plan, floor) {
  const L = floor.index, ghost = !floor.built, h = floor.height;
  const { length, depth, slabFrom } = plan;
  const key = (name) => `${L}|${name}`;
  const solid = !ghost || floor.inProgress; // the frame of the floor in progress stands already
  const slab = { level: L, x: -EDGE, y: 0, z: slabFrom - EDGE, w: length + 2 * EDGE, d: depth - slabFrom + 2 * EDGE, colour: "card" };
  if (solid) add({ ...slab, key: key("slab"), h: SLAB });
  else { // one outline for the whole floor, and a thin slab once it is cut open
    add({ ...slab, key: key("storey"), h, ghost: true, when: "solid", ink: 0.8 });
    add({ ...slab, key: key("slab"), h: SLAB, when: "open" });
  }

  // Where the flats begin above the shops and offices, a ledge goes round the building
  if (!ghost && L > 0 && !floor.commercial && floor.items.length && plan.floors[L - 1].commercial) {
    const out = LEDGE - EDGE;
    add({ ...slab, key: key("ledge"), x: slab.x - out, y: -0.35, z: slab.z - out, w: slab.w + 2 * out, h: 0.7, d: slab.d + 2 * out });
  }

  for (const item of floor.items) unitParts(add, item, L, h, ghost);

  if (floor.core) coreParts(add, plan, floor, ghost);

  // The ends of the corridor, a little back from the walls, with a window
  const hall = floor.corridors[0];
  if (hall && !ghost) {
    if (hall.lobby) { // two flats a floor: the lobby between them looks to the road
      add({ key: key("lobby"), level: L, x: hall.x, y: SLAB, z: depth - 2.5, w: hall.w, h: h - SLAB, d: 0.5, colour: "core", stuff: "wall", when: "solid" });
      add({ key: key("lobby glass"), level: L, x: hall.x + hall.w * 0.2, y: L ? 2.6 : SLAB, z: depth - 2.1, w: hall.w * 0.6, h: L ? 6 : 7.6, d: 0.3, colour: "glass", stuff: "glass", panes: windowPanes(3, L, 1), when: "solid" });
      if (L === 0) add({ key: "canopy", level: 0, x: hall.x - 0.5, y: 9, z: depth - 2.5, w: hall.w + 1, h: 0.7, d: 8.5, colour: "card", when: "solid" });
    } else {
      for (const [side, x] of [["left", 1.2], ["right", length - 1.6]]) {
        add({ key: key(`hall ${side}`), level: L, x, y: SLAB, z: hall.z, w: 0.4, h: h - SLAB, d: hall.d, colour: "core", stuff: "wall", when: "solid" });
        add({ key: key(`hall glass ${side}`), level: L, x: x + (side === "left" ? -0.2 : 0.2), y: L ? 2.6 : SLAB, z: hall.z + hall.d / 2 - 1.9, w: 0.4, h: L ? 5.6 : 7.4, d: 3.8, colour: "glass", stuff: "glass", panes: windowPanes(2, L, x), when: "solid" });
      }
    }
  }

  // Open parts: columns, and a railing upstairs
  const frame = floor.inProgress ? [{ x: 0, z: slabFrom, w: length, d: depth - slabFrom }] : ghost ? [] : floor.open;
  frame.forEach((open, i) => columns(add, open, L, h, `${key("column")} ${i}`, floor.inProgress));
  if (L > 0 && !ghost) for (const [i, open] of floor.open.entries()) railing(add, open, plan, L, key(`rail ${i}`));
  if (floor.inProgress) scaffold(add, plan, floor);
}

// The box of one unit with everything on its outside walls, and its rooms for when the floor is cut open
function unitParts(add, item, level, h, ghost) {
  const status = item.unit.status || "Available";
  const id = `${level}|${item.key}`;
  const pull = item.facing === "front" ? 1 : -1;
  const base = { level, unit: item.key, pull };
  const top = h - SLAB;
  add({ ...base, key: `${id}|box`, body: true, x: item.x, y: SLAB, z: item.z, w: item.w, h: top, d: item.d, colour: status, stuff: "wall", ghost, when: "solid", ink: ghost ? (status === "Available" ? 0.3 : 0.7) : 1 });

  const inside = roomsOf(item);
  if (!ghost) {
    const isShop = item.kind === "shop" && item.ground;
    inside.windows.forEach((p, i) => {
      const size = p.to - p.from;
      let low = 2.5, high = 7.9;                                        // feet above the floor
      if (p.small) { low = 5.2; high = 7.9; }                          // a bathroom
      if (p.tall) { low = 0.1; high = 8.1; }                           // the door to the balcony
      if (p.glazed) { low = isShop ? 0.3 : 2.9; high = isShop ? 8.7 : h - 2; } // a shop front, an office
      const panes = p.small ? 1 : Math.max(2, Math.round(size / (p.glazed ? 4 : 2.8)));
      add({ ...base, key: `${id}|window ${i}`, ...onWall(item, p.side, p.from, p.to, 0.2), y: SLAB + low, h: high - low, colour: "glass", stuff: "glass", panes: windowPanes(panes, item.x, level, i), when: "solid" });
    });
    // The frame: the wall between two units comes forward to the edge of the slab
    if (item.kind !== "house") {
      for (const side of item.outside.back ? ["front", "back"] : ["front"]) for (const [n, u, end] of [[0, 0, item.outside.left], [1, item.w, item.outside.right]]) {
        const from = u ? u - 0.4 : end ? -EDGE : -0.4, to = u ? (end ? u + EDGE : u + 0.4) : 0.4;
        add({ level, key: `${id}|frame ${side} ${n}`, ...onWall(item, side, from, to, EDGE), y: SLAB, h: top, colour: "card", when: "solid" });
      }
    }
    if (isShop) {
      const door = inside.doors.find((o) => o.main && o.side === "front");
      if (door) add({ ...base, key: `${id}|door`, ...onWall(item, "front", door.x, door.x + door.size, 0.14), y: SLAB + 0.1, h: 8.4, colour: "glass", stuff: "glass", panes: 2, when: "solid" });
      add({ ...base, key: `${id}|sign`, ...onWall(item, "front", 0.6, item.w - 0.6, 0.7), y: SLAB + 9.3, h: 1.9, colour: "card", when: "solid" });
      add({ ...base, key: `${id}|awning`, ...onWall(item, "front", 0.6, item.w - 0.6, 4.8), y: SLAB + 8.1, h: 0.22, colour: "card", panes: Math.max(4, Math.round(item.w / 1.7)), tilt: item.facing === "front" ? 0.26 : -0.26, when: "solid" });
    } else if (item.kind === "shop" || item.kind === "office") {
      // Slim upright fins in front of the windows of offices, and of shops upstairs
      const count = Math.max(2, Math.round(item.w / 5));
      for (let i = 1; i < count; i++) add({ ...base, key: `${id}|fin ${i}`, ...onWall(item, "front", (item.w * i) / count - 0.14, (item.w * i) / count + 0.14, 1.1), y: SLAB, h: top, colour: "card", when: "solid" });
    }
    if (inside.balcony) balcony(add, item, inside.balcony, base, id);
  }

  // Cut open: a floor in the unit's colour, low walls and some furniture
  add({ ...base, key: `${id}|floor`, x: item.x, y: SLAB, z: item.z, w: item.w, h: 0.15, d: item.d, colour: status, when: "open", ink: 0.6 });
  inside.walls.forEach((wall, i) => {
    const t = wall.outer ? 0.3 : 0.18;
    const box = insideBox(item, Math.min(wall.x1, wall.x2) - (wall.y1 === wall.y2 ? 0 : t), Math.min(wall.y1, wall.y2) - (wall.x1 === wall.x2 ? 0 : t), Math.abs(wall.x2 - wall.x1) + (wall.y1 === wall.y2 ? 0 : 2 * t), Math.abs(wall.y2 - wall.y1) + (wall.x1 === wall.x2 ? 0 : 2 * t));
    add({ ...base, key: `${id}|wall ${i}`, ...box, y: SLAB, h: wall.low ? 2.6 : WALL_CUT, colour: wall.low ? "glass" : "card", when: "open" });
  });
  inside.rooms.forEach((room, r) => furnitureOf(room, inside.doors).forEach((shape, i) => {
    if (shape.w > 0.3 && shape.d > 0.3) add({ ...base, key: `${id}|thing ${r} ${i}`, ...insideBox(item, shape.x, shape.y, shape.w, shape.d), y: SLAB, h: Math.min(1.9, 1 + (shape.w * shape.d) / 24), colour: "core", when: "open", ink: 0.6 });
  }));
}

// A box on the outside of a wall. Sides are the unit's own: "front" is the side with the balcony.
function onWall(item, side, from, to, out) {
  const front = item.facing === "front";
  const IN = 0.1;
  if (side === "front" || side === "back") {
    const outwardZ = (side === "front") === front ? 1 : -1;
    const wall = outwardZ > 0 ? item.z + item.d : item.z;
    return { x: item.x + from, w: to - from, z: outwardZ > 0 ? wall - IN : wall - out, d: out + IN };
  }
  const z0 = front ? item.z + item.d - to : item.z + from;
  return { x: side === "left" ? item.x - out : item.x + item.w - IN, w: out + IN, z: z0, d: to - from };
}

function insideBox(item, u, v, w, d) {
  return { x: item.x + u, z: item.facing === "front" ? item.z + item.d - v - d : item.z + v, w, d };
}

// A slab with a railing of frosted glass
function balcony(add, item, b, base, id) {
  const t = 0.2, high = 3.3;
  add({ ...base, key: `${id}|balcony`, ...onWall(item, "front", b.from, b.to, b.depth), y: 0.2, h: 0.6, colour: "card" });
  const wall = onWall(item, "front", b.from + 0.12, b.to - 0.12, b.depth - 0.12);
  const outer = item.facing === "front" ? wall.z + wall.d - t : wall.z;
  add({ ...base, key: `${id}|balcony front`, x: wall.x, z: outer, w: wall.w, d: t, y: 0.8, h: high, colour: "rail", stuff: "rail", panes: Math.max(2, Math.round(wall.w / 4)) });
  for (const [n, x] of [[0, wall.x], [1, wall.x + wall.w - t]]) add({ ...base, key: `${id}|balcony side ${n}`, x, z: wall.z, w: t, d: wall.d, y: 0.8, h: high, colour: "rail", stuff: "rail" });
}

// Stairs and lift: a plain shaft with a tall window on the stairs
function coreParts(add, plan, floor, ghost) {
  const c = floor.core, L = floor.index, h = floor.height;
  const key = (name) => `${L}|core ${name}`;
  if (plan.slabFrom > 0 && !ghost) add({ key: key("slab"), level: L, x: c.x - EDGE, y: 0, z: -EDGE, w: c.w + 2 * EDGE, h: SLAB, d: plan.slabFrom + EDGE, colour: "card" });
  add({ key: key("shaft"), level: L, x: c.x, y: SLAB, z: -0.8, w: c.w, h: h - SLAB, d: c.d + 0.8, colour: "core", stuff: "wall", ghost, when: "solid", ink: ghost ? 0.3 : 1 });
  if (!ghost) add({ key: key("window"), level: L, x: c.x + 2.2, y: SLAB + 0.6, z: -1, w: 4, h: h - 1.8, d: 0.4, colour: "glass", stuff: "glass", panes: 2, when: "solid" });
  // Cut open: low walls, steps and the lift
  const low = (name, x, z, w, d, high = WALL_CUT, colour = "card") => add({ key: key(name), level: L, x, z, w, d, y: SLAB, h: high, colour, when: "open" });
  low("wall a", c.x - 0.3, -0.3, 0.6, c.d + 0.3); low("wall b", c.x + c.w - 0.3, -0.3, 0.6, c.d + 0.3); low("wall c", c.x, -0.3, c.w, 0.6);
  const stairWidth = Math.min(8.5, c.w), run = Math.min(13, c.d - 2);
  for (let i = 0; i < 9; i++) for (const side of [0, 1]) {
    low(`step ${side}${i}`, c.x + 0.4 + side * (stairWidth / 2 - 0.2), 1 + (i * (run - 1)) / 9, stairWidth / 2 - 0.5, (run - 1) / 9, 0.5 + (side ? 9 - i : i) * 0.4, "core");
  }
  for (let i = 0; i < floor.lifts; i++) low(`lift ${i}`, c.x + stairWidth + i * 6.5 + 0.5, c.d - 6, 5.5, 5.5, WALL_CUT, "tank");
}

function columns(add, open, level, h, key, everyFloor) {
  if (open.w < 3 || open.d < 3) return;
  const across = Math.max(1, Math.round(open.w / 15)), deep = Math.max(1, Math.round(open.d / 17));
  const t = 1.3;
  for (let i = 0; i <= across; i++) for (let j = 0; j <= deep; j++) {
    if (everyFloor && i > 0 && i < across && j > 0 && j < deep) continue; // only round the edge
    add({ key: `${key} ${i} ${j}`, level, x: open.x + (i * (open.w - t)) / across, z: open.z + (j * (open.d - t)) / deep, w: t, d: t, y: SLAB, h: h - SLAB, colour: "card" });
  }
}

// A railing on those sides of an open terrace that are on the edge of the building
function railing(add, open, plan, level, key) {
  const t = 0.3, h = 3.4, near = (a, b) => Math.abs(a - b) < 0.6;
  const rail = (name, box) => add({ key: `${key} ${name}`, level, y: SLAB, h, colour: "rail", stuff: "rail", panes: Math.max(2, Math.round(Math.max(box.w, box.d) / 5)), ...box });
  if (near(open.x, 0)) rail("left", { x: open.x, z: open.z, w: t, d: open.d });
  if (near(open.x + open.w, plan.length)) rail("right", { x: open.x + open.w - t, z: open.z, w: t, d: open.d });
  if (near(open.z, plan.slabFrom)) rail("back", { x: open.x, z: open.z, w: open.w, d: t });
  if (near(open.z + open.d, plan.depth)) rail("front", { x: open.x, z: open.z + open.d - t, w: open.w, d: t });
}

// Bamboo scaffolding round the floor being built: poles, rails and a plank to stand on
function scaffold(add, plan, floor) {
  const L = floor.index, out = 3.4, t = 0.3, high = floor.height + 4;
  const x0 = -out, x1 = plan.length + out, z0 = plan.slabFrom - out, z1 = plan.depth + out;
  const part = (key, box) => add({ key: `${L}|scaffold ${key}`, level: L, colour: "frame", ink: 0.5, ...box });
  const alongX = Math.max(2, Math.round((x1 - x0) / 11)), alongZ = Math.max(2, Math.round((z1 - z0) / 11));
  for (let i = 0; i <= alongX; i++) {
    const x = x0 + ((x1 - x0) * i) / alongX;
    part(`front ${i}`, { x, z: z1, w: t, d: t, y: -5, h: high + 5 }); part(`back ${i}`, { x, z: z0, w: t, d: t, y: -5, h: high + 5 });
  }
  for (let i = 1; i < alongZ; i++) {
    const z = z0 + ((z1 - z0) * i) / alongZ;
    part(`left ${i}`, { x: x0, z, w: t, d: t, y: -5, h: high + 5 }); part(`right ${i}`, { x: x1, z, w: t, d: t, y: -5, h: high + 5 });
  }
  for (const [n, y] of [[0, -1.5], [1, 5], [2, 10.5]]) {
    part(`rail front ${n}`, { x: x0, z: z1, w: x1 - x0, d: t, y, h: t }); part(`rail back ${n}`, { x: x0, z: z0, w: x1 - x0, d: t, y, h: t });
    part(`rail left ${n}`, { x: x0, z: z0, w: t, d: z1 - z0, y, h: t }); part(`rail right ${n}`, { x: x1, z: z0, w: t, d: z1 - z0, y, h: t });
  }
  part("plank front", { x: x0, z: z1 - 1.6, w: x1 - x0, d: 1.6, y: 0.2, h: 0.25 });
  part("plank right", { x: x1 - 1.6, z: z0, w: 1.6, d: z1 - z0, y: 0.2, h: 0.25 });
}

function blockRoof(add, plan, level) {
  const last = plan.floors[level - 1];
  const ghost = !last.built;
  const { length, depth, slabFrom } = plan;
  const roof = (name, box, colour = "card") => add({ key: `roof ${name}`, level, colour, ghost, ink: ghost ? 0.5 : 1, ...box });
  const flat = { x: -EDGE, y: 0, z: slabFrom - EDGE, w: length + 2 * EDGE, d: depth - slabFrom + 2 * EDGE };
  if (ghost) { // planned: only the outline of the roof and of the stairs that come out on it
    roof("outline", { ...flat, h: 3.2 });
    if (last.core) roof("stairs", { x: last.core.x, y: 3.2, z: -0.8, w: last.core.w, h: 6.4, d: Math.min(last.core.d, 17) + 0.8 }, "core");
    return;
  }
  roof("slab", { ...flat, h: SLAB });
  roof("floor", { x: 0, y: SLAB, z: slabFrom, w: length, h: 0.12, d: depth - slabFrom, stuff: "ground", ink: 0 }, "roof");
  parapet(roof, "", -EDGE + 0.3, slabFrom - EDGE + 0.3, length + 2 * EDGE - 0.6, depth - slabFrom + 2 * EDGE - 0.6, 3.2);
  // The stairs come out on the roof; the water tank stands on top of them
  const c = last.core;
  if (c) {
    const d = Math.min(c.d, 17);
    roof("stairs", { x: c.x, y: slabFrom > 0 ? 0 : SLAB, z: -0.8, w: c.w, h: 8.6, d: d + 0.8, stuff: "wall" }, "core");
    roof("stairs top", { x: c.x - 0.8, y: 9.2, z: -1.6, w: c.w + 1.6, h: 0.6, d: d + 2.4 });
    roof("door", { x: c.x + 1.6, y: SLAB, z: d - 0.1, w: 3, h: 6.6, d: 0.35, stuff: "glass" }, "glass");
    for (const [i, x] of [c.x + 1, c.x + Math.min(c.w, 15) - 2].entries()) for (const [j, z] of [1, 8.4].entries()) roof(`leg ${i}${j}`, { x, y: 9.8, z, w: 0.7, h: 2.4, d: 0.7 });
    roof("tank", { x: c.x + 0.4, y: 12.2, z: 0.4, w: Math.min(c.w, 15) - 0.8, h: 4.6, d: 9.2 });
  } else {
    roof("tank", { x: length * 0.12, y: SLAB, z: slabFrom + 3, w: 7, h: 4, d: 6 });
  }
  // Two storage tanks, the black plastic kind on every roof
  if (length > 40 && depth - slabFrom > 24) {
    for (const i of [0, 1]) roof(`drum ${i}`, { x: length * 0.74 + i * 6.4, y: SLAB, z: slabFrom + (depth - slabFrom) * 0.3, w: 5, h: 5.4, d: 5, round: true }, "tank");
    // Solar panels along the front of the roof, leaning to the sun
    const count = Math.min(7, Math.floor((length - 14) / 7.4)), from = depth - Math.min(15, (depth - slabFrom) * 0.36);
    for (let i = 0; i < count; i++) for (const row of [0, 1]) roof(`solar ${i}${row}`, { x: 7 + i * 7.4, y: SLAB + 1.2, z: from + row * 5.6, w: 6.6, h: 0.24, d: 4, panes: 4, tilt: 0.3 }, "solar");
  }
}

// Low walls round a roof, with a thin cap on top
function parapet(add, name, x, z, w, d, high) {
  const t = 0.6, y = SLAB;
  for (const [side, box] of [["front", { x: x - 0.3, z: z + d - t - 0.3, w: w + 0.6, d: t + 0.6 }], ["back", { x: x - 0.3, z: z - 0.3, w: w + 0.6, d: t + 0.6 }],
    ["left", { x: x - 0.3, z: z + t + 0.3, w: t + 0.6, d: d - 2 * t - 0.6 }], ["right", { x: x + w - t - 0.3, z: z + t + 0.3, w: t + 0.6, d: d - 2 * t - 0.6 }]]) add(`${name}cap ${side}`, { y: y + high, h: 0.3, ...box });
  add(`${name}parapet front`, { x, y, z: z + d - t, w, h: high, d: t });
  add(`${name}parapet back`, { x, y, z, w, h: high, d: t });
  add(`${name}parapet left`, { x, y, z: z + t, w: t, h: high, d: d - 2 * t });
  add(`${name}parapet right`, { x: x + w - t, y, z: z + t, w: t, h: high, d: d - 2 * t });
}

// ---------- Row houses ----------

function terraceFloor(add, plan, floor) {
  const L = floor.index, h = floor.height, ghost = !floor.built;
  const solid = !ghost || floor.inProgress;
  for (const item of floor.items) {
    const id = `${L}|${item.key}`;
    add({ key: `${id}|slab`, level: L, x: item.x - (item.first ? 0.6 : 0), y: 0, z: item.z - 0.5, w: item.w + (item.first ? 0.6 : 0) + (item.last ? 0.6 : 0), h: SLAB, d: item.d + (L ? 1.9 : 1), colour: "card", ghost: !solid, ink: solid ? 1 : 0.6 });
    unitParts(add, item, L, h, ghost);
    const base = { level: L, unit: item.key, pull: 1 };
    // The wall between two houses, and at both ends of the row, comes forward like a frame
    if (!ghost) add({ ...base, key: `${id}|party wall`, x: item.x - (item.first ? 0.6 : 0.4), y: SLAB, z: item.z - 0.5, w: item.first ? 0.7 : 0.8, h: h - SLAB, d: item.d + 1.9, colour: "card", when: "solid" });
    if (!ghost && item.last) add({ ...base, key: `${id}|end wall`, x: item.x + item.w - 0.1, y: SLAB, z: item.z - 0.5, w: 0.7, h: h - SLAB, d: item.d + 1.9, colour: "card", when: "solid" });
    if (floor.inProgress && item.first) columns(add, { x: item.x, z: item.z, w: rowWidth(floor, item.row), d: item.d }, L, h, `${L}|column ${item.row}`, true);
    if (L === 0) houseFront(add, plan, item, id, ghost);
  }
}

const rowWidth = (floor, row) => floor.items.filter((i) => i.row === row).reduce((total, i) => total + i.w, 0);

// The front door with its canopy, and the little yard: low walls, a path and a gate gap
function houseFront(add, plan, item, id, ghost) {
  const front = item.z + item.d;
  const door = roomsOf(item).doors.find((o) => o.main);
  const doorX = item.x + (door ? door.x : item.w * 0.3), size = door ? door.size : 3;
  const base = { level: 0, unit: item.key, pull: 1 };
  if (!ghost) {
    add({ ...base, key: `${id}|front door`, x: doorX, y: SLAB, z: front - 0.1, w: size, h: 7.4, d: 0.3, colour: "wood", when: "solid" });
    add({ ...base, key: `${id}|front canopy`, x: doorX - 0.7, y: SLAB + 7.7, z: front - 0.1, w: size + 1.4, h: 0.35, d: 3.6, colour: "card", when: "solid" });
  }
  const yard = (name, box, colour = "card") => add({ key: `${id}|yard ${name}`, level: -1, colour, ghost: false, y: 0, h: 2.4, ...box });
  const end = front + plan.yard - 0.8;
  yard("side", { x: item.x - 0.2, z: front, w: 0.4, d: plan.yard - 0.8 });
  if (item.last) yard("side end", { x: item.x + item.w - 0.2, z: front, w: 0.4, d: plan.yard - 0.8 });
  yard("front a", { x: item.x, z: end - 0.4, w: Math.max(0.3, doorX - item.x - 0.3), d: 0.4 });
  yard("front b", { x: doorX + size + 0.3, z: end - 0.4, w: Math.max(0.3, item.x + item.w - doorX - size - 0.3), d: 0.4 });
  yard("path", { x: doorX, z: front, w: size, d: plan.yard + 0.6, h: 0.25 }, "mark");
}

function terraceRoof(add, plan, level) {
  const last = plan.floors[level - 1], ghost = !last.built;
  for (const item of last.items) {
    const roof = (name, box, colour = "card") => add({ key: `roof ${item.key} ${name}`, level, colour, ghost, ink: ghost ? 0.6 : 1, ...box });
    const over = [item.first ? 0.6 : 0, item.last ? 0.6 : 0];
    roof("slab", { x: item.x - over[0], y: 0, z: item.z - 0.5, w: item.w + over[0] + over[1], h: SLAB, d: item.d + 1.9 });
    if (ghost) continue;
    roof("floor", { x: item.x + 0.4, y: SLAB, z: item.z, w: item.w - 0.8, h: 0.12, d: item.d + 0.8, stuff: "ground", ink: 0 }, "roof");
    parapet(roof, "", item.x - over[0] + 0.3, item.z - 0.2, item.w + over[0] + over[1] - 0.6, item.d + 1.3, 2.4);
    const stairs = Math.min(8, item.w * 0.5);
    roof("stairs", { x: item.x + item.w - stairs - 0.8, y: SLAB, z: item.z + 1, w: stairs, h: 7.4, d: Math.min(10, item.d * 0.3), stuff: "wall" }, "core");
    roof("drum", { x: item.x + item.w - stairs / 2 - 3, y: SLAB + 7.4, z: item.z + 2.5, w: 4, h: 4, d: 4, round: true }, "tank");
  }
}

// ---------- The plot ----------

// The base the model stands on: the plot with its compound wall, lawns and drive, and the road in front
export function siteParts(site) {
  const { width, depth, places } = site;
  const w = width / 2, d = depth / 2, road = 26, rim = 9;
  const parts = [];
  const add = (key, x, y, z, bw, h, bd, colour, more) => { if (bw > 0 && bd > 0) parts.push({ key, x, y, z, w: bw, h, d: bd, colour, stuff: "ground", ...more }); };
  add("board", -w - rim, -4.2, -d - rim, width + 2 * rim, 3.2, depth + 2 * rim + road, "board");
  add("plot", -w, -1, -d, width, 1, depth, "plot");
  add("pavement", -w - rim, -1, d, width + 2 * rim, 0.7, 5, "mark");
  add("road", -w - rim, -1, d + 5, width + 2 * rim, 0.35, road - 3, "road", { ink: 0 });
  const dashes = Math.floor((width + 2 * rim) / 16);
  for (let i = 0; i < dashes; i++) add(`dash ${i}`, -w - rim + 4 + i * 16, -0.7, d + 5 + (road - 3) / 2 - 0.3, 8, 0.1, 0.6, "mark", { ink: 0 });
  // Compound wall, open in the middle of the road side
  const wall = 3.4, t = 0.7, gate = Math.min(26, width * 0.3), card = { stuff: "card" };
  add("wall back", -w, 0, -d, width, wall, t, "card", card);
  add("wall left", -w, 0, -d, t, wall, depth, "card", card);
  add("wall right", w - t, 0, -d, t, wall, depth, "card", card);
  add("wall front a", -w, 0, d - t, (width - gate) / 2, wall, t, "card", card);
  add("wall front b", gate / 2, 0, d - t, (width - gate) / 2, wall, t, "card", card);
  add("gate a", -gate / 2 - 1, 0, d - 1.2, 1.6, 6, 1.6, "card", card);
  add("gate b", gate / 2 - 0.6, 0, d - 1.2, 1.6, 6, 1.6, "card", card);
  // From the gate to the first building, with a lawn on both sides
  const front = places.length ? Math.max(...places.map((p) => p.z + p.plan.depth)) : -d + 6;
  const deep = d - front - 7;
  add("drive", -gate / 2 + 1, 0, front + 4, gate - 2, 0.12, d - front - 4, "road", { ink: 0 });
  add("lawn a", -w + 2.4, 0, front + 5, w - gate / 2 - 4, 0.3, deep, "lawn", { ink: 0.4 });
  add("lawn b", gate / 2 + 1.6, 0, front + 5, w - gate / 2 - 4, 0.3, deep, "lawn", { ink: 0.4 });
  // Two cars on the road, to give the size away
  car(add, "car a", w * 0.52, d + 9.6);
  car(add, "car b", -w * 0.38, d + 19.4);
  return parts;
}

// A small car, driving along the road: a body, a cabin and four wheels
function car(add, key, x, z) {
  const y = -0.65, card = { stuff: "card" };
  add(`${key} body`, x, y + 0.9, z, 14, 1.9, 5.8, "car", card);
  add(`${key} cabin`, x + 3, y + 2.8, z + 0.4, 7.4, 1.7, 5, "glass", { stuff: "glass", panes: 2 });
  add(`${key} roof`, x + 3.4, y + 4.5, z + 0.5, 6.6, 0.2, 4.8, "car", card);
  for (const [i, wx] of [1.8, 10].entries()) for (const [j, wz] of [-0.1, 5].entries()) add(`${key} wheel ${i}${j}`, x + wx, y, z + wz, 2.2, 2, 0.9, "tank", { ...card, ink: 0 });
}

// The crown of a tree: a few balls that grow into each other, { x, y, z, size } from the foot of the tree
export function treeCrown(tree, i) {
  const s = tree.size, turn = chance(i, 3) * 6.28;
  return [
    { x: 0, y: s * 1.75, z: 0, size: s * 1.5 },
    { x: Math.cos(turn) * s * 0.42, y: s * 1.35, z: Math.sin(turn) * s * 0.42, size: s * 1.15 },
    { x: -Math.cos(turn + 0.7) * s * 0.42, y: s * 1.45, z: -Math.sin(turn + 0.7) * s * 0.42, size: s * 1.05 },
  ];
}

// Trees along the edges of the plot, clear of the buildings: { x, z, size }
export function siteTrees(site) {
  const trees = [];
  const w = site.width / 2 - 6, d = site.depth / 2 - 6;
  // The same plot always gets the same trees: these numbers only look random
  const random = (i) => { const n = Math.sin(i * 127.1 + 311.7) * 43758.5453; return n - Math.floor(n); };
  const free = (x, z, size) => site.places.every((p) => x < p.x - size || x > p.x + p.plan.length + size || z < p.z - size || z > p.z + p.plan.depth + size);
  let n = 0;
  const line = (x0, z0, x1, z1) => {
    const length = Math.hypot(x1 - x0, z1 - z0), count = Math.max(1, Math.floor(length / 17));
    for (let i = 0; i <= count; i++) {
      n++;
      if (random(n) < 0.24 || trees.length > 60) continue;
      const t = (i + (random(n + 50) - 0.5) * 0.6) / count;
      const x = x0 + (x1 - x0) * Math.min(1, Math.max(0, t)), z = z0 + (z1 - z0) * Math.min(1, Math.max(0, t));
      const size = 4.2 + random(n + 99) * 2.6;
      if (free(x, z, size + 1.5) && Math.abs(x) + size * 0.4 < site.width / 2 && !trees.some((o) => Math.hypot(o.x - x, o.z - z) < (o.size + size) * 0.8)) trees.push({ x, z, size });
    }
  };
  const gate = Math.min(26, site.width * 0.3) / 2 + 7;
  line(-w, -d, w, -d);
  line(-w, -d + 16, -w, d);
  line(w, -d + 16, w, d);
  line(-w + 14, d, -gate, d);
  line(gate, d, w - 14, d);
  return trees;
}
