// The model on the landing page: a drawing that becomes a building.
//
// It starts as the front elevation of a block on a blueprint sheet, and draws itself line by line. Then the
// page scrolls, and three things decide the picture:
//
//   the sheet     how far down the blueprint still covers the picture. Under its edge lies the studio table,
//                 with the same building in the same place: first as a plan in dashes, later built.
//   the progress  0 to 1, one part of the story after the other:
//                   0.00  the front of the building, flat, as on paper
//                   0.20  seen from the corner: the plot, with the plan on it in dashes
//                   0.24  floor after floor goes up, with scaffolding round the one being built
//                   0.58  units are booked (marigold), then sold (cobalt), one after the other
//                   1.00  one flat is pulled out, and the others go quiet
//   the place     the part of the picture that the page's words leave free
//
// Scrolling back plays everything backwards, because nothing here remembers what happened before: every frame
// is worked out from those numbers alone. Only the first drawing runs by itself, once, when the page opens.

import { BoxField } from "./boxes.js";
import { createLabels } from "./labels.js";
import { buildingParts, ROOF_HEIGHT, siteParts, siteTrees, standing, treeCrown } from "./parts.js";
import { buildingPlan, floorName, planHeight, sitePlan } from "./plan.js";
import { createStage, ease } from "./stage.js";

const START = 1.5;      // the ground floor stands on a plinth this high
const PULL = 21;        // feet the chosen flat comes out
const BUILD = [0.24, 0.56], SELL = [0.58, 0.74], OUT = [0.8, 0.97];
const DRAWING = 2300;   // ms: the drawing on the sheet, and then its measurements
const MEASURING = 700;

const clamp = (t) => Math.min(1, Math.max(0, t));
const during = (p, from, to) => clamp((p - from) / (to - from)); // the part of the story between two moments, 0 to 1
const smooth = (t) => t * t * (3 - 2 * t);
// A fixed "random" number per unit, so that every visitor sees the same story
const chance = (i) => { const n = Math.sin(i * 91.7 + 13.3) * 43758.5453; return n - Math.floor(n); };

