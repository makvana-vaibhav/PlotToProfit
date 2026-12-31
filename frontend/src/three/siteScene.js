// The scale model: a plot with its buildings. Used by ProjectExplorer.jsx and LayoutPreview.jsx.
//
//   const scene = createSiteScene(box, { onPick, onHint, still });
//   scene.setData({ buildings, units, landSqFt });      // builds the model, or changes only what is different
//   scene.setView({ print, building, floor, spread, selected });
//   scene.zoom(0.8); scene.turn(0.5); scene.reset(); scene.dispose();
//
// How it moves: every floor has a few numbers (how far it has grown, how far it is cut open), and every unit
// one (how far it is pulled out). An animation only changes those numbers; then place() works out where each
// box is. So any two animations can run together, and stopping halfway is never a problem.

import { BufferAttribute, BufferGeometry, Color, LineBasicMaterial, LineSegments, Ray, Raycaster, Spherical, Vector2, Vector3, Box3 } from "three";
import { BoxField } from "./boxes.js";
import { createLabels } from "./labels.js";
import { buildingParts, ROOF_HEIGHT, siteParts, siteTrees, standing, treeCrown } from "./parts.js";
import { buildingPlan, builtHeight, floorName, planHeight, roomsOf, sitePlan } from "./plan.js";
import { createStage, ease } from "./stage.js";
import { PRINT } from "./theme.js";

const HOME = { angle: 0.6, tilt: 1.12 };      // the first view: from the right of the road, a little above
const TALL = { angle: 0.68, tilt: 0.98 };     // on a tall, narrow screen: a little higher up
const OPEN = { angle: 0.42, tilt: 0.66 };     // looking down into an open floor
const LIFT = 15;                              // feet between two floors when they are fully lifted apart
const PULL = 7;                               // feet a selected unit slides out

