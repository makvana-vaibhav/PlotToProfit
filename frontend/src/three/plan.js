// Works out where everything goes, from the unit list alone. No drawing here, only numbers, so the
// 3D model, the floor plan and the simple elevation all use the same layout.
//
// Everything is in feet. A building is laid out in its own rectangle:
//   x runs along the road, from 0 (left) to `length` (right),
//   z runs away from the back wall, from 0 (back) to `depth` (the front, towards the road).
//
//   buildingPlan(building, units)  -> every floor of a building, for the 3D model
//   singleFloorPlan(building, units, floor) -> one floor on its own, exactly to scale, for the 2D plan
//   roomsOf(item)                  -> the rooms, walls, doors and windows inside one unit
//   sitePlan(plans, landSqFt)      -> where the buildings stand on the plot
//   landShares(areaSqYd, projects, width, height) -> a plot cut into each project's share
//
// The layouts are guesses for illustration: the unit list has sizes, not drawings.

const CORRIDOR = 6;          // width of the corridor between the two rows of units
const STAIR_WIDTH = 8.5;
const STAIR_DEPTH = 15;
const LIFT_WIDTH = 6.5;
const YARD = 10;             // front yard of a row house
const BACK_YARD = 5;
const LANE = 16;             // the lane between two rows of houses
const EPS = 0.01;

const sum = (list, pick) => list.reduce((total, item) => total + pick(item), 0);
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

// ---------- Reading the unit list ----------

// Saved units have an id. Units that are still being typed don't, so their number is the key.
export function unitKey(unit) {
  return unit.unitId ?? unit.unitNumber;
}

export function floorName(index) {
  return index === 0 ? "Ground floor" : `Floor ${index}`;
}

const isCommercial = (item) => item.kind === "shop" || item.kind === "office";
export const isTerrace = (building) => building?.buildingType === "Row Houses";

// What a unit is, read from its type, configuration and size:
// "2BHK" -> 2 bedrooms, "1RK" or "Studio" -> none. An unknown configuration is guessed from the size.
export function readUnit(unit) {
  const text = String(unit.configuration || "");
  const kind = { Shop: "shop", Office: "office", "Row House": "house" }[unit.unitType] || "flat";
  let area = Number(unit.areaSqFt);
  if (!(area > 0)) area = kind === "house" ? 1000 : kind === "flat" ? 700 : 300; // nothing typed yet
  const found = text.match(/(\d+)(\.5)?\s*(bhk|bed|hk|rk|br)/i);
  let beds;
  if (/studio/i.test(text) || (found && /rk/i.test(found[3]))) beds = 0;
  else if (found) beds = clamp(Number(found[1]), 0, 6);
  else beds = area < 380 ? 0 : area < 750 ? 1 : area < 1250 ? 2 : area < 1900 ? 3 : 4;
  return { kind, beds, area, showroom: /show\s*room/i.test(text) || (kind === "shop" && area >= 1500) };
}

const byNumber = (a, b) => String(a.unitNumber ?? "").localeCompare(String(b.unitNumber ?? ""), "en", { numeric: true });

// Gives each unit the facts the layout needs. Two units typed with the same number still get different keys.
function prepare(units) {
  const seen = new Map();
  return [...units].sort(byNumber).map((unit, i) => {
    let key = unitKey(unit) || `unit ${i + 1}`;
    const times = (seen.get(key) || 0) + 1;
    seen.set(key, times);
    if (times > 1) key = `${key} (${times})`;
    const facts = readUnit(unit);
    // The narrowest front a unit of this kind can have
    const minWidth = facts.kind === "shop" ? 9 : facts.kind === "office" ? 10 : 13;
    return { key, unit, ...facts, minWidth };
  });
}

// ---------- One building ----------

// How many floors are finished. "Completed" means all of them, "Planned" none.
export function builtFloors(building, floorCount) {
  if (building.status === "Completed") return floorCount;
  if (building.status === "Under Construction") return clamp(Number(building.floorsBuilt) || 0, 0, floorCount);
  return building.status === "Planned" ? 0 : floorCount;
}

export function buildingPlan(building, units) {
  const list = prepare(units);
  if (isTerrace(building)) return terracePlan(building, list);

  const highest = list.reduce((top, u) => Math.max(top, Number(u.unit.floorNumber) || 0), 0);
  const floorCount = clamp(Math.max(Number(building.floorCount) || 1, highest + 1), 1, 200);
  const groups = Array.from({ length: floorCount }, () => []);
  for (const u of list) groups[clamp(Number(u.unit.floorNumber) || 0, 0, floorCount - 1)].push(u);

  const lifts = floorCount < 3 ? 0 : list.length > 40 ? 2 : 1;
  const coreWidth = floorCount > 1 ? STAIR_WIDTH + LIFT_WIDTH * lifts : 0;
  return finishPlan(building, layFloors(groups, coreWidth, 0.72), lifts, builtFloors(building, floorCount));
}

// One floor by itself. Every unit stands on the same side as in the 3D model, but nothing has to line up with
// the floors above and below, so this one can be exactly to scale.
export function singleFloorPlan(building, units, floor) {
  const list = prepare(units);
  if (isTerrace(building)) return terracePlan(building, list);
  const floorCount = Number(building.floorCount) || 1;
  const onFloor = list.filter((u) => (Number(u.unit.floorNumber) || 0) === floor);
  const lifts = floorCount < 3 ? 0 : list.length > 40 ? 2 : 1;
  const coreWidth = floorCount > 1 ? STAIR_WIDTH + LIFT_WIDTH * lifts : 0;
  const groups = Array.from({ length: floor + 1 }, () => []);
  groups[floor] = onFloor;

  const model = buildingPlan(building, units), places = model.floors[floor]?.items || [];
  const side = (test) => places.filter(test).map((i) => onFloor.find((u) => u.key === i.key));
  const coreX = model.floors[floor]?.core?.x ?? Infinity;
  const split = model.pair ? null : {
    front: side((i) => i.facing === "front"),
    left: side((i) => i.facing === "back" && i.x < coreX),
    right: side((i) => i.facing === "back" && i.x >= coreX),
    corePlace: model.corePlace,
  };
  const plan = finishPlan(building, layFloors(groups, coreWidth, 0.93, split), lifts, floorCount);
  return { ...plan, floors: [plan.floors[floor]] };
}

function finishPlan(building, laid, lifts, built) {
  const underWay = building.status === "Under Construction";
  const floors = laid.floors.map((f, index) => {
    const shops = f.items.some((i) => i.kind === "shop");
    // Floors of shops and offices are higher than floors of flats
    const commercial = f.items.length ? f.items.every(isCommercial) : building.buildingType === "Commercial Block";
    return {
      ...f, index, lifts, commercial,
      height: index === 0 && shops ? 13 : commercial ? 12 : 10.5,
      built: index < built,
      inProgress: underWay && index === built,
    };
  });
  for (const f of floors) markOutsideWalls(f, laid);
  return { type: "block", building, ...laid, floors, floorsBuilt: built };
}