// building, units: as the API gives them. flat: the number of the unit the story is about.
// onShow(progress): called for every picture, so the page can keep its figures in step.
export function createStoryScene(box, { building, units, flat, still = false, onShow } = {}) {
  const stage = createStage(box, { controls: false, onDraw: draw });
  const labels = createLabels(box);
  const field = (options) => {
    const f = new BoxField(stage.look, options);
    f.onRebuild = (old, mesh) => { if (old) stage.scene.remove(old); stage.scene.add(mesh); };
    return f;
  };
  // The building is there twice: whole on the sheet, and as far as it is built on the table
  const fields = {
    drawing: field({ only: "print" }), drawingDrum: field({ only: "print", shape: "drum" }), drawingTree: field({ only: "print", shape: "ball" }),
    solid: field({ only: "paper" }), drum: field({ only: "paper", shape: "drum" }), ghost: field({ only: "paper", ghost: true }),
    ground: field({ only: "paper" }), tree: field({ only: "paper", shape: "ball" }),
  };

  // ---------- The building and its plot ----------
  const plan = buildingPlan({ ...building, status: "Completed", floorsBuilt: building.floorCount }, units);
  const drawnPlan = buildingPlan({ ...building, status: "Planned", floorsBuilt: 0 }, units);
  const site = sitePlan([plan], 0);
  const { x, z } = site.places[0];
  const floors = plan.floors.length, height = START + planHeight(plan);
  const starts = [START]; // where each floor begins; the last one is the roof
  for (const f of plan.floors) starts.push(starts[starts.length - 1] + f.height);
  const baseOf = (level) => (level < 0 ? 0 : starts[level]);
  const chosen = plan.floors.flatMap((f) => f.items.map((item) => ({ item, level: f.index }))).find((i) => i.item.unit.unitNumber === flat);
  const statusOf = new Map(units.map((u) => [u.unitId ?? u.unitNumber, u.status || "Available"]));

  // When each unit is booked and when it is sold. The chosen flat goes first, so that one can follow it.
  const moments = new Map([...statusOf].map(([key, status], i) => {
    const mine = key === chosen.item.key, last = SELL[1] - SELL[0];
    const booked = SELL[0] + (mine ? 0 : (0.08 + chance(i + 40) * 0.5) * last), sold = booked + (mine ? 0.3 : 0.16 + chance(i + 80) * 0.24) * last;
    return [key, { booked: status === "Available" ? 9 : booked, sold: status === "Sold" ? sold : 9 }];
  }));

  const solid = buildingParts(plan).filter((p) => p.when !== "open");
  const lines = buildingParts(drawnPlan).filter((p) => p.ghost);
  const drawing = [...solid];
  // Scaffolding for each floor, seen only while that floor goes up
  for (let f = 1; f < floors; f++) {
    const under = { ...plan, floors: plan.floors.map((floor, i) => ({ ...floor, built: i < f, inProgress: i === f })) };
    solid.push(...buildingParts(under).filter((p) => p.colour === "frame"));
  }
  const slots = {};
  const slotted = (parts, square, round) => parts.map((part) => {
    const name = part.round ? round : square;
    slots[name] = (slots[name] ?? -1) + 1;
    return { part, name, slot: slots[name] };
  });
  const built = slotted(solid, "solid", "drum"), planned = slotted(lines, "ghost", "ghost"), drawn = slotted(drawing, "drawing", "drawingDrum");

  // ---------- What else is on the sheet: the ground, two trees, a car, and the measurements ----------
  const zFront = z + plan.depth, left = x, right = x + plan.length, top = height + 17;
  const measures = []; // thin strokes: { x, y, w, h, at } (at: when it is drawn, 0 to 1)
  const stroke = (at, sx, sy, w, h) => measures.push({ x: sx, y: sy, w, h, at });
  const T = 0.16; // thickness of a stroke
  const words = [];
  const note = (at, text, wx, wy, more) => words.push({ at, text, x: wx, y: wy, z: zFront, kind: "measure", first: 2, always: true, ...more });
  // the width, under the building
  stroke(0, left, -11, plan.length, T);
  for (const at of [left, right]) { stroke(0, at - T / 2, -13, T, 11.5); }
  note(0.1, `${Math.round(plan.length)} ft`, (left + right) / 2, -11);
  // the height, on the left
  stroke(0.15, left - 13, 0, T, height);
  for (const at of [0, height]) stroke(0.15, left - 15, at - T / 2, 12.5, T);
  note(0.3, `${Math.round(height)} ft`, left - 13, height / 2, { upright: true });
  // every floor by name, on the right
  plan.floors.forEach((f, i) => {
    stroke(0.3 + i * 0.05, right + 3, starts[i] - T / 2, 13, T);
    note(0.4 + i * 0.05, floorName(i), right + 4, starts[i] + f.height * 0.42, { beside: 1, kind: "level", short: i ? String(i) : "G" }); // only "3" on a phone
  });
  stroke(0.7, right + 3, height - T / 2, 13, T);
  const nearTrees = [{ x: left - 27, z: zFront - 6, size: 7 }, { x: right + 32, z: zFront - 4, size: 8.6 }];

  // ---------- The plot on the table ----------
  const flatParts = siteParts(site), trees = siteTrees(site);
  const w = site.width / 2 - 3, d = site.depth / 2 - 3;
  const strings = [[-w, -d, 2 * w, 0.15], [-w, d, 2 * w, 0.15], [-w, -d, 0.15, 2 * d], [w, -d, 0.15, 2 * d]];
  const pegs = [[-w, -d], [w, -d], [-w, d], [w, d], [0, -d], [0, d], [-w, 0], [w, 0]];
  const stringSlot = slots.ghost + 1, trunkSlot = flatParts.length, pegSlot = trunkSlot + trees.length;
  const groundSlot = slots.drawing + 1, measureSlot = groundSlot + 1, stemSlot = measureSlot + measures.length;

  fields.solid.resize(slots.solid + 1);
  fields.drum.resize(slots.drum + 1);
  fields.ghost.resize(stringSlot + strings.length);
  fields.ground.resize(pegSlot + pegs.length);
  fields.tree.resize(trees.length * 3);
  fields.drawing.resize(stemSlot + nearTrees.length);
  fields.drawingDrum.resize(slots.drawingDrum + 1);
  fields.drawingTree.resize(nearTrees.length);
  stage.setSize({ width: site.width + 18, depth: site.depth + 60, height });
  stage.look.uFeet.value[0].set(x - 1.5, z + plan.slabFrom - 1.5, x + plan.length + 1.5, z + plan.depth + 1.5);

  // ---------- The drawing on the sheet, which draws itself once ----------

  let pen = still ? 1 : 0, ruler = still ? 1 : 0, paintDrawing = true;
  function startDrawing() {
    if (still) return;
    stage.animate("pen", { ms: DRAWING, delay: 350, curve: (t) => t }, (t) => { pen = t; paintDrawing = true; });
    stage.animate("ruler", { ms: MEASURING, delay: 350 + DRAWING * 0.82, curve: (t) => t }, (t) => { ruler = t; paintDrawing = true; });
  }
  function drawSheet() {
    paintDrawing = false;
    for (const { part, name, slot } of drawn) {
      const f = fields[name], base = baseOf(part.level);
      // From the ground up, and from left to right along each floor; details a little after the walls
      const order = 0.62 * ((base + part.y) / top) + 0.14 * (part.x / plan.length) + (part.stuff === "glass" || part.stuff === "rail" ? 0.1 : 0);
      const t = clamp((pen - order) / 0.14);
      f.place(slot, x + part.x + part.w / 2, base + part.y + part.h / 2, z + part.z + part.d / 2, t > 0 ? part.w : 0, t > 0 ? part.h : 0, t > 0 ? part.d : 0, part.tilt);
      const mine = part.unit === chosen.item.key && part.body;
      const marked = mine ? smooth(clamp((pen - 0.8) / 0.2)) : 0;
      f.paint(slot, mine ? "Booked" : part.body ? "Available" : part.colour, { ink: (part.ink ?? 1) * weight(part), panes: part.panes, stuff: part.stuff, drawn: t >= 1 ? 1 : t * 0.999, from: mine ? "Available" : null, mix: mine ? marked : 1 });
    }
    // The ground: one heavy line
    const line = smooth(clamp(pen / 0.2)), reach = plan.length + 84;
    fields.drawing.place(groundSlot, left - 42 + (reach * line) / 2, -0.35, zFront, reach * line, 0.7, 0.3);
    fields.drawing.paint(groundSlot, "ink", { ink: 0 });
    measures.forEach((m, i) => {
      const t = smooth(clamp((ruler - m.at) / 0.3));
      const wide = m.w > m.h;
      const mw = wide ? m.w * t : m.w, mh = wide ? m.h : m.h * t;
      fields.drawing.place(measureSlot + i, m.x + mw / 2, m.y + mh / 2, zFront, t ? mw : 0, t ? mh : 0, t ? 0.1 : 0);
      fields.drawing.paint(measureSlot + i, "rule", { ink: 0 });
    });
    nearTrees.forEach((tree, i) => {
      const t = smooth(clamp((pen - 0.3 - i * 0.12) / 0.3)), s = tree.size * t;
      fields.drawing.place(stemSlot + i, tree.x, s * 0.7, tree.z, t ? 0.5 : 0, s * 1.4, t ? 0.5 : 0);
      fields.drawing.paint(stemSlot + i, "trunk", { ink: 0.8 });
      fields.drawingTree.place(i, tree.x, s * 2.1, tree.z, s * 1.8, s * 2, s * 1.8);
      fields.drawingTree.paint(i, "tree", { ink: 0.8 });
    });
    for (const f of [fields.drawing, fields.drawingDrum, fields.drawingTree]) { f.moved(); f.painted(); }
  }
  // As a draughtsman does it: thick lines for the frame, thin ones for what is in it
  const weight = (part) => (part.stuff === "glass" ? 0.55 : part.stuff === "rail" ? 0.6 : part.body ? 0.5 : 1);

  // ---------- The camera ----------

  // The view at each moment of the story. `see`: the boxes that must be in the picture.
  const whole = [
    { x0: -site.width / 2 - 6, x1: site.width / 2 + 6, y0: -4, y1: 0, z0: -site.depth / 2 - 6, z1: site.depth / 2 + 32 },
    { x0: x, x1: x + plan.length, y0: 0, y1: height + ROOF_HEIGHT - 3, z0: z, z1: z + plan.depth },
  ];
  const mine = chosen.item, floor = baseOf(chosen.level);
  const near = [{ x0: x + mine.x - 24, x1: x + mine.x + mine.w + 24, y0: floor - 22, y1: floor + 27, z0: zFront - 4, z1: zFront + PULL }];
  const MOMENTS = [
    { at: 0, angle: 0, tilt: Math.PI / 2, lens: 5, see: [{ x0: left - 40, x1: right + 42, y0: -15, y1: top + 1, z0: zFront, z1: zFront }] },
    { at: 0.2, angle: 0.66, tilt: 1.02, lens: 24, see: whole },
    { at: 0.45, angle: 0.36, tilt: 1.14, lens: 24, see: whole },
    { at: 0.74, angle: 0.62, tilt: 1.16, lens: 24, see: whole },
    { at: 0.97, angle: 0.44, tilt: 1.24, lens: 24, see: near },
  ];
  let views = null; // worked out again when the picture changes its shape
  function findViews() {
    views = MOMENTS.map((m) => {
      stage.setLens(m.lens);
      const v = stage.viewOf(m.see, m.angle, m.tilt, 1.04);
      return { ...m, target: v.target, wide: v.distance * Math.tan((m.lens * Math.PI) / 360) }; // wide: half the height it shows
    });
  }
  function moveCamera(p) {
    if (!views) findViews();
    const next = views.findIndex((v) => v.at > p);
    const b = next < 0 ? views[views.length - 1] : views[next], a = next < 0 ? b : views[Math.max(0, next - 1)];
    const t = a === b ? 1 : smooth(during(p, a.at, b.at)), mix = (from, to) => from + (to - from) * t;
    const lens = mix(a.lens, b.lens);
    stage.setLens(lens);
    stage.jumpTo({ target: a.target.clone().lerp(b.target, t), distance: (a.wide * Math.pow(b.wide / a.wide, t)) / Math.tan((lens * Math.PI) / 360), angle: mix(a.angle, b.angle), tilt: mix(a.tilt, b.tilt) });
  }
  stage.onResize = () => { views = null; painted = -1; };

  // ---------- One picture ----------

  let shown = 0, target = 0, started = false, painted = -1;
  function setProgress(p) {
    target = clamp(Number(p) || 0);
    if (!started || still) { shown = target; started = true; stage.invalidate(); return; }
    // Follow the scroll with a little delay, so that a jumpy mouse wheel still gives a smooth picture
    if (Math.abs(target - shown) > 1e-5) stage.animate("follow", { ms: 900 }, () => { shown += (target - shown) * 0.14; if (Math.abs(target - shown) < 0.0003) shown = target; }, () => { shown = target; });
  }

  function draw() {
    const p = shown;
    if (p !== painted || !views) moveCamera(p); // it asks for another picture, so only when something changed
    if (paintDrawing) drawSheet();
    if (p !== painted) { painted = p; drawTable(p); onShow?.(p); }
    const { width, height: high } = stage.size();
    labels.update(wordsAt(p, high, width), stage.camera, width, high);
  }

  // The names: the measurements while the picture is still a flat drawing, and the number of the chosen flat
  let sheet = 1;
  function wordsAt(p, high, wide) {
    const list = [];
    const flatness = 1 - during(p, 0.01, 0.05);
    if (flatness > 0) for (const m of words) if (ruler >= m.at + 0.15) list.push({ ...m, text: (wide < 560 && m.short) || m.text, low: sheet * high, fade: flatness });
    if (pen >= 0.95) {
      const out = PULL * smooth(during(p, ...OUT));
      list.push({ text: flat, x: x + mine.x + mine.w * 0.5, y: floor + 10.6, z: zFront + out + 0.5, kind: "tag", first: 0, always: true, above: true });
    }
    return list;
  }

  function drawTable(p) {
    // Floors
    const levels = floors + 1, each = (BUILD[1] - BUILD[0]) / levels;
    const grow = Array.from({ length: levels }, (_, i) => ease.inOut(during(p, BUILD[0] + i * each, BUILD[0] + (i + 1.15) * each)));
    const plinth = ease.out(during(p, BUILD[0] - 0.04, BUILD[0]));
    const out = smooth(during(p, ...OUT)) * PULL, quiet = smooth(during(p, OUT[0] - 0.05, OUT[1] - 0.03));

    for (const { part, name, slot } of built) {
      const f = fields[name], level = part.level;
      let h = part.h;
      if (level < 0) h *= plinth;
      else if (part.colour === "frame") {
        // Up with its floor, gone when the floor above is half done
        const up = grow[level] > 0 && (grow[level + 1] ?? 1) < 0.5;
        h = up ? standing(part, part.y + part.h, Math.min(1, grow[level] * 3), 0) : 0;
      } else h = standing(part, plan.floors[level]?.height ?? ROOF_HEIGHT, grow[level], 0);
      if (h <= 0.001) { f.hide(slot); continue; }
      const own = part.unit === mine.key;
      f.place(slot, x + part.x + part.w / 2, baseOf(level) + part.y + h / 2, z + part.z + part.d / 2 + (own ? out : 0), part.w, h, part.d, part.tilt);
      let colour = part.colour, from = null, mix = 1;
      if (part.body) {
        const when = moments.get(part.unit);
        const booked = during(p, when.booked, when.booked + 0.02), sold = during(p, when.sold, when.sold + 0.02);
        colour = sold > 0 ? "Sold" : booked > 0 ? "Booked" : "Available";
        if (sold > 0 && sold < 1) { from = "Booked"; mix = sold; } else if (booked > 0 && booked < 1) { from = "Available"; mix = booked; }
        if (quiet > 0 && !own) { from = colour; colour = "Available"; mix = quiet * 0.86; } // the others go quiet
      }
      f.paint(slot, colour, { ink: part.ink ?? 1, panes: part.panes, stuff: part.stuff, from, mix });
    }
    stage.look.uFeetHigh.value[0] = 0.3 * during(p, 0.2, BUILD[0]) + 0.7 * during(p, BUILD[0], BUILD[1]);

    // The plan in dashes, which goes away floor by floor as the real floors fill it
    for (const { part, slot } of planned) {
      const level = part.level, there = (level < 0 ? plinth : grow[level]) < 1;
      if (!there) { fields.ghost.hide(slot); continue; }
      const own = part.unit === mine.key && part.body;
      fields.ghost.place(slot, x + part.x + part.w / 2, baseOf(level) + part.y + part.h / 2, z + part.z + part.d / 2, part.w, part.h, part.d);
      fields.ghost.paint(slot, own ? "Booked" : "plan", { ink: own ? 1.4 : part.ink ?? 1, fill: own ? 0.75 : part.body ? 0.05 : 0.02 });
    }

    // The plot: pegs and string first, the wall, the lawn and the trees when the building stands
    const taken = during(p, 0.46, 0.52), wall = ease.out(during(p, 0.48, 0.58));
    strings.forEach(([sx, sz, sw, sd], i) => {
      if (taken >= 1) { fields.ghost.hide(stringSlot + i); return; }
      fields.ghost.place(stringSlot + i, sx + sw / 2, 2.6, sz + sd / 2, sw, 0.15, sd);
      fields.ghost.paint(stringSlot + i, "plan", { ink: 1 });
    });
    pegs.forEach(([px, pz], i) => {
      const h = 4.6 * (1 - taken);
      if (h > 0) fields.ground.place(pegSlot + i, px, h / 2, pz, 0.9, h, 0.9); else fields.ground.hide(pegSlot + i);
      fields.ground.paint(pegSlot + i, "Booked", { ink: 0.5 });
    });
    flatParts.forEach((g, i) => {
      const grows = /^(wall|gate|lawn|drive)/.test(g.key) ? wall : 1, h = g.h * grows;
      if (h > 0.001) fields.ground.place(i, g.x + g.w / 2, g.y + h / 2, g.z + g.d / 2, g.w, h, g.d); else fields.ground.hide(i);
      fields.ground.paint(i, g.colour, { ink: g.ink ?? 0.8, stuff: g.stuff, panes: g.panes });
    });
    trees.forEach((t, i) => {
      const size = t.size * ease.out(during(p, 0.5 + chance(i) * 0.06, 0.58 + chance(i) * 0.06)), trunk = size * 1.2;
      if (size > 0) fields.ground.place(trunkSlot + i, t.x, trunk / 2, t.z, 0.6, trunk, 0.6); else fields.ground.hide(trunkSlot + i);
      fields.ground.paint(trunkSlot + i, "trunk", { ink: 0.6 });
      treeCrown({ size }, i).forEach((c, k) => {
        fields.tree.place(i * 3 + k, t.x + c.x, c.y, t.z + c.z, c.size, c.size, c.size);
        fields.tree.paint(i * 3 + k, "tree", { ink: 0 });
      });
    });
    for (const f of [fields.solid, fields.drum, fields.ghost, fields.ground, fields.tree]) { f.moved(); f.painted(); }
    stage.shadowsChanged();
  }

  startDrawing();
  return {
    setProgress,
    // part: how much of the picture the sheet covers, from the top (0 to 1)
    setSheet(part) { sheet = part; const on = part > 0; for (const f of [fields.drawing, fields.drawingDrum, fields.drawingTree]) f.mesh.visible = on; stage.setSheet(part); },
    setPlace(place) { views = null; stage.setPlace(place); },
    dispose() { for (const f of Object.values(fields)) f.dispose(); labels.dispose(); stage.dispose(); },
  };
}