export function createSiteScene(box, { onPick, onHint, still = false, compact = false } = {}) {
  const stage = createStage(box, { onDraw: draw, onHint });
  const labels = createLabels(box);
  const ms = (time) => (still ? 0 : time);

  // The boxes, in groups that need a different shape or material
  const fields = {
    solid: new BoxField(stage.look), ghost: new BoxField(stage.look, { ghost: true }),
    drum: new BoxField(stage.look, { shape: "drum" }), ground: new BoxField(stage.look), tree: new BoxField(stage.look, { shape: "ball" }),
  };
  for (const field of Object.values(fields)) field.onRebuild = (old, mesh) => { if (old) stage.scene.remove(old); stage.scene.add(mesh); };

  let site = null;             // where the buildings stand
  let models = [];             // one per building: { id, plan, x, z, levels, bases }
  let pieces = new Map();      // every box: key -> { part, model, field, slot, now, from, ... }
  let view = { print: false, building: null, floor: null, spread: 0, selected: null, covered: 0 };
  let spread = 0, morph = 1, print = 0, hovered = null, firstTime = true, moved = true, repaint = true;
  let covered = 0, cameFrom = null;
  const pulls = new Map();     // unit key -> how far it is pulled out, 0 to 1
  const dimensions = createDimensions(stage.scene);

  // ---------- Data ----------

  function setData({ buildings, units, landSqFt }) {
    const plans = buildings.map((b) => {
      const mine = units.filter((u) => b.buildingId == null || u.buildingId == null || u.buildingId === b.buildingId);
      return { id: b.buildingId ?? "one", plan: buildingPlan(b, mine) };
    });
    site = sitePlan(plans.map((p) => p.plan), landSqFt);
    const old = new Map(models.map((m) => [m.id, m]));
    models = plans.map(({ id, plan }) => {
      const place = site.places.find((p) => p.plan === plan);
      const count = plan.floors.length + 1; // the floors, and the roof
      const before = old.get(id)?.levels || [];
      const levels = Array.from({ length: count }, (_, i) => before[i] || { grow: 1, cut: 0 });
      return { id, plan, x: place.x, z: place.z, levels, bases: [] };
    });

    // Match the new boxes with the old ones by their key. A new one grows, a missing one shrinks, the rest moves over.
    const next = new Map();
    for (const model of models) {
      for (const part of buildingParts(model.plan)) {
        const field = part.round ? "drum" : part.ghost ? "ghost" : "solid";
        const key = `${model.id}|${field}|${part.key}`;
        const known = pieces.get(key);
        next.set(key, {
          key, part, model, field, slot: 0, now: known?.now || new Float32Array(6), from: known ? known.now.slice() : null,
          oldColour: known && known.part.colour !== part.colour ? known.part.colour : known || firstTime || part.unit == null || compact === false ? null : "fresh",
        });
      }
    }
    const leaving = firstTime ? [] : [...pieces.values()].filter((p) => !next.has(p.key) && !p.leaving && p.now[4] > 0);
    for (const p of leaving) next.set(p.key, { ...p, from: p.now.slice(), leaving: true });
    pieces = next;
    assignSlots();
    buildGround();
    moved = repaint = true;

    if (firstTime) { firstTime = false; morph = 1; stage.jumpTo(viewFor(view)); rise(); return; }
    morph = 0;
    stage.animate("morph", { ms: ms(420), curve: ease.settle }, (t) => { morph = t; moved = true; repaint = true; }, () => {
      const gone = [...pieces.values()].filter((p) => p.leaving);
      for (const p of gone) pieces.delete(p.key);
      for (const p of pieces.values()) { p.from = null; p.oldColour = null; }
      if (gone.length) assignSlots();
      moved = repaint = true;
    });
    fold();
    // Keep the angle the person chose; only move back or closer when the model changed size
    const at = stage.now();
    stage.flyTo(viewFor(view, at.angle, at.tilt), ms(500));
  }

  // Gives every box a place in its group
  function assignSlots() {
    const count = { solid: 0, ghost: 0, drum: 0 };
    for (const p of pieces.values()) p.slot = count[p.field]++;
    for (const name of Object.keys(count)) fields[name].resize(count[name]);
  }

  function buildGround() {
    const flat = siteParts(site), trees = siteTrees(site);
    fields.ground.resize(flat.length + trees.length);
    flat.forEach((p, i) => {
      fields.ground.place(i, p.x + p.w / 2, p.y + p.h / 2, p.z + p.d / 2, p.w, p.h, p.d);
      fields.ground.paint(i, p.colour, { ink: p.ink ?? 0.8, stuff: p.stuff, panes: p.panes });
    });
    // Trees as in a model: a few balls of foam on a stick
    fields.tree.resize(trees.length * 3);
    trees.forEach((t, i) => {
      const n = flat.length + i, trunk = t.size * 1.2;
      fields.ground.place(n, t.x, trunk / 2, t.z, 0.6, trunk, 0.6);
      fields.ground.paint(n, "trunk", { ink: 0.6 });
      treeCrown(t, i).forEach((c, k) => {
        fields.tree.place(i * 3 + k, t.x + c.x, c.y, t.z + c.z, c.size, c.size, c.size);
        fields.tree.paint(i * 3 + k, "tree", { ink: k ? 0 : 0.7 });
      });
    });
    for (const f of [fields.ground, fields.tree]) { f.moved(); f.painted(); }
    // Where the buildings stand, for the soft dark round their foot
    stage.look.uFeet.value.forEach((feet, i) => {
      const m = models[i];
      if (m) feet.set(m.x - 1.5, m.z + m.plan.slabFrom - 1.5, m.x + m.plan.length + 1.5, m.z + m.plan.depth + 1.5);
    });
    stage.setSize({ width: site.width + 18, depth: site.depth + 70, height: Math.max(30, ...models.map((m) => planHeight(m.plan))) });
    measure();
  }

  // The measurement lines of the blueprint: round the chosen building, or round its open floor
  function measure() {
    const chosen = view.building == null ? models : models.filter((m) => m.id === view.building);
    dimensions.build(chosen.map((m) => {
      const f = view.floor == null ? 0 : Math.min(view.floor, m.plan.floors.length - 1);
      const base = view.floor == null ? 0 : startOf(m.plan) + m.plan.floors.slice(0, f).reduce((t, a) => t + a.height, 0) + f * view.spread * LIFT;
      // The height only makes sense while the whole building stands in one piece
      const high = view.floor == null && view.spread === 0 ? startOf(m.plan) + planHeight(m.plan) : 0;
      return { x: m.x, z: m.z, length: m.plan.length, depth: m.plan.depth, off: m.plan.type === "terrace" ? 3 : 10, base, high };
    }));
  }

  // The first time, the floors go up one after the other, each building a little after the one before it
  function rise() {
    models.forEach((model, m) => {
      const n = model.levels.length;
      const step = Math.min(150, 1500 / n);
      model.levels.forEach((level, i) => {
        if (!still) level.grow = 0;
        stage.animate(`grow ${model.id} ${i}`, { ms: ms(520), delay: 250 + m * 180 + i * step, curve: ease.settle }, (t) => { level.grow = t; moved = true; });
      });
    });
  }

  // ---------- What is shown ----------

  function setView(change) {
    const before = view;
    view = { ...view, ...change };
    if (!site) return;
    if (view.print !== before.print) {
      const from = print, to = view.print ? 1 : 0;
      // The blueprint sheet rolls down over the model, or up again
      stage.animate("print", { ms: ms(1100), curve: ease.inOut }, (t) => { print = from + (to - from) * t; stage.setSheet(print); dimensions.show(print); });
    }
    if (view.selected !== before.selected) {
      repaint = true;
      if (before.selected != null) slide(before.selected, 0);
      if (view.selected != null) slide(view.selected, 1);
    }
    const reframe = view.building !== before.building || view.floor !== before.floor;
    if (reframe || view.spread !== before.spread) measure();
    if (reframe) {
      fold();
      cameFrom = null;
      stage.flyTo(viewFor(view, sideOf(view.selected, viewFor(view).angle)), ms(850));
    } else if (view.selected != null && view.selected !== before.selected) {
      const at = stage.goal(), angle = sideOf(view.selected, at.angle);
      if (angle !== at.angle) stage.flyTo({ ...at, angle }, ms(850));
    }
    if (view.covered !== before.covered || (view.covered && view.selected !== before.selected)) makeRoom();
    if (view.spread !== before.spread) {
      // The camera steps back exactly as much as the floors come apart, at the angle and the zoom it already has
      const from = spread, to = view.spread;
      stage.animate("spread", { ms: ms(260) }, (t) => {
        const at = stage.now(), before = stage.viewOf(frameOf(view, spread), at.angle, at.tilt);
        spread = from + (to - from) * t;
        moved = true;
        if (stage.flying()) return; // it is already on its way to a view that counts with it
        const after = stage.viewOf(frameOf(view, spread), at.angle, at.tilt);
        stage.setLimits(after.distance);
        stage.jumpTo({ ...at, target: at.target.add(after.target.sub(before.target)), distance: at.distance * (after.distance / before.distance) });
      });
    }
    stage.invalidate();
  }

  const bodyOf = (key) => [...pieces.values()].find((p) => p.part.body && p.part.unit === key && !p.leaving);

  // The angle from which a unit can be seen: the one there is, or round the other side when the unit faces away
  function sideOf(key, angle) {
    const p = key == null || view.floor != null ? null : bodyOf(key);
    if (!p || p.part.pull * Math.cos(angle) > 0.3) return angle;
    return Math.atan2((Math.sin(angle) < 0 ? -1 : 1) * Math.sin(HOME.angle), p.part.pull * Math.cos(HOME.angle));
  }

  // On a phone the details panel covers the lower part of the picture: the chosen unit moves into the part
  // that is still free, and back when the panel closes.
  function makeRoom() {
    const from = covered, to = view.covered;
    stage.animate("room", { ms: ms(420), curve: ease.inOut }, (t) => { covered = from + (to - from) * t; stage.shift(covered / 2); });
    const at = stage.goal();
    if (to > 0) {
      const p = bodyOf(view.selected);
      if (!p) return;
      cameFrom ??= at.target;
      const y = p.model.bases[p.part.level] + p.part.h / 2;
      stage.flyTo({ ...at, target: new Vector3(p.model.x + p.part.x + p.part.w / 2, y, p.model.z + p.part.z + p.part.d / 2) }, ms(420));
    } else if (cameFrom) {
      stage.flyTo({ ...at, target: cameFrom }, ms(420));
      cameFrom = null;
    }
  }

  function slide(key, to) {
    const from = pulls.get(key) || 0;
    stage.animate(`pull ${key}`, { ms: ms(to ? 420 : 260), curve: ease.settle }, (t) => { pulls.set(key, from + (to - from) * t); moved = true; });
  }

  // Shows one building, and maybe one floor of it. The other buildings fold down to their footprint, so that
  // nothing stands in front. Above an open floor everything folds away too, and then its walls are cut open.
  function fold() {
    for (const model of models) {
      const aside = view.building != null && model.id !== view.building;
      const open = view.floor != null && !aside ? Math.min(view.floor, model.plan.floors.length - 1) : null;
      const last = model.levels.length - 1;
      const above = aside ? last + 1 : open == null ? 0 : last - open;
      model.levels.forEach((level, i) => {
        const grow = aside || (open != null && i > open) ? 0 : 1;
        const cut = open === i ? 1 : 0;
        const pause = Math.min(28, 260 / Math.max(1, above));
        if (level.grow !== grow) {
          const from = level.grow;
          stage.animate(`grow ${model.id} ${i}`, { ms: ms(300), delay: ms(grow ? i * 22 : (last - i) * pause) }, (t) => { level.grow = from + (grow - from) * t; moved = true; });
        }
        if (level.cut !== cut) {
          const from = level.cut;
          stage.animate(`cut ${model.id} ${i}`, { ms: ms(520), delay: ms(cut ? above * pause + 160 : 0), curve: ease.inOut }, (t) => { level.cut = from + (cut - from) * t; moved = true; });
        }
      });
    }
    repaint = true;
  }

  // What the camera has to keep in sight, as boxes. lift: how far the floors are apart
  function frameOf(v, lift = v.spread) {
    const chosen = models.find((m) => m.id === v.building) || (models.length === 1 ? models[0] : null);
    if (!chosen) {
      const w = site.width / 2, d = site.depth / 2;
      return [
        { x0: -w, x1: w, y0: -4, y1: 0, z0: -d - 4, z1: d + 35 }, // the plot with the road in front of it
        ...models.map((m) => ({ x0: m.x, x1: m.x + m.plan.length, y0: 0, y1: heightOf(m, lift) + 13, z0: m.z, z1: m.z + m.plan.depth })),
      ];
    }
    const { plan, x, z } = chosen;
    if (v.floor != null) {
      const f = Math.min(v.floor, plan.floors.length - 1);
      const base = startOf(plan) + plan.floors.slice(0, f).reduce((t, a) => t + a.height, 0) + f * lift * LIFT;
      return [{ x0: x - 2, x1: x + plan.length + 2, y0: base, y1: base + 5, z0: z + plan.slabFrom - 4, z1: z + plan.depth + 4 }];
    }
    const rim = compact ? 7 : 14;
    return [
      { x0: x - rim, x1: x + plan.length + rim, y0: 0, y1: 1, z0: z - rim, z1: z + plan.depth + rim },
      { x0: x - 3, x1: x + plan.length + 3, y0: 0, y1: heightOf(chosen, lift), z0: z - 3, z1: z + plan.depth + 3 },
    ];
  }
  const startOf = (plan) => (plan.type === "terrace" ? 0.4 : 1.5);
  const heightOf = (model, lift) => startOf(model.plan) + planHeight(model.plan) + (model.plan.type === "terrace" ? 8 : 14) + model.plan.floors.length * lift * LIFT;
  function viewFor(v, angle, tilt) {
    const best = v.floor != null ? OPEN : stage.camera.aspect < 0.95 ? TALL : HOME;
    angle ??= v.building == null && v.floor == null && models.length > 1 ? clearest(best) : best.angle;
    tilt ??= best.tilt;
    const found = stage.viewOf(frameOf(v), angle, tilt, stage.camera.aspect < 0.95 ? 1.03 : 1.05);
    stage.setLimits(found.distance);
    return found;
  }

  // With several buildings: the angle from which the buildings hide each other the least. What is built counts
  // most; a planned building in front hides less, because one can look through it.
  function clearest({ angle: first, tilt }) {
    const boxes = models.map((m) => ({ x0: m.x, x1: m.x + m.plan.length, z0: m.z, z1: m.z + m.plan.depth, solid: builtHeight(m.plan), top: planHeight(m.plan) }));
    const toEye = new Vector3(), mark = new Vector3();
    const seen = (angle) => {
      toEye.setFromSpherical(new Spherical(1, tilt, angle));
      let score = 0;
      for (const b of boxes) {
        const high = b.solid || b.top, worth = b.solid ? 1 : 0.3;
        for (const across of [0.1, 0.5, 0.9]) for (const up of [0.2, 0.5, 0.8]) {
          const marks = [[b.x0 + (b.x1 - b.x0) * across, b.z1], [angle > 0 ? b.x1 : b.x0, b.z0 + (b.z1 - b.z0) * across]]; // on the two walls one sees
          for (const [x, z] of marks) {
            ray.set(mark.set(x, high * up, z), toEye);
            let clear = 1;
            for (const o of boxes) {
              if (o === b) continue;
              hitBox.min.set(o.x0, 0, o.z0); hitBox.max.set(o.x1, o.top, o.z1);
              const inFront = ray.intersectBox(hitBox, hit);
              if (inFront) clear = Math.min(clear, hit.y < o.solid ? 0 : 0.5);
            }
            score += clear * worth;
          }
        }
      }
      return score;
    };
    let best = first, most = seen(first) * 1.04; // the usual angle, unless another one is clearly better
    for (const angle of [-0.6, 0.35, -0.35, 0.9, -0.9]) {
      const score = seen(angle);
      if (score > most) { most = score; best = angle; }
    }
    return best;
  }

  stage.onResize = (before) => {
    if (!site) return;
    // A different shape of window: keep the view, step back or closer by what the new shape needs
    const at = stage.now(), aspect = stage.camera.aspect;
    const fit = stage.viewOf(frameOf(view), at.angle, at.tilt).distance;
    stage.camera.aspect = before;
    const old = stage.viewOf(frameOf(view), at.angle, at.tilt).distance;
    stage.camera.aspect = aspect;
    stage.jumpTo({ ...at, distance: at.distance * (fit / old) });
  };

  // ---------- Placing and painting the boxes ----------

  const goal = new Float32Array(6); // x, y, z of the middle and w, h, d of the box being placed
  function goalOf(p) {
    const { part, model } = p;
    let x = model.x + part.x, z = model.z + part.z, y = part.y, h = part.h;
    if (part.level >= 0) {
      const level = model.levels[part.level];
      const floor = model.plan.floors[part.level];
      h = standing(part, floor ? floor.height : ROOF_HEIGHT, level.grow, level.cut);
      y += model.bases[part.level];
      if (part.unit != null && part.pull) { const out = pulls.get(part.unit); if (out) z += part.pull * out * PULL; }
    }
    goal[0] = x + part.w / 2; goal[1] = y + h / 2; goal[2] = z + part.d / 2;
    goal[3] = h > 0.001 ? part.w : 0; goal[4] = h > 0.001 ? h : 0; goal[5] = h > 0.001 ? part.d : 0;
  }

  function place() {
    for (const model of models) {
      let y = startOf(model.plan);
      model.levels.forEach((level, i) => {
        model.bases[i] = y;
        y += (model.plan.floors[i]?.height || 0) * level.grow + spread * LIFT * Math.min(1, level.grow);
      });
    }
    for (const p of pieces.values()) {
      const { now, from } = p;
      if (p.leaving) { // sinks into its own floor
        const keep = 1 - morph;
        now.set(from); now[4] = from[4] * keep; now[1] = from[1] - (from[4] - now[4]) / 2;
        if (keep <= 0) now.fill(0);
      } else {
        goalOf(p);
        if (morph < 1) {
          if (from && from[4] > 0) for (let i = 0; i < 6; i++) now[i] = from[i] + (goal[i] - from[i]) * morph;
          else { now.set(goal); now[4] = goal[4] * morph; now[1] = goal[1] - (goal[4] - now[4]) / 2; }
        } else now.set(goal);
      }
      fields[p.field].place(p.slot, now[0], now[1], now[2], now[3], now[4], now[5], p.part.tilt);
    }
    fields.solid.moved(); fields.ghost.moved(); fields.drum.moved();
    // A building that folds away takes the dark round its foot with it
    models.slice(0, stage.look.uFeet.value.length).forEach((m, i) => { stage.look.uFeetHigh.value[i] = (m.plan.floors.some((f) => f.built) ? 1 : 0.35) * m.levels[0].grow; });
    for (let i = models.length; i < stage.look.uFeet.value.length; i++) stage.look.uFeetHigh.value[i] = 0;
    stage.shadowsChanged();
    moved = false;
  }

  function paint() {
    for (const p of pieces.values()) {
      const { part } = p;
      const mine = part.unit != null && part.unit === view.selected;
      const near = part.unit != null && part.unit === hovered && !mine;
      let colour = part.colour, fill = 0;
      const status = colour === "Booked" || colour === "Sold";
      if (part.ghost) { fill = status ? 0.24 : 0.03; if (!status) colour = "plan"; }
      // Below an open floor the units go plain, so that only the open floor carries colour
      if (status && view.floor != null && part.level < view.floor && (view.building == null || p.model.id === view.building)) colour = "Available";
      fields[p.field].paint(p.slot, colour, {
        ink: (part.ink ?? 1) * (mine && part.body ? 1.9 : 1), panes: part.panes, stuff: part.stuff, fill, glow: near ? 0.35 : mine ? 0.12 : 0,
        from: p.oldColour, mix: p.oldColour ? morph : 1,
      });
    }
    fields.solid.painted(); fields.ghost.painted(); fields.drum.painted();
    repaint = false;
  }

  function draw() {
    if (!site) return;
    if (moved) place();
    if (repaint) paint();
    const { width, height } = stage.size();
    labels.update(labelList(), stage.camera, width, height);
  }

  // ---------- Names and numbers ----------

  const eye = new Vector3(), spot = new Vector3(), ray = new Ray(), hitBox = new Box3(), hit = new Vector3();
  function labelList() {
    const list = [];
    eye.copy(stage.camera.position);
    const scale = stage.scale(); // pixels a foot: room names wait until the rooms are large enough
    const growing = models.some((m) => m.levels.some((l) => l.grow > 0 && l.grow < 1));
    for (const model of models) {
      const { plan } = model;
      const top = model.levels.length - 1;
      const focus = model.id === view.building || models.length === 1;
      if (!compact && models.length > 1 && !(view.floor != null && focus)) {
        const at = [model.x + plan.length / 2, model.bases[top] + (model.levels[top].grow > 0.5 ? (plan.type === "terrace" ? 13 : 18) : 4), model.z + plan.depth / 2];
        if (!hiddenBehind(model, ...at)) list.push({ text: plan.building.buildingName || "Building", x: at[0], y: at[1], z: at[2], kind: "name", big: true, first: 1, always: true, above: true });
      }
      // Floor names down one corner, once a building is looked at by itself
      if (focus && view.floor == null && !growing && plan.floors.length > 1 && (plan.type === "block" || plan.floors[0].items.length)) {
        const side = eye.x > model.x + plan.length / 2 ? -1 : 1;
        const x = side < 0 ? model.x - 3 : model.x + plan.length + 3;
        const z = eye.z > model.z + plan.depth / 2 ? model.z + plan.depth : model.z;
        const towards = eye.z > z ? 1 : -1; // seen from behind, left and right swap
        plan.floors.forEach((f, i) => list.push({ text: floorName(i), x: x + side * 3.5, y: model.bases[i] + f.height / 2, z, beside: side * towards, kind: "floor", first: 3 + (i % 2 ? 0.5 : 0) }));
      }
    }
    for (const p of pieces.values()) {
      const { part, model } = p;
      if (!part.body || p.leaving) continue;
      const { plan } = model;
      const level = model.levels[part.level];
      const picked = part.unit === view.selected;
      if (level.grow < 0.95) continue;
      const item = itemOf(p);
      if (!item) continue;
      const number = String(item.unit.unitNumber ?? "");
      const x = model.x + part.x + part.w / 2, base = model.bases[part.level];
      if (level.cut > 0.6) { // on the floor of the open unit, and its room names when there is space for them
        const out = (pulls.get(part.unit) || 0) * PULL * part.pull;
        const inside = roomsOf(item);
        const hall = inside.rooms.reduce((a, b) => (b.w * b.d * (b.kind === "living" || b.kind === "hall" || b.kind === "shop" ? 3 : 1) > a.w * a.d * (a.kind === "living" || a.kind === "hall" || a.kind === "shop" ? 3 : 1) ? b : a));
        const at = (r) => ({ x: model.x + item.x + r.x + r.w / 2, z: model.z + out + (item.facing === "front" ? item.z + item.d - r.y - r.d / 2 : item.z + r.y + r.d / 2) });
        list.push({ text: number, ...at(hall), y: base + 4, kind: `unit ${item.unit.status || "Available"}${picked ? " picked" : ""}`, first: picked ? 0 : 4, room: picked || plan.type === "terrace" ? null : { x: Math.min(part.w, hall.w * 1.6), z: 0 } });
        if (scale > 3.6 || picked) for (const r of inside.rooms) if (r !== hall && r.kind !== "passage") list.push({ text: r.short, ...at(r), y: base + 2.5, kind: "room", first: 8 - Math.min(2, (r.w * r.d) / 100), room: { x: r.w * 0.95, z: 0 } });
        continue;
      }
      if (!picked && !compact && models.length > 1 && model.id !== view.building) continue; // too many numbers when all buildings are in sight
      if (view.floor != null && (view.building == null || model.id === view.building)) continue; // the floors under the open one stay quiet
      if (plan.type === "terrace" && part.level > 0) continue; // a house needs its number only once
      const front = part.pull > 0;
      const z = model.z + (front ? part.z + part.d : part.z) + (front ? 1 : -1) * (0.6 + (pulls.get(part.unit) || 0) * PULL);
      const y = base + part.y + Math.min(part.h, 10) / 2;
      const facing = ((front ? 1 : -1) * (eye.z - z)) / Math.hypot(eye.x - x, eye.y - y, eye.z - z);
      if (facing < 0.22) continue;
      if (!picked && hiddenBehind(model, x, y, z)) continue;
      list.push({ text: number, x, y, z, kind: `unit ${item.unit.status || "Available"}${picked ? " picked" : ""}`, first: picked ? 0 : 5, room: picked ? null : { x: part.w, z: 0 }, always: picked });
    }
    if (print > 0.6 && !growing) list.push(...dimensions.marks().filter((m) => !hiddenBehind(null, m.x, m.y, m.z)));
    return list;
  }

  // Is another building than its own between the eye and this point?
  function hiddenBehind(own, x, y, z) {
    spot.set(x, y, z).sub(eye);
    const far = spot.length();
    ray.set(eye, spot.normalize());
    return models.some((m) => {
      if (m === own) return false;
      hitBox.min.set(m.x, 0, m.z); hitBox.max.set(m.x + m.plan.length, m.bases[m.levels.length - 1], m.z + m.plan.depth);
      return ray.intersectBox(hitBox, hit) && hit.distanceTo(eye) < far;
    });
  }

  function itemOf(p) {
    if (!p.item) p.item = p.model.plan.floors[p.part.level]?.items.find((i) => i.key === p.part.unit);
    return p.item;
  }

  // ---------- Pointing and choosing ----------

  const caster = new Raycaster(), pointer = new Vector2();
  function unitAt(e) {
    const area = stage.canvas.getBoundingClientRect();
    pointer.set(((e.clientX - area.left) / area.width) * 2 - 1, 1 - ((e.clientY - area.top) / area.height) * 2);
    caster.setFromCamera(pointer, stage.camera);
    let best = null, nearest = Infinity;
    for (const p of pieces.values()) {
      const { part, model, now } = p;
      if (!part.body || p.leaving) continue;
      const level = model.levels[part.level];
      if (level.grow < 0.5) continue;
      const open = level.cut > 0.5;
      const w = part.w / 2, d = part.d / 2, x = model.x + part.x + w;
      const z = open ? model.z + part.z + d : now[2];
      const y0 = model.bases[part.level] + part.y, y1 = y0 + (open ? 1.5 : part.h);
      hitBox.min.set(x - w, y0, z - d); hitBox.max.set(x + w, y1, z + d);
      if (!caster.ray.intersectBox(hitBox, hit)) continue;
      const distance = hit.distanceTo(caster.ray.origin);
      if (distance < nearest) { nearest = distance; best = p; }
    }
    return best;
  }

  let down = null, moveFrame = 0;
  const onDown = (e) => { down = { x: e.clientX, y: e.clientY }; };
  const onUp = (e) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7 || e.button > 0) { down = null; return; }
    down = null;
    const found = unitAt(e);
    onPick?.(found ? found.part.unit : null, found ? itemOf(found).unit : null, found?.model.id);
  };
  const onMove = (e) => {
    if (e.pointerType !== "mouse" || e.buttons || moveFrame || !onPick) return;
    moveFrame = requestAnimationFrame(() => { moveFrame = 0; setHover(unitAt(e)?.part.unit ?? null); });
  };
  const onOut = () => setHover(null);
  function setHover(key) {
    if (key === hovered) return;
    hovered = key;
    stage.canvas.style.cursor = key == null ? "" : "pointer";
    repaint = true;
    stage.invalidate();
  }
  stage.canvas.addEventListener("pointerdown", onDown);
  stage.canvas.addEventListener("pointerup", onUp);
  stage.canvas.addEventListener("pointermove", onMove);
  stage.canvas.addEventListener("pointerleave", onOut);

  return {
    setData, setView,
    zoom(factor) { const at = stage.goal(); stage.flyTo({ ...at, distance: at.distance * factor }, ms(240)); },
    turn(angle) { const at = stage.goal(); stage.flyTo({ ...at, angle: at.angle + angle }, ms(380)); },
    reset() { stage.flyTo(viewFor(view), ms(600)); },
    dispose() {
      cancelAnimationFrame(moveFrame);
      stage.canvas.removeEventListener("pointerdown", onDown);
      stage.canvas.removeEventListener("pointerup", onUp);
      stage.canvas.removeEventListener("pointermove", onMove);
      stage.canvas.removeEventListener("pointerleave", onOut);
      for (const field of Object.values(fields)) field.dispose();
      dimensions.dispose();
      labels.dispose();
      stage.dispose();
    },
    stats: () => ({ boxes: pieces.size, calls: stage.renderer.info.render.calls, triangles: stage.renderer.info.render.triangles, frame: stage.renderer.info.render.frame }),
  };
}