// Finds the smallest rectangle in which every floor fits, then places each floor's units in it.
// `fill`: a row that is at least this full is stretched to the end; an emptier one leaves an open terrace.
// `split`: who stands where, when that is decided already (see singleFloorPlan).
function layFloors(groups, coreWidth, fill, split = null) {
  const busiest = Math.max(0, ...groups.map((g) => g.length));
  if (busiest === 0) return emptyShell(groups, coreWidth);
  const shopsOnGround = groups[0].some((u) => u.kind === "shop");
  if (!split && busiest <= 2 && !shopsOnGround && similarSizes(groups)) return pairShell(groups, coreWidth, fill);

  // The usual depth of a unit comes from the usual size (shops don't count if there are flats above them)
  const all = groups.flat();
  const main = all.filter((u) => u.kind !== "shop");
  const typical = main.length ? main : all;
  const usualDepth = clamp(Math.sqrt(sum(typical, (u) => u.area) / typical.length / 1.2), 16, 60);
  const coreDepth = coreWidth ? STAIR_DEPTH : 0;

  // Floors with the same sizes need the same room, so each different floor is tried only once
  const different = new Map();
  groups.forEach((list, i) => { if (list.length) different.set((i === 0 ? "g" : "") + list.map((u) => u.area + u.kind).join(), { list, ground: i === 0, split }); });

  let best = null;
  for (const depth of [2 * usualDepth + CORRIDOR, 1.75 * usualDepth + CORRIDOR, usualDepth + CORRIDOR + Math.max(coreDepth, 0)]) {
    for (const corePlace of split ? [split.corePlace] : coreWidth ? [0.5, 1 / 3, 2 / 3, 1] : [1]) {
      const fits = (length) => [...different.values()].every((f) => bestSplit(f, length, depth, corePlace, coreWidth, coreDepth).depth <= depth + EPS);
      let low = coreWidth + 8;
      let high = coreWidth + sum(all, (u) => u.minWidth + u.area / 8) * (split ? 3 : 1);
      if (!fits(high)) continue;
      for (let i = 0; i < 18; i++) {
        const middle = (low + high) / 2;
        if (fits(middle)) high = middle; else low = middle;
      }
      // Prefer a small building with sensible proportions and the stairs in the middle
      const aspect = high / depth;
      const awkward = (aspect > 2.6 ? (aspect - 2.6) * 0.15 : aspect < 1 ? (1 - aspect) * 0.8 : 0) + (corePlace === 1 && coreWidth ? 0.05 : 0);
      const cost = high * depth * (1 + awkward);
      if (!best || cost < best.cost) best = { cost, length: high, depth, corePlace };
    }
  }
  const { length, depth, corePlace } = best;
  const coreX = corePlace * (length - coreWidth);
  const floors = groups.map((list, i) => {
    const best = bestSplit({ list, ground: i === 0, split }, length, depth, corePlace, coreWidth, coreDepth);
    return placeFloor(best, { length, depth, coreX, coreWidth, coreDepth }, fill);
  });
  // When no floor uses the back row, the building is one row deep and only the stairs stick out behind it
  const backUsed = floors.some((f) => f.items.some((i) => i.facing === "back"));
  const slabFrom = backUsed ? 0 : Math.min(...floors.map((f) => f.corridors[0]?.z ?? depth));
  if (!backUsed) for (const f of floors) f.open = f.open.filter((o) => o.z >= slabFrom - EPS);
  return { length, depth, floors, slabFrom, corePlace };
}

// The least depth at which these units fit side by side in a row this long.
// Tiny units keep their smallest front and are less deep instead.
function depthNeeded(units, length) {
  let free = units;
  let left = length;
  let depth = 0;
  while (free.length) {
    if (left <= EPS) return Infinity;
    const d = sum(free, (u) => u.area) / left;
    const narrow = free.filter((u) => u.area / d < u.minWidth - EPS);
    if (!narrow.length) return Math.max(depth, d);
    for (const u of narrow) { left -= u.minWidth; depth = Math.max(depth, u.area / u.minWidth); }
    free = free.filter((u) => !narrow.includes(u));
  }
  return left < -EPS ? Infinity : depth;
}

// How far units in a row of this depth are from a normal shape (a rough penalty in feet)
function stretched(units, depth) {
  return sum(units, (u) => {
    const width = Math.max(u.minWidth, u.area / depth);
    const shape = Math.max(width, Math.min(depth, u.area / width)) / Math.min(width, Math.min(depth, u.area / width));
    return u.kind === "shop" ? Math.max(0, shape - 3.2) * 2 : Math.max(0, shape - 1.6) * 7;
  });
}

// Shares a floor's units between the front row and the back row (left and right of the stairs)
// so that the floor needs as little depth as possible. Units stay in number order where that works.
function bestSplit({ list, ground, split }, length, depth, corePlace, coreWidth, coreDepth) {
  const leftRoom = corePlace * (length - coreWidth);
  const rightRoom = length - coreWidth - leftRoom;
  const none = { front: [], left: [], right: [], frontDepth: 0, backDepth: coreDepth, depth: coreDepth + CORRIDOR };
  if (!list.length) return none;

  let best = null;
  const attempt = (front, left, right, bias = 0) => {
    const frontDepth = depthNeeded(front, length);
    const backDepth = Math.max(coreDepth, depthNeeded(left, leftRoom), depthNeeded(right, rightRoom));
    const total = frontDepth + CORRIDOR + backDepth;
    // A long thin flat is a bad flat, so such a split only wins when there is nothing better
    bias += stretched(front, frontDepth) + stretched(left, backDepth) + stretched(right, backDepth);
    if (!best || total + bias < best.depth + best.bias) best = { front, left, right, frontDepth, backDepth, depth: total, bias };
  };

  if (split) { attempt(split.front, split.left, split.right); return best; }

  // Shops on the ground floor want the road side, with parking or an open yard behind them
  const shops = list.filter((u) => u.kind === "shop");
  if (ground && shops.length) {
    const others = list.filter((u) => u.kind !== "shop");
    for (let j = 0; j <= others.length; j++) attempt(shops, others.slice(0, j), others.slice(j));
    if (best.depth <= depth + EPS) return best;
    best = null;
  }

  const tryOrder = (order, bias) => {
    const n = order.length;
    // Somebody has to look out on the road: a front row without any unit only wins when nothing else fits
    for (let k = 0; k <= n; k++) {
      if (Math.abs(k - n / 2) > 3 && k !== n) continue;
      const back = order.slice(k);
      const middle = Math.round(back.length * corePlace);
      for (let j = Math.max(0, middle - 2); j <= Math.min(back.length, middle + 2); j++) attempt(order.slice(0, k), back.slice(0, j), back.slice(j), k ? bias : bias + 60);
    }
  };
  tryOrder(list, 0);
  // Very different sizes: also try sharing out the big ones first (a little worse, because the numbers get mixed)
  if (list.length > 2) {
    const front = [], back = [];
    for (const u of [...list].sort((a, b) => b.area - a.area)) {
      (sum(front, (f) => f.area) <= sum(back, (f) => f.area) + coreWidth * 20 ? front : back).push(u);
    }
    front.sort((a, b) => byNumber(a.unit, b.unit));
    back.sort((a, b) => byNumber(a.unit, b.unit));
    for (let j = 0; j <= back.length; j++) if (Math.abs(j - back.length * corePlace) <= 2) attempt(front, back.slice(0, j), back.slice(j), best.depth * 0.16);
  }
  return best;
}

