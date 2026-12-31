// The light line drawings of furniture inside the rooms of a floor plan: beds, sofas, kitchen counters,
// toilets. They help the eye tell the rooms apart. Only numbers here; FloorPlan.jsx draws them.
//
// Sizes are in feet, in the unit's own directions (see roomsOf in plan.js).
// Each shape is { x, y, w, d } for a box, { line: [x1, y1, x2, y2] } or { cx, cy, r } for a circle.
// The 3D model uses the boxes too, when it is cut open at a floor.

const NEAR = 0.05;

// The four walls of a room: how long each is, and whether a door is in it
function wallsOf(room, doors) {
  const hasDoor = (upright, at) => doors.some((o) => (upright
    ? o.dy === 1 && Math.abs(o.x - at) < NEAR && o.y < room.y + room.d - NEAR && o.y + o.size > room.y + NEAR
    : o.dx === 1 && Math.abs(o.y - at) < NEAR && o.x < room.x + room.w - NEAR && o.x + o.size > room.x + NEAR));
  return [
    { side: "left", length: room.d, reach: room.w, door: hasDoor(true, room.x) },
    { side: "right", length: room.d, reach: room.w, door: hasDoor(true, room.x + room.w) },
    { side: "back", length: room.w, reach: room.d, door: hasDoor(false, room.y + room.d) },
    { side: "front", length: room.w, reach: room.d, door: hasDoor(false, room.y) },
  ];
}

// Turns a wall round so that things are placed starting from the end furthest from the door
function awayFromDoor(room, wall, doors) {
  const upright = wall.side === "left" || wall.side === "right";
  const door = doors.find((o) => o.x > room.x - 1 && o.x < room.x + room.w + 1 && o.y > room.y - 1 && o.y < room.y + room.d + 1);
  if (!door) return wall;
  const at = upright ? door.y + (door.dy * door.size) / 2 - room.y : door.x + (door.dx * door.size) / 2 - room.x;
  return { ...wall, turned: at < wall.length / 2 };
}

// Places a box against a wall: `at` is how far along the wall it starts, `out` how far from the wall
function against(room, side, at, out, length, depth) {
  if (side === "left") return { x: room.x + out, y: room.y + at, w: depth, d: length };
  if (side === "right") return { x: room.x + room.w - out - depth, y: room.y + at, w: depth, d: length };
  if (side === "front") return { x: room.x + at, y: room.y + out, w: length, d: depth };
  return { x: room.x + at, y: room.y + room.d - out - depth, w: length, d: depth };
}

const pantry = kitchen; // the same counter and sink

export function furnitureOf(room, doors) {
  const inside = { x: room.x + 0.4, y: room.y + 0.4, w: room.w - 0.8, d: room.d - 0.8 }; // clear of the walls
  const walls = wallsOf(room, doors).map((w) => ({ ...w, length: w.length - 0.8, reach: w.reach - 0.8 }));
  const free = walls.filter((w) => !w.door);
  const make = { bed, living, kitchen, bath, shop, hall, cabin, pantry, store, wash, stairs }[room.kind];
  return make ? make(inside, free.length ? free : walls, room, doors) : [];
}

function bed(r, free, room) {
  if (/family/i.test(room.name)) return sofa(r, free);
  const wall = free.find((w) => w.length >= 6 && w.reach >= 9) || free.find((w) => w.length >= 4 && w.reach >= 7.5);
  if (!wall) return [];
  const width = wall.length >= 8 ? 5.4 : 3.4;
  const at = (wall.length - width) / 2;
  const shapes = [against(r, wall.side, at, 0, width, 6.6), against(r, wall.side, at, 1.9, width, 0)];
  const pillow = width > 4 ? (width - 1.2) / 2 : width - 0.8;
  shapes.push(against(r, wall.side, at + 0.4, 0.4, pillow, 1.1));
  if (width > 4) shapes.push(against(r, wall.side, at + 0.8 + pillow, 0.4, pillow, 1.1));
  if (at > 1.7) shapes.push(against(r, wall.side, at - 1.6, 0, 1.4, 1.4), against(r, wall.side, at + width + 0.2, 0, 1.4, 1.4));
  return shapes;
}

function sofa(r, free) {
  const wall = free.find((w) => (w.side === "left" || w.side === "right") && w.length >= 8 && w.reach >= 8) || free.find((w) => w.length >= 7 && w.reach >= 7);
  if (!wall) return [];
  const upright = wall.side === "left" || wall.side === "right";
  const at = upright ? Math.min(2, wall.length * 0.1) : (wall.length - 6.5) / 2;
  return [
    against(r, wall.side, at, 0, 6.5, 2.7), against(r, wall.side, at, 0.7, 6.5, 0),
    against(r, wall.side, at + 1.4, 3.7, 3.7, 1.8),
  ];
}

function living(r, free) {
  const shapes = sofa(r, free);
  if (r.d >= 19 && r.w >= 9) shapes.push(...table(r.x + r.w / 2 - 2.4, r.y + r.d * 0.81 - 1.4, 4.8, 2.8));
  return shapes;
}

// A table with chairs on its two long sides
function table(x, y, w, d) {
  const chairs = Math.max(1, Math.floor(w / 2.2));
  const shapes = [{ x, y, w, d }];
  for (let i = 0; i < chairs; i++) {
    const cx = x + ((i + 0.5) * w) / chairs - 0.65;
    shapes.push({ x: cx, y: y - 1.4, w: 1.3, d: 1.1 }, { x: cx, y: y + d + 0.3, w: 1.3, d: 1.1 });
  }
  return shapes;
}