// The measurement lines of the blueprint: length and depth along two sides, height up one corner, each with
// a slanted tick at both ends as a draughtsman draws them.
function createDimensions(scene) {
  const material = new LineBasicMaterial({ color: new Color(PRINT.ink), transparent: true, opacity: 0 });
  let lines = null, marks = [];
  const feet = (value) => `${Math.round(value)} ft`;
  const T = 1.6; // half the length of a tick
  return {
    build(boxes) {
      const points = [];
      const line = (...ends) => points.push(...ends);
      marks = [];
      for (const { x: x0, z: z0, length, depth, off, base, high } of boxes) {
        const x1 = x0 + length, z1 = z0 + depth, y = base + 0.6;
        const front = z1 + off, side = x1 + 10, back = z0 - 4;
        line(x0, y, front, x1, y, front);
        line(x0 - T, y, front + T, x0 + T, y, front - T, x1 - T, y, front + T, x1 + T, y, front - T);
        line(x0, y, z1 + 1, x0, y, front + 2, x1, y, z1 + 1, x1, y, front + 2);
        line(side, y, z0, side, y, z1);
        line(side - T, y, z0 + T, side + T, y, z0 - T, side - T, y, z1 + T, side + T, y, z1 - T);
        line(x1 + 1, y, z0, side + 2, y, z0, x1 + 1, y, z1, side + 2, y, z1);
        marks.push(
          { text: feet(length), x: (x0 + x1) / 2, y, z: front, room: { x: length, z: 0 } },
          { text: feet(depth), x: side, y, z: (z0 + z1) / 2, room: { x: 0, z: depth } },
        );
        if (!high) continue;
        line(side, 0, back, side, high, back);
        line(side - T, high - T, back, side + T, high + T, back, side - T, -T, back, side + T, T, back);
        line(x1 + 2, high, z0 - 2, side + 2, high, back);
        marks.push({ text: feet(high), x: side, y: high / 2, z: back, room: { x: 0, y: high, z: 0 } });
      }
      lines?.geometry.dispose();
      if (lines) scene.remove(lines);
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
      lines = new LineSegments(geometry, material);
      lines.visible = material.opacity > 0.01;
      lines.frustumCulled = false;
      scene.add(lines);
    },
    show(t) { material.opacity = Math.max(0, t * 1.6 - 0.75); if (lines) lines.visible = material.opacity > 0.01; },
    marks: () => marks.map((m) => ({ ...m, kind: "measure", first: 2 })),
    dispose() { lines?.geometry.dispose(); material.dispose(); },
  };
}