// Turns a split into rectangles.
function placeFloor(split, shell, fill) {
  const { length, depth, coreX, coreWidth, coreDepth } = shell;
  const hasBack = split.left.length + split.right.length > 0;
  const room = depth - CORRIDOR;
  const grow = Math.min(1 / fill, room / Math.max(EPS, split.frontDepth + split.backDepth));
  let frontDepth = split.front.length ? split.frontDepth * Math.max(1, hasBack ? grow : Math.min(1.08, grow)) : 0;
  let backDepth = room - frontDepth;
  let corridor = CORRIDOR;
  if (hasBack && split.front.length && backDepth > split.backDepth / fill) { // more room than the back row can use
    corridor += backDepth - split.backDepth / fill;
    backDepth = split.backDepth / fill;
  }
  if (!split.front.length && !hasBack) frontDepth = Math.min(room - coreDepth, room / 2);
  backDepth = depth - frontDepth - corridor;

  const floor = { items: [], corridors: [], open: [], core: null };
  floor.corridors.push({ x: 0, z: backDepth, w: length, d: corridor });
  if (coreWidth) floor.core = { x: coreX, z: 0, w: coreWidth, d: backDepth };
  placeRow(floor, split.front, { x: 0, w: length, z: depth - frontDepth, d: frontDepth }, "front", fill);
  if (coreWidth) {
    placeRow(floor, split.left, { x: 0, w: coreX, z: 0, d: backDepth }, "back", fill, true);
    placeRow(floor, split.right, { x: coreX + coreWidth, w: length - coreX - coreWidth, z: 0, d: backDepth }, "back", fill);
  } else {
    placeRow(floor, [...split.left, ...split.right], { x: 0, w: length, z: 0, d: backDepth }, "back", fill);
  }
  return floor;
}

// Units side by side in one zone. What stays empty becomes an open area at the outer end.
function placeRow(floor, units, zone, facing, fill, emptyFirst = false) {
  if (zone.w < EPS || zone.d < EPS) return;
  if (!units.length) { floor.open.push({ ...zone }); return; }
  let widths = units.map((u) => Math.max(u.minWidth, u.area / zone.d));
  const used = sum(widths, (w) => w);
  const stretch = used >= fill * zone.w || used > zone.w ? zone.w / used : 1;
  widths = widths.map((w) => w * stretch);
  const empty = zone.w - used * stretch;
  let x = zone.x + (emptyFirst ? empty : 0);
  units.forEach((u, i) => {
    const w = widths[i];
    // A tiny unit is less deep than the row: the space behind it joins the corridor
    const d = w > (u.area / zone.d) * stretch + EPS ? Math.min(zone.d, u.area / u.minWidth) : zone.d;
    const item = { ...u, x, w, d, facing, entry: "back" };
    item.z = facing === "front" ? zone.z + zone.d - d : zone.z;
    floor.items.push(item);
    if (zone.d - d > EPS) floor.corridors.push({ x, w, z: facing === "front" ? zone.z : zone.z + d, d: zone.d - d });
    x += w;
  });
  if (empty > EPS) floor.open.push({ x: emptyFirst ? zone.x : zone.x + zone.w - empty, w: empty, z: zone.z, d: zone.d });
}

// Two units a floor (or one): the classic plan, one on each side of the stairs.
function similarSizes(groups) {
  return [0, 1].every((side) => {
    const areas = groups.filter((g) => g.length > side).map((g) => g[side].area);
    return !areas.length || Math.min(...areas) >= 0.6 * Math.max(...areas);
  });
}

function pairShell(groups, coreWidth, fill) {
  const all = groups.flat();
  const depth = clamp(Math.sqrt((sum(all, (u) => u.area) / all.length) * 1.05), 18, 70);
  const width = (u) => Math.max(u.minWidth, u.area / depth);
  const zone = [0, 1].map((side) => Math.max(0, ...groups.filter((g) => g.length > side).map((g) => width(g[side]))));
  const length = zone[0] + coreWidth + zone[1];
  const floors = groups.map((list) => {
    const floor = { items: [], corridors: [], open: [], core: null };
    if (coreWidth) {
      floor.core = { x: zone[0], z: 0, w: coreWidth, d: STAIR_DEPTH };
      floor.corridors.push({ x: zone[0], z: STAIR_DEPTH, w: coreWidth, d: depth - STAIR_DEPTH, lobby: true });
    }
    [0, 1].forEach((side) => {
      if (zone[side] < EPS) return;
      const u = list[side];
      const start = side === 0 ? 0 : zone[0] + coreWidth;
      if (!u) { floor.open.push({ x: start, w: zone[side], z: 0, d: depth }); return; }
      const w = width(u) >= fill * zone[side] ? zone[side] : width(u);
      const x = side === 0 ? zone[0] - w : start;
      const entry = !coreWidth ? "front" : side === 0 ? "right" : "left";
      floor.items.push({ ...u, x, z: 0, w, d: depth, facing: "front", entry, entryFrom: 0, entryTo: depth - STAIR_DEPTH });
      if (zone[side] - w > EPS) floor.open.push({ x: side === 0 ? 0 : start + w, w: zone[side] - w, z: 0, d: depth });
    });
    return floor;
  });
  return { length, depth, floors, slabFrom: 0, pair: true };
}