function kitchen(r, free) {
  const long = [...free].sort((a, b) => b.length - a.length)[0];
  if (!long || long.reach < 4) return [];
  const shapes = [against(r, long.side, 0, 0, long.length, 2)];
  if (long.length > 5) {
    const sink = against(r, long.side, long.length * 0.62, 0.4, 1.8, 1.2);
    const hob = against(r, long.side, long.length * 0.2, 0.3, 2.2, 1.4);
    const across = long.side === "front" || long.side === "back";
    shapes.push(sink, { cx: hob.x + hob.w * (across ? 0.25 : 0.5), cy: hob.y + hob.d * (across ? 0.5 : 0.25), r: 0.45 }, { cx: hob.x + hob.w * (across ? 0.75 : 0.5), cy: hob.y + hob.d * (across ? 0.5 : 0.75), r: 0.45 });
  }
  return shapes;
}

function bath(r, free, room, doors) {
  const found = free.find((w) => w.length >= 3 && w.reach >= 3.2) || free[0];
  if (!found || Math.min(r.w, r.d) < 3) return [];
  const wall = awayFromDoor(r, found, doors);
  const place = (at, out, length, depth) => against(r, wall.side, wall.turned ? wall.length - at - length : at, out, length, depth);
  const shapes = [];
  let at = 0;
  if (wall.length > 7.6) { // the shower corner
    const tray = place(0, 0, 2.9, Math.min(wall.reach, 3.2));
    shapes.push(tray, { line: [tray.x, tray.y, tray.x + tray.w, tray.y + tray.d] }, { line: [tray.x + tray.w, tray.y, tray.x, tray.y + tray.d] });
    at = 3.2;
  }
  const seat = place(at + 1.05, 1.35, 0, 0);
  shapes.push(place(at + 0.3, 0, 1.5, 0.6), { cx: seat.x, cy: seat.y, r: 0.72 });
  if (wall.length > at + 4.4) {
    const basin = place(at + 2.5, 0, 1.6, 1.2);
    shapes.push(basin, { cx: basin.x + basin.w / 2, cy: basin.y + basin.d / 2, r: 0.4 });
  }
  return shapes;
}

function wash(r) {
  const size = Math.min(2.2, r.w, r.d);
  return size < 1.6 ? [] : [{ x: r.x, y: r.y, w: size, d: size }, { cx: r.x + size / 2, cy: r.y + size / 2, r: size * 0.32 }];
}

function shop(r) {
  const shapes = [];
  // Shelves down the side walls, a counter near the back
  if (r.w >= 7.5) shapes.push({ x: r.x, y: r.y + 1.5, w: 1.2, d: r.d - 3 }, { x: r.x + r.w - 1.2, y: r.y + 1.5, w: 1.2, d: r.d - 3 });
  if (r.d >= 9 && r.w >= 7.5) shapes.push({ x: r.x + r.w / 2 - Math.min(2.4, r.w * 0.2), y: r.y + r.d * 0.8, w: Math.min(4.8, r.w * 0.4), d: 1.4 });
  if (r.w >= 20) for (let x = r.x + 5; x + 4 < r.x + r.w - 4; x += 8) shapes.push({ x, y: r.y + r.d * 0.25, w: 3, d: r.d * 0.35 });
  return shapes;
}

function desk(x, y) {
  return [{ x, y, w: 4, d: 2 }, { x: x + 1.35, y: y + 2.3, w: 1.3, d: 1.1 }];
}

function hall(r) { // the work area of an office: rows of desks, but not in the very middle, where the name goes
  const shapes = [];
  const columns = Math.min(4, Math.floor(r.w / 6.5)), rows = Math.min(5, Math.floor(r.d / 6));
  for (let i = 0; i < columns; i++) {
    for (let j = 0; j < rows; j++) shapes.push(...desk(r.x + ((i + 0.5) * r.w) / columns - 2, r.y + ((j + 0.5) * r.d) / rows - 1.7));
  }
  return shapes;
}

function cabin(r, free, room) {
  if (r.w < 6.5 || r.d < 6) return [];
  if (/meeting/i.test(room.name)) return table(r.x + r.w * 0.2, r.y + r.d / 2 - 1.5, r.w * 0.6, 3);
  return [{ x: r.x + r.w / 2 - 2.4, y: r.y + r.d * 0.5 - 1, w: 4.8, d: 2.2 }, { x: r.x + r.w / 2 - 0.7, y: r.y + r.d * 0.5 - 2.7, w: 1.4, d: 1.3 }];
}

function store(r) {
  if (Math.min(r.w, r.d) < 3) return [];
  return [{ x: r.x, y: r.y, w: r.w, d: 1.2 }, { x: r.x, y: r.y + r.d - 1.2, w: r.w, d: 1.2 }];
}

// Two flights side by side, with the treads across them
export function stairs(r) {
  const longX = r.w >= r.d;
  const run = longX ? r.w : r.d, wide = longX ? r.d : r.w;
  const landing = Math.min(wide / 2, run * 0.24);
  const treads = Math.max(3, Math.floor((run - landing) / 1.05));
  const at = (along, across) => (longX ? [r.x + along, r.y + across] : [r.x + across, r.y + along]);
  const line = (a0, b0, a1, b1) => ({ line: [...at(a0, b0), ...at(a1, b1)] });
  const shapes = [line(0, wide / 2, run - landing, wide / 2)];
  for (let i = 0; i <= treads; i++) { const a = ((run - landing) * i) / treads; shapes.push(line(a, 0, a, wide)); }
  return shapes;
}