// A building with no units yet: an empty frame.
function emptyShell(groups, coreWidth) {
  const length = 64, depth = 44;
  const floors = groups.map(() => {
    const floor = { items: [], corridors: [], open: [], core: null };
    const coreX = (length - coreWidth) / 2;
    if (coreWidth) floor.core = { x: coreX, z: 0, w: coreWidth, d: STAIR_DEPTH };
    floor.open.push({ x: 0, z: STAIR_DEPTH, w: length, d: depth - STAIR_DEPTH }, { x: 0, z: 0, w: coreX, d: STAIR_DEPTH }, { x: coreX + coreWidth, z: 0, w: length - coreX - coreWidth, d: STAIR_DEPTH });
    return floor;
  });
  return { length, depth, floors, slabFrom: 0 };
}

// Which walls of a unit are outside walls (they get windows): those with no unit, stairs or lobby against them.
function markOutsideWalls(floor, shell) {
  const others = [...floor.items, ...(floor.core ? [floor.core] : []), ...floor.corridors];
  const touches = (item, x) => others.some((o) => o !== item
    && Math.min(item.z + item.d, o.z + o.d) - Math.max(item.z, o.z) > 1       // side by side from front to back
    && (Math.abs(o.x - x) < 0.05 || Math.abs(o.x + o.w - x) < 0.05));          // and against this wall
  for (const item of floor.items) {
    const paired = item.entry === "left" || item.entry === "right" || item.entry === "front";
    item.outside = { front: true, back: paired, left: !touches(item, item.x), right: !touches(item, item.x + item.w) };
    item.ground = floor.index === 0;
    // A shop on the ground floor opens to the outside, not to the corridor
    if (item.kind === "shop" && item.ground) item.entry = "front";
  }
  floor.length = shell.length;
}

// ---------- Row houses ----------

// Houses wall to wall, each with a small front yard. Many houses stand in several rows with a lane between.
function terracePlan(building, list) {
  const storeys = clamp(Number(building.floorCount) || 1, 1, 200);
  const footprint = (u) => u.area / storeys;
  const average = list.length ? sum(list, footprint) / list.length : 500;
  const houseDepth = clamp(Math.sqrt(average * 2), 20, 60);
  const width = (u) => Math.max(10, footprint(u) / houseDepth);
  const total = sum(list, width);
  const rowDepth = YARD + houseDepth + BACK_YARD;

  let rowCount = 1;
  while (total / rowCount > 2.1 * (rowCount * (rowDepth + LANE)) && rowCount < list.length) rowCount++;

  // Fill the rows evenly, in number order. The first row stands at the road.
  const rows = Array.from({ length: rowCount }, () => []);
  let done = 0;
  for (const u of list) {
    rows[Math.min(rowCount - 1, Math.floor(((done + width(u) / 2) / Math.max(total, EPS)) * rowCount))].push(u);
    done += width(u);
  }
  const length = Math.max(24, ...rows.map((row) => sum(row, width)));
  const depth = rowCount * rowDepth + (rowCount - 1) * LANE;
  const places = [];
  rows.forEach((row, r) => {
    let x = 0;
    const z = depth - r * (rowDepth + LANE) - YARD - houseDepth;
    row.forEach((u, i) => {
      const w = width(u);
      places.push({ ...u, x, z, w, d: Math.min(houseDepth, footprint(u) / w), row: r, first: i === 0, last: i === row.length - 1 });
      x += w;
    });
  });
  // A house narrower than its share keeps its front on the building line
  for (const p of places) p.z = p.z + houseDepth - p.d;

  const built = builtFloors(building, storeys);
  const floors = Array.from({ length: storeys }, (_, index) => ({
    index, height: 10.5, core: null, corridors: [], open: [], lifts: 0, length,
    built: index < built, inProgress: building.status === "Under Construction" && index === built,
    items: places.map((p) => ({
      ...p, facing: "front", entry: "front", storey: index, storeys, ground: index === 0,
      outside: { front: true, back: true, left: p.first, right: p.last },
    })),
  }));
  return { type: "terrace", building, length, depth, floors, houseDepth, rowCount, yard: YARD, backYard: BACK_YARD, lane: LANE, slabFrom: 0, floorsBuilt: built };
}

// ---------- Rooms inside one unit ----------
//
// A unit is cut into rooms the way you cut a sheet of paper: each cut goes right across a piece.
// So rooms can never overlap or stick out. Several ways to cut are tried and the best one is kept:
// rooms not too narrow, bedrooms at a window, every room reachable from the living room or a passage.
//
// Inside a unit, u runs along the front wall and v goes from the front wall (0) to the back wall (d).

const room = (name, kind, area, short) => ({ name, kind, area, short: short || name });
const PASSAGE = 3.6;
const passage = () => ({ ...room("", "passage", 0), fix: PASSAGE });
const across = (...kids) => ({ cut: "u", kids: kids.filter(Boolean) });  // pieces side by side
const along = (...kids) => ({ cut: "v", kids: kids.filter(Boolean) });   // pieces from front to back
const areaOf = (node) => (node.kids ? sum(node.kids, areaOf) : node.area);
const mirrored = (node) => (node.kids ? { ...node, kids: (node.cut === "u" ? [...node.kids].reverse() : node.kids).map(mirrored) } : node);

function cutUp(node, u, v, w, d, rooms) {
  if (!node.kids) { rooms.push({ name: node.name, short: node.short, kind: node.kind, x: u, y: v, w, d }); return rooms; }
  const size = node.cut === "u" ? w : d;
  const fixed = sum(node.kids, (k) => k.fix || 0);
  const squeeze = fixed > size * 0.4 ? (size * 0.4) / fixed : 1; // a passage never takes more than 40%
  const flexible = size - fixed * squeeze;
  const total = sum(node.kids, (k) => (k.fix ? 0 : areaOf(k)));
  let at = 0;
  node.kids.forEach((kid, i) => {
    const last = i === node.kids.length - 1;
    const part = last ? size - at : kid.fix ? kid.fix * squeeze : (areaOf(kid) / total) * flexible;
    if (node.cut === "u") cutUp(kid, u + at, v, part, d, rooms); else cutUp(kid, u, v + at, w, part, rooms);
    at += part;
  });
  return rooms;
}

// The wall two rooms share, or null
function sharedWall(a, b) {
  const overlap = (a0, a1, b0, b1) => [Math.max(a0, b0), Math.min(a1, b1)];
  if (Math.abs(a.x + a.w - b.x) < EPS || Math.abs(b.x + b.w - a.x) < EPS) {
    const [from, to] = overlap(a.y, a.y + a.d, b.y, b.y + b.d);
    if (to - from > EPS) return { upright: true, at: Math.abs(a.x + a.w - b.x) < EPS ? b.x : a.x, from, to };
  }
  if (Math.abs(a.y + a.d - b.y) < EPS || Math.abs(b.y + b.d - a.y) < EPS) {
    const [from, to] = overlap(a.x, a.x + a.w, b.x, b.x + b.w);
    if (to - from > EPS) return { upright: false, at: Math.abs(a.y + a.d - b.y) < EPS ? b.y : a.y, from, to };
  }
  return null;
}

const isHub = (r) => r.kind === "passage" || r.kind === "living" || r.kind === "hall";

// The length of wall a room has on one side of the unit
function sideOf(r, side, w, d) {
  if (side === "front") return Math.abs(r.y) < EPS ? r.w : 0;
  if (side === "back") return Math.abs(r.y + r.d - d) < EPS ? r.w : 0;
  if (side === "left") return Math.abs(r.x) < EPS ? r.d : 0;
  return Math.abs(r.x + r.w - w) < EPS ? r.d : 0;
}

const SMALLEST = { living: 9, hall: 8, bed: 8.5, kitchen: 6, bath: 4, wash: 3, store: 4, stairs: 6, passage: 2.8 };
const NEEDS_WINDOW = { living: 5, bed: 3.5, kitchen: 0.6, cabin: 0.5 };

function score(rooms, spec) {
  let bad = 0;
  const hubs = rooms.filter(isHub);
  for (const r of rooms) {
    const small = Math.min(r.w, r.d), big = Math.max(r.w, r.d);
    const short = (SMALLEST[r.kind] || 6) - small;
    if (short > 0) bad += short * short * 0.4 + short;
    const limit = r.kind === "living" || r.kind === "hall" ? 2.4 : r.kind === "passage" ? 99 : r.kind === "shop" ? 3 : 1.9;
    if (big / small > limit) bad += (big / small - limit) * 2.5;
    if (NEEDS_WINDOW[r.kind] && !["front", "back", "left", "right"].some((s) => spec.outside[s] && sideOf(r, s, spec.w, spec.d) > 4)) bad += NEEDS_WINDOW[r.kind];
    if (!isHub(r) && r.kind !== "wash" && !hubs.some((h) => { const s = sharedWall(r, h); return s && s.to - s.from > 3; })) bad += r.kind === "bath" ? 1.5 : 7;
  }
  // A flat with two bathrooms has one of them beside a bedroom
  const baths = rooms.filter((r) => r.kind === "bath");
  if (baths.length > 1 && !baths.some((b) => rooms.some((r) => r.kind === "bed" && sharedWall(b, r)?.to - sharedWall(b, r)?.from > 2.8))) bad += 3;
  // The front door must open into the living room or a passage
  if (!(spec.storey > 0) && !rooms.some((r) => (isHub(r) || r.kind === "shop") && entryWall(r, spec) > 3.4)) bad += 40;
  return bad;
}

// The stretch of a room's wall where the unit's front door can go
function entryWall(r, spec) {
  if (sideOf(r, spec.entry, spec.w, spec.d) < EPS) return 0;
  if (spec.entry === "left" || spec.entry === "right") return Math.min(r.y + r.d, spec.entryTo ?? spec.d) - Math.max(r.y, spec.entryFrom ?? 0);
  return r.w;
}

// Every sensible way to cut a flat with this many bedrooms
function flatCuts(beds, area) {
  if (beds === 0) {
    const main = room("Living and bed", "living", 230, "Room");
    return [
      along(main, across(room("Kitchen", "kitchen", 60), { ...passage(), fix: 4 }, room("Bath", "bath", 38))),
      across(along(room("Kitchen", "kitchen", 60), room("Bath", "bath", 38)), main),
      across(along(room("Bath", "bath", 38), room("Kitchen", "kitchen", 60)), main),
    ];
  }
  const living = room(beds > 1 ? "Living and dining" : "Living", "living", [0, 170, 235, 300, 350, 400, 450][beds], "Living");
  const bedrooms = Array.from({ length: beds }, (_, i) => room(beds === 1 ? "Bedroom" : `Bedroom ${i + 1}`, "bed", i === 0 ? 150 : 125, beds === 1 ? "Bed" : `Bed ${i + 1}`));
  const baths = Array.from({ length: Math.min(4, beds) }, () => room("Bath", "bath", 40));
  const kitchen = () => (beds > 1 && area > 800 ? { auto: true, cut: "u", kids: [room("Kitchen", "kitchen", 85), room("Wash", "wash", 26)] } : room("Kitchen", "kitchen", 80));

  // One side of the living room: a stack from front to back, or two rows with a passage between them
  const wings = (bedList, bathList, withKitchen) => {
    const rest = [...bathList, ...(withKitchen ? [kitchen()] : [])];
    if (!bedList.length && !rest.length) return [null];
    const found = [];
    const stack = [];
    bedList.forEach((b, i) => { stack.push(b); if (bathList[i]) stack.push(bathList[i]); });
    stack.push(...bathList.slice(bedList.length), ...(withKitchen ? [kitchen()] : []));
    if (stack.length <= 5) found.push(along(...stack));
    if (withKitchen && bedList.length === 1) found.push(along(bedList[0], ...bathList.slice(0, 1), kitchen(), ...bathList.slice(1)));
    if (bedList.length + rest.length >= 3) {
      if (rest.length) found.push(along(across(...bedList), passage(), across(...rest)));
      if (bedList.length > 1) {
        const half = Math.ceil(bedList.length / 2);
        found.push(along(across(...bedList.slice(0, half), ...bathList.slice(0, 1)), passage(), across(...bedList.slice(half), ...rest.slice(Math.min(1, bathList.length)))));
      }
    }
    return found.length ? found : [along(...stack)];
  };

  const cuts = [];
  for (let left = 0; left <= beds; left++) {
    for (const kitchenLeft of [false, true]) {
      const leftBaths = Math.min(baths.length, Math.max(left, left === beds && !kitchenLeft ? 0 : left));
      for (const l of wings(bedrooms.slice(0, left), baths.slice(0, leftBaths), kitchenLeft)) {
        for (const r of wings(bedrooms.slice(left), baths.slice(leftBaths), !kitchenLeft)) cuts.push(across(l, living, r));
      }
    }
  }
  // A long, narrow flat: the living room at the window and a passage down one side
  cuts.push(narrowCut(living, [...bedrooms.flatMap((b, i) => [baths[i], b]).filter(Boolean), kitchen()], null));
  return cuts;
}

const narrowCut = (front, middle, rear) => along(front, across(passage(), along(...middle)), rear);

function houseCuts(beds, storey, storeys, area) {
  if (storeys === 1) return [...flatCuts(beds, area), narrowCut(room("Living", "living", 200), [...Array.from({ length: Math.max(1, Math.min(beds, 3)) }, (_, i) => [room("Bath", "bath", 38), room(`Bedroom ${i + 1}`, "bed", 125, `Bed ${i + 1}`)]).flat()], room("Kitchen and dining", "kitchen", 130, "Kitchen"))];
  const stairs = () => room("Stairs", "stairs", 80);
  const perFloor = 2;
  const upstairs = (storeys - 1) * perFloor;
  const downstairs = Math.max(0, beds - upstairs);
  if (storey === 0) {
    const beds0 = Array.from({ length: Math.min(2, downstairs) }, (_, i) => room(downstairs > 1 ? `Bedroom ${i + 1}` : "Bedroom 1", "bed", 115, `Bed ${i + 1}`));
    return [
      narrowCut(room("Living", "living", 190), [stairs(), room("Toilet", "bath", 34), ...beds0], room("Kitchen and dining", "kitchen", 150, "Kitchen")),
      across(along(room("Kitchen", "kitchen", 90), ...beds0, room("Toilet", "bath", 34), stairs()), room("Living and dining", "living", 250, "Living")),
    ];
  }
  const firstHere = downstairs + (storey - 1) * perFloor + 1;
  const here = clamp(beds - firstHere + 1, 0, perFloor);
  const bed = (i) => room(`Bedroom ${firstHere + i}`, "bed", 150, `Bed ${firstHere + i}`);
  const front = here > 0 ? bed(0) : room("Family room", "bed", 150, "Family");
  const rear = here > 1 ? bed(1) : room("Open terrace", "terrace", 130, "Terrace");
  return [narrowCut(front, [stairs(), room("Bath", "bath", 40), ...(here > 1 ? [room("Bath", "bath", 40)] : [])], rear)];
}

function shopCuts(area, showroom) {
  const main = room(showroom ? "Showroom" : "Shop", "shop", showroom ? 900 : 200);
  if (area < 160) return [along(main)];
  const rest = showroom ? [room("Store", "store", 120), room("Office", "cabin", 110), room("Toilet", "bath", 45)] : [room("Store", "store", 42), room("Toilet", "bath", 20)];
  // The small rooms go at the back, at the front (for a shop entered from the corridor) or along one side
  return [along(main, across(...rest)), along(across(...rest), main), across(main, along(...rest))];
}

function officeCuts(area) {
  const hall = room("Work area", "hall", 260, "Office");
  const toilet = () => room("Toilet", "bath", 36);
  if (area < 250) return [along(hall)];
  if (area < 700) return [across(hall, along(room("Cabin", "cabin", 90), toilet())), along(across(hall, room("Cabin", "cabin", 80)), across(room("Pantry", "pantry", 34), passage(), toilet()))];
  const right = () => along(room("Cabin", "cabin", 110), room("Meeting", "cabin", 110), toilet());
  return [
    across(along(room("Cabin 1", "cabin", 100), room("Pantry", "pantry", 45), toilet()), { ...hall, area: 420 }, along(room("Cabin 2", "cabin", 100), room("Meeting", "cabin", 120))),
    across({ ...hall, area: 380 }, right()),
    along(across(room("Cabin 1", "cabin", 110), room("Cabin 2", "cabin", 110), room("Meeting", "cabin", 130)), { ...hall, area: 420 }, across(room("Pantry", "pantry", 45), { ...passage(), fix: 5 }, toilet())),
  ];
}

const DOOR = { bath: 2.4, wash: 2.4, store: 2.6 };
const remembered = new Map(); // units of the same shape have the same rooms, so each shape is worked out once

export function roomsOf(item) {
  const spec = {
    w: item.w, d: item.d, kind: item.kind, beds: item.beds, area: item.w * item.d, showroom: item.showroom,
    outside: item.outside, entry: item.entry, entryFrom: item.entryFrom, entryTo: item.entryTo,
    ground: item.ground, storey: item.storey || 0, storeys: item.storeys || 1,
  };
  const key = JSON.stringify(spec, (_, value) => (typeof value === "number" ? Math.round(value * 50) / 50 : value));
  if (!remembered.has(key)) {
    if (remembered.size > 800) remembered.clear();
    remembered.set(key, workOutRooms(spec));
  }
  return remembered.get(key);
}

function workOutRooms(spec) {
  const { w, d } = spec;
  let cuts;
  if (Math.min(w, d) < 7 || spec.area < 110) cuts = [along(room(spec.kind === "shop" ? "Shop" : spec.kind === "office" ? "Office" : "Room", spec.kind === "shop" ? "shop" : "living", 100))];
  else if (spec.kind === "shop") cuts = shopCuts(spec.area, spec.showroom);
  else if (spec.kind === "office") cuts = officeCuts(spec.area);
  else if (spec.kind === "house") cuts = houseCuts(spec.beds, spec.storey, spec.storeys, spec.area * spec.storeys);
  else cuts = flatCuts(spec.beds, spec.area);

  let best = null;
  for (const cut of cuts) {
    for (const version of [cut, mirrored(cut)]) {
      const rooms = cutUp(version, 0, 0, w, d, []);
      const bad = score(rooms, spec);
      if (!best || bad < best.bad - 0.001) best = { bad, rooms };
    }
  }
  const rooms = best.rooms;
  const doors = placeDoors(rooms, spec);
  const windows = placeWindows(rooms, doors, spec);
  return { rooms, doors, windows, walls: placeWalls(rooms, doors, windows, spec), balcony: placeBalcony(rooms, spec), badness: best.bad };
}

// A passage opens into the living room (or the work area of an office) without a wall
const joined = (a, b) => {
  const [one, other] = a.kind === "passage" ? [a, b] : [b, a];
  return one.kind === "passage" && (other.kind === "living" || other.kind === "hall");
};

// One door per room, to the room it is best reached from. Starting at the front door, rooms are added
// one at a time, so every room can be walked to.
function placeDoors(rooms, spec) {
  const doors = [];
  // The front door
  const entrance = [...rooms].sort((a, b) => entryWall(b, spec) + (isHub(b) || b.kind === "shop" ? 1000 : 0) - entryWall(a, spec) - (isHub(a) || a.kind === "shop" ? 1000 : 0))[0];
  const upstairs = spec.kind === "house" && spec.storey > 0; // reached by the stairs, so no front door
  const start = (upstairs && rooms.find((r) => r.kind === "passage")) || entrance;
  if (!upstairs && entryWall(start, spec) > 1.5) doors.push(frontDoor(start, spec));

  const wantsBedroom = pickAttachedBaths(rooms);
  const liking = (r, from) => {
    if (r.kind === "bath" && wantsBedroom.has(r)) return from === wantsBedroom.get(r) ? 0 : isHub(from) ? 3 : 8;
    if (r.kind === "wash") return from.kind === "kitchen" ? 0 : 5;
    if (isHub(from)) return from.kind === "passage" ? 1 : 1.2;
    if (from.kind === "shop") return 1;
    return { kitchen: 4, cabin: 5, bed: 6 }[from.kind] ?? 7;
  };
  const reached = [start];
  const waiting = rooms.filter((r) => r !== start);
  while (waiting.length) {
    let best = null;
    for (const r of waiting) {
      for (const from of reached) {
        const wall = sharedWall(r, from);
        if (!wall) continue;
        const length = wall.to - wall.from;
        const cost = liking(r, from) + (length < 3 ? 20 + (3 - length) * 5 : 0);
        if (!best || cost < best.cost) best = { cost, r, from, wall };
      }
    }
    const { r, from, wall } = best; // rooms fill the whole unit, so there is always a neighbour
    r.reachedFrom = rooms.indexOf(from);
    if (!joined(r, from)) doors.push(innerDoor(r, wall));
    reached.push(r);
    waiting.splice(waiting.indexOf(r), 1);
  }
  return doors;
}

// With two or more bathrooms, all but one open from a bedroom beside them
function pickAttachedBaths(rooms) {
  const attached = new Map();
  const baths = rooms.filter((r) => r.kind === "bath");
  if (baths.length < 2) return attached;
  const hubs = rooms.filter(isHub);
  const long = (a, b) => { const s = sharedWall(a, b); return s && s.to - s.from > 2.8; };
  const common = baths.findLast((b) => hubs.some((h) => long(b, h)));
  for (const bath of baths) {
    if (bath === common) continue;
    const bed = rooms.find((r) => r.kind === "bed" && ![...attached.values()].includes(r) && long(r, bath));
    if (bed) attached.set(bath, bed);
  }
  return attached;
}

// A door: `x, y` is the hinge, (dx, dy) points along the wall to the other jamb, (nx, ny) is the way it swings.
function innerDoor(r, wall) {
  const length = wall.to - wall.from;
  const size = Math.min(DOOR[r.kind] || 2.9, length * 0.8);
  const from = wall.from + Math.min(0.5, (length - size) / 2);
  if (wall.upright) return { x: wall.at, y: from, dx: 0, dy: 1, nx: r.x + r.w / 2 > wall.at ? 1 : -1, ny: 0, size };
  return { x: from, y: wall.at, dx: 1, dy: 0, nx: 0, ny: r.y + r.d / 2 > wall.at ? 1 : -1, size };
}

function frontDoor(r, spec) {
  const size = Math.min(spec.kind === "shop" ? 5 : 3.4, entryWall(r, spec) * 0.8);
  const upright = spec.entry === "left" || spec.entry === "right";
  if (upright) {
    const to = Math.min(r.y + r.d, spec.entryTo ?? spec.d);
    return { x: spec.entry === "left" ? 0 : spec.w, y: to - size - 0.6, dx: 0, dy: 1, nx: spec.entry === "left" ? 1 : -1, ny: 0, size, main: true, side: spec.entry };
  }
  // A shop's door is in the middle of its front; a home's is near a corner
  const x = spec.kind === "shop" ? r.x + (r.w - size) / 2 : r.x + Math.min(1, (r.w - size) / 2);
  return { x, y: spec.entry === "front" ? 0 : spec.d, dx: 1, dy: 0, nx: 0, ny: spec.entry === "front" ? 1 : -1, size, main: true, side: spec.entry, double: spec.kind === "shop" };
}

// Windows sit in the outside walls: { side, from, to, tall } measured along that wall.
function placeWindows(rooms, doors, spec) {
  const windows = [];
  const mainDoor = doors.find((door) => door.main);
  for (const r of rooms) {
    if (r.kind === "passage" || r.kind === "terrace" || r.kind === "store") continue;
    let has = false;
    for (const side of ["front", "back", "left", "right"]) {
      if (!spec.outside[side] || sideOf(r, side, spec.w, spec.d) < 3) continue;
      const flatSide = side === "front" || side === "back";
      if (!flatSide && has) continue; // one window is enough for a corner room
      let from = flatSide ? r.x : r.y;
      let to = from + (flatSide ? r.w : r.d);
      if (mainDoor && mainDoor.side === side) { // keep clear of the front door
        const at = flatSide ? mainDoor.x : mainDoor.y;
        if (at < to && at + mainDoor.size > from) {
          if (spec.kind === "shop") { // glass on both sides of the door
            for (const [a, b] of [[from + 0.7, at - 0.3], [at + mainDoor.size + 0.3, to - 0.7]]) if (b - a > 0.8) windows.push({ side, from: a, to: b, tall: true, glazed: true });
            has = true;
            continue;
          }
          if (at - from > to - at - mainDoor.size) to = at; else from = at + mainDoor.size;
        }
      }
      const length = to - from;
      if (length < 2.6) continue;
      const wide = spec.kind === "shop" || (spec.kind === "office" && side === "front");
      const size = wide ? length - 1.4 : Math.min(length - 1.2, { living: 8, bed: 5.5, kitchen: 3.6, bath: 1.8, stairs: 3, wash: 2, cabin: 5 }[r.kind] || 4);
      const middle = (from + to) / 2;
      const balconyDoor = r.kind === "living" && side === "front" && spec.kind === "flat" && !spec.ground;
      windows.push({ side, from: middle - size / 2, to: middle + size / 2, small: r.kind === "bath", tall: balconyDoor, glazed: wide, room: r.kind });
      has = true;
    }
  }
  return windows;
}

// Flats above the ground floor get a balcony outside the living room; row houses outside the front bedroom.
function placeBalcony(rooms, spec) {
  const wanted = spec.kind === "flat" ? !spec.ground : spec.kind === "house" && spec.storey > 0;
  if (!wanted || !spec.outside.front) return null;
  const atFront = rooms.filter((r) => Math.abs(r.y) < EPS && r.w > 6);
  const r = atFront.find((x) => x.kind === "living") || atFront[0];
  if (!r) return null;
  const size = Math.min(r.w - 0.8, 15);
  return { from: r.x + (r.w - size) / 2, to: r.x + (r.w + size) / 2, depth: spec.kind === "house" ? 3.5 : 4.5 };
}

// Takes the openings out of a stretch of wall and returns what is left
function without(from, to, openings) {
  let pieces = [[from, to]];
  for (const [a, b] of openings) pieces = pieces.flatMap(([p, q]) => (b <= p || a >= q ? [[p, q]] : [[p, a], [b, q]].filter(([x, y]) => y - x > 0.05)));
  return pieces;
}

// Walls as straight pieces between the openings: { x1, y1, x2, y2, outer }. Windows leave a low wall in 3D.
function placeWalls(rooms, doors, windows, spec) {
  const walls = [];
  const add = (upright, at, from, to, outer, low) => walls.push(upright ? { x1: at, y1: from, x2: at, y2: to, outer, low } : { x1: from, y1: at, x2: to, y2: at, outer, low });
  for (let i = 0; i < rooms.length; i++) {
    for (let j = i + 1; j < rooms.length; j++) {
      if (joined(rooms[i], rooms[j])) continue;
      const wall = sharedWall(rooms[i], rooms[j]);
      if (!wall) continue;
      const gaps = doors.filter((o) => !o.main && (wall.upright ? o.dy === 1 && Math.abs(o.x - wall.at) < EPS : o.dx === 1 && Math.abs(o.y - wall.at) < EPS))
        .map((o) => (wall.upright ? [o.y, o.y + o.size] : [o.x, o.x + o.size]));
      for (const [a, b] of without(wall.from, wall.to, gaps)) add(wall.upright, wall.at, a, b, false);
    }
  }
  for (const side of ["front", "back", "left", "right"]) {
    const upright = side === "left" || side === "right";
    const at = side === "front" || side === "left" ? 0 : side === "back" ? spec.d : spec.w;
    const doorGaps = doors.filter((o) => o.main && o.side === side).map((o) => (upright ? [o.y, o.y + o.size] : [o.x, o.x + o.size]));
    const panes = windows.filter((o) => o.side === side).map((o) => [o.from, o.to]);
    for (const [a, b] of without(0, upright ? spec.d : spec.w, [...doorGaps, ...panes])) add(upright, at, a, b, true);
    for (const [a, b] of panes) add(upright, at, a, b, true, true);
  }
  return walls;
}

// From a point inside a unit (u, v) to a point on the floor (x, z). Units in the back row look the other way.
export function onFloor(item, u, v) {
  return { x: item.x + u, z: item.facing === "front" ? item.z + item.d - v : item.z + v };
}

// ---------- The plot ----------

// Puts the buildings on the plot, facing the road, and makes the plot as big as the project's land.
export function sitePlan(plans, landSqFt) {
  const GAP = 24, SIDE = 16, FRONT = 22, BACK = 14;
  let best = null;
  for (let rows = 1; rows <= Math.max(1, plans.length); rows++) {
    // What stands already comes to the front, what is only planned behind it. Within each, short before tall.
    const order = rows === 1 ? plans : [...plans].sort((a, b) => (builtHeight(b) > 0) - (builtHeight(a) > 0) || planHeight(a) - planHeight(b));
    const perRow = Math.ceil(order.length / rows);
    const lines = Array.from({ length: rows }, (_, r) => order.slice(r * perRow, (r + 1) * perRow)).filter((l) => l.length);
    const width = Math.max(60, ...lines.map((l) => sum(l, (p) => p.length) + GAP * (l.length - 1)));
    const depth = Math.max(50, sum(lines, (l) => Math.max(...l.map((p) => p.depth))) + GAP * 1.2 * (lines.length - 1));
    const aspect = (width + 2 * SIDE) / (depth + FRONT + BACK);
    const cost = (width + 2 * SIDE) * (depth + FRONT + BACK) * (1 + (aspect > 2 ? (aspect - 2) * 0.6 : aspect < 0.9 ? (0.9 - aspect) * 1.2 : 0));
    if (!best || cost < best.cost) best = { cost, lines, width, depth };
  }
  // Spread the land that is left over evenly around the buildings
  let extra = 0;
  const need = (m) => (best.width + 2 * SIDE + 2 * m) * (best.depth + FRONT + BACK + 2 * m);
  const cap = Math.max(best.width, best.depth) * 0.45;
  while (extra < cap && need(extra + 1) < (landSqFt || 0)) extra += 1;

  const width = best.width + 2 * SIDE + 2 * extra;
  const depth = best.depth + FRONT + BACK + 2 * extra;
  const places = [];
  let front = depth / 2 - FRONT - extra; // z of the front line of the first row; the middle of the plot is 0, 0
  for (const line of best.lines) {
    let x = -(sum(line, (p) => p.length) + GAP * (line.length - 1)) / 2;
    for (const plan of line) {
      places.push({ plan, x, z: front - plan.depth });
      x += plan.length + GAP;
    }
    front -= Math.max(...line.map((p) => p.depth)) + GAP * 1.2;
  }
  return { width, depth, places };
}

export function planHeight(plan) {
  return sum(plan.floors, (f) => f.height);
}

// How high the part is that is built already, or being built
export function builtHeight(plan) {
  return sum(plan.floors, (f) => (f.built || f.inProgress ? f.height : 0));
}

// ---------- Land shares ----------

// Cuts a rectangle into pieces with areas in proportion, keeping them as square as possible
// ("squarified treemap"). What is left always comes last, on the right.
export function landShares(areaSqYd, projects, width, height) {
  const used = projects.map((p) => ({ project: p, area: Math.max(0, Number(p.landAreaUsedSqYd) || 0) })).filter((p) => p.area > 0);
  const usedTotal = sum(used, (p) => p.area);
  const total = Math.max(Number(areaSqYd) || 0, usedTotal) || 1;
  const left = Math.max(0, total - usedTotal);
  const pieces = [];
  const usedWidth = (usedTotal / total) * width;
  let box = { x: 0, y: 0, w: usedWidth, h: height };
  let waiting = [...used].sort((a, b) => b.area - a.area);
  const perArea = usedTotal ? (usedWidth * height) / usedTotal : 0;
  const worst = (row, side) => { // the longest shape in this row, 1 = square
    const depth = (sum(row, (p) => p.area) * perArea) / side;
    return Math.max(...row.map((p) => { const len = (p.area * perArea) / depth; return Math.max(len / depth, depth / len); }));
  };
  while (waiting.length) {
    const tall = box.w >= box.h; // put the next pieces along the shorter side
    const side = tall ? box.h : box.w;
    let count = 1;
    while (count < waiting.length && worst(waiting.slice(0, count + 1), side) <= worst(waiting.slice(0, count), side)) count++;
    const row = waiting.slice(0, count);
    const depth = (sum(row, (p) => p.area) * perArea) / side;
    let at = 0;
    for (const p of row) {
      const len = (p.area * perArea) / depth;
      pieces.push({ ...p, ...(tall ? { x: box.x, y: box.y + at, w: depth, h: len } : { x: box.x + at, y: box.y, w: len, h: depth }) });
      at += len;
    }
    box = tall ? { x: box.x + depth, y: box.y, w: box.w - depth, h: box.h } : { x: box.x, y: box.y + depth, w: box.w, h: box.h - depth };
    waiting = waiting.slice(count);
  }
  return { pieces, total, left, leftBox: left > 0 ? { x: usedWidth, y: 0, w: width - usedWidth, h: height } : null };
}
