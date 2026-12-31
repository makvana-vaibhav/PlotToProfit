// The model on the landing page. One number, `progress` (0 to 1), decides everything in the picture:
//
//   0.00  an empty plot, measured out with pegs and string
//   0.08  the building is drawn as a blueprint, line by line, from the ground up
//   0.32  floor after floor rises into the drawing, with scaffolding round the floor being built
//   0.72  units are booked (ochre), then sold (fired brick), one after the other
//   1.00  a finished, sold building
//
// The camera goes slowly round it meanwhile. Scrolling back plays everything backwards, because nothing here
// remembers what happened before: every frame is worked out from `progress` alone.

import { BoxField } from "./boxes.js";
import { buildingParts, ROOF_HEIGHT, siteParts, siteTrees, standing } from "./parts.js";
import { buildingPlan, sitePlan } from "./plan.js";
import { createStage, ease } from "./stage.js";

const FLOORS = 7;

// The part of the story between two moments, as 0 to 1
const during = (p, from, to) => Math.min(1, Math.max(0, (p - from) / (to - from)));
// A fixed "random" number per unit, so that every visitor sees the same story
const chance = (i) => { const n = Math.sin(i * 91.7 + 13.3) * 43758.5453; return n - Math.floor(n); };

export function createStoryScene(box, { still = false } = {}) {
  const stage = createStage(box, { controls: false, seeThrough: true, onDraw: draw });
  const fields = { solid: new BoxField(stage.look), ghost: new BoxField(stage.look, { ghost: true }), drum: new BoxField(stage.look, { shape: "drum" }), ground: new BoxField(stage.look), tree: new BoxField(stage.look, { shape: "ball" }) };
  for (const f of Object.values(fields)) f.onRebuild = (old, mesh) => { if (old) stage.scene.remove(old); stage.scene.add(mesh); };

  // ---------- The building: shops below, six floors of flats above ----------
  const building = (status, floorsBuilt) => ({ buildingId: 1, buildingName: "", buildingType: "Apartment Block", floorCount: FLOORS, floorsBuilt, status });
  const units = [];
  for (let f = 0; f < FLOORS; f++) {
    const count = f === 0 ? 5 : 4;
    for (let i = 1; i <= count; i++) units.push({ unitNumber: `${f}0${i}`, unitType: f === 0 ? "Shop" : "Flat", configuration: f === 0 ? null : i <= 2 ? "3BHK" : "2BHK", floorNumber: f, areaSqFt: f === 0 ? 330 : i <= 2 ? 1250 : 950 });
  }
  // When each unit is booked and when it is sold (some stay booked, a few stay available)
  const moments = new Map(units.map((u, i) => {
    const luck = chance(i), start = 0.72 + chance(i + 40) * 0.13;
    return [u.unitNumber, { booked: luck < 0.9 ? start : 2, sold: luck < 0.72 ? start + 0.07 + chance(i + 80) * 0.06 : 2 }];
  }));

  const solidPlan = buildingPlan(building("Completed", FLOORS), units);
  const drawnPlan = buildingPlan(building("Planned", 0), units);
  const site = sitePlan([solidPlan], 0);
  const { x, z } = site.places[0];

  const solid = buildingParts(solidPlan).filter((p) => p.when !== "open");
  const lines = buildingParts(drawnPlan).filter((p) => p.ghost);
  // Scaffolding for each floor, seen only while that floor goes up
  for (let f = 1; f < FLOORS; f++) {
    const under = { ...solidPlan, floors: solidPlan.floors.map((floor, i) => ({ ...floor, built: i < f, inProgress: i === f })) };
    solid.push(...buildingParts(under).filter((p) => p.colour === "frame"));
  }
  const boxes = [
    ...solid.map((part) => ({ part, field: part.round ? "drum" : "solid" })),
    ...lines.map((part) => ({ part, field: "ghost" })),
  ];
  const slots = { solid: 0, ghost: 0, drum: 0 };
  for (const b of boxes) b.slot = slots[b.field]++;

  // The string round the plot is drawn with the blueprint lines: four thin dashed boxes between the pegs
  const ground = siteParts(site), trees = siteTrees(site);
  const w = site.width / 2 - 3, d = site.depth / 2 - 3;
  const strings = [[-w, -d, 2 * w, 0.15], [-w, d, 2 * w, 0.15], [-w, -d, 0.15, 2 * d], [w, -d, 0.15, 2 * d]];
  const pegs = [[-w, -d], [w, -d], [-w, d], [w, d], [0, -d], [0, d], [-w, 0], [w, 0]];
  const stringSlot = slots.ghost;
  fields.solid.resize(slots.solid);
  fields.ghost.resize(slots.ghost + strings.length);
  fields.drum.resize(slots.drum);
  const groundSlots = ground.length, trunkSlot = groundSlots, pegSlot = trunkSlot + trees.length;
  fields.ground.resize(pegSlot + pegs.length);
  fields.tree.resize(trees.length);

  const height = solidPlan.floors.reduce((t, f) => t + f.height, 0);
  stage.setSize({ width: site.width + 18, depth: site.depth + 60, height });

  let shown = 0, target = 0, started = false, painted = -1;

  function setProgress(p) {
    target = Math.min(1, Math.max(0, Number(p) || 0));
    if (!started || still) { shown = target; started = true; painted = -1; stage.invalidate(); return; }
    // Follow the scroll with a little delay, so that a jumpy mouse wheel still gives a smooth picture
    stage.animate("follow", { ms: 700 }, () => { shown += (target - shown) * 0.16; if (Math.abs(target - shown) < 0.0004) shown = target; }, () => { shown = target; });
  }

  function draw() {
    // The camera: a slow turn, and a step closer while the building grows
    const p = shown;
    const angle = -0.55 + 1.25 * p, tilt = 1.16 - 0.14 * Math.sin(p * Math.PI);
    const tall = stage.camera.aspect < 0.8;
    // Close to the empty plot at first; it steps back while the drawing grows
    const seen = 0.18 + 0.82 * ease.inOut(during(p, 0.05, 0.3));
    const view = stage.viewOf([
      { x0: -site.width / 2 - 9, x1: site.width / 2 + 9, y0: -4, y1: 0, z0: -site.depth / 2 - 9, z1: site.depth / 2 + 35 },
      { x0: x, x1: x + solidPlan.length, y0: 0, y1: (1.5 + height + ROOF_HEIGHT - 2) * seen, z0: z, z1: z + solidPlan.depth },
    ], angle, tilt, tall ? 0.98 : 1.04);
    stage.jumpTo(view);
    if (p === painted) return;
    painted = p;

    // ---------- Floors ----------
    const levels = FLOORS + 1, first = 0.33, last = 0.7, each = (last - first) / levels;
    const grow = Array.from({ length: levels }, (_, i) => ease.inOut(during(p, first + i * each, first + (i + 1.15) * each)));
    const starts = [];
    let y = 1.5;
    for (let i = 0; i < levels; i++) { starts.push(y); y += solidPlan.floors[i]?.height || 0; }
    const plinth = ease.out(during(p, 0.28, 0.34));

    for (const { part, field, slot } of boxes) {
      const f = fields[field], level = part.level;
      let h = part.h, base = level < 0 ? 0 : starts[level];
      if (field === "ghost") {
        // Lines are drawn floor by floor, and disappear when the real floor has filled them
        const draws = during(p, 0.08 + 0.02 * level, 0.17 + 0.02 * level);
        const there = draws > 0 && (level < 0 || grow[level] < 1);
        f.place(slot, x + part.x + part.w / 2, base + part.y + h / 2, z + part.z + part.d / 2, there ? part.w : 0, there ? h : 0, there ? part.d : 0);
        f.paint(slot, "plan", { ink: 1, fill: part.body ? 0.13 * during(p, 0.2, 0.3) : 0.03, drawn: draws >= 1 ? 1 : draws * 0.999 });
        continue;
      }
      if (level < 0) h *= plinth;
      else if (part.colour === "frame") {
        // Up with its floor, gone when the floor above is half done
        const up = grow[level] > 0 && (grow[level + 1] ?? 1) < 0.5;
        h = up ? standing(part, part.y + part.h, Math.min(1, grow[level] * 3), 0) : 0;
      } else h = standing(part, solidPlan.floors[level]?.height ?? ROOF_HEIGHT, grow[level], 0);
      const there = h > 0.001;
      f.place(slot, x + part.x + part.w / 2, base + part.y + h / 2, z + part.z + part.d / 2, there ? part.w : 0, there ? h : 0, there ? part.d : 0, part.tilt);
      const when = part.colour === "Available" ? moments.get(part.unit) : null;
      const booked = when ? during(p, when.booked, when.booked + 0.02) : 0, sold = when ? during(p, when.sold, when.sold + 0.02) : 0;
      f.paint(slot, sold > 0 ? "Sold" : booked > 0 ? "Booked" : part.colour, { ink: part.ink ?? 1, panes: part.panes, from: sold > 0 ? "Booked" : booked > 0 ? "Available" : null, mix: sold || booked || 1 });
    }

    // ---------- The plot: pegs and string first, the wall and the trees when the building stands ----------
    const string = during(p, 0, 0.05), taken = during(p, 0.6, 0.66);
    strings.forEach(([sx, sz, sw, sd], i) => {
      const there = taken < 1;
      fields.ghost.place(stringSlot + i, sx + sw / 2, 2.6, sz + sd / 2, there ? sw : 0, there ? 0.15 : 0, there ? sd : 0);
      fields.ghost.paint(stringSlot + i, "plan", { ink: 1, drawn: Math.max(0.3, string) * (string < 1 ? 0.999 : 1) });
    });
    pegs.forEach(([px, pz], i) => {
      const h = 4.6 * (1 - taken);
      fields.ground.place(pegSlot + i, px, h / 2, pz, h ? 0.9 : 0, h, h ? 0.9 : 0);
      fields.ground.paint(pegSlot + i, "Sold", { ink: 0.8 });
    });
    const wall = ease.out(during(p, 0.6, 0.72));
    ground.forEach((g, i) => {
      const rises = /^(wall|gate)/.test(g.key) ? wall : g.key === "drive" ? (wall > 0.5 ? 1 : 0) : 1;
      const h = g.h * rises;
      fields.ground.place(i, g.x + g.w / 2, g.y + h / 2, g.z + g.d / 2, h ? g.w : 0, h, h ? g.d : 0);
      fields.ground.paint(i, g.colour, { ink: g.ink ?? 0.8 });
    });
    trees.forEach((t, i) => {
      const size = t.size * ease.out(during(p, 0.6 + chance(i) * 0.08, 0.7 + chance(i) * 0.08)), trunk = size * 0.9;
      fields.ground.place(trunkSlot + i, t.x, trunk / 2, t.z, size ? 0.5 : 0, trunk, size ? 0.5 : 0);
      fields.ground.paint(trunkSlot + i, "trunk", { ink: 0.6 });
      fields.tree.place(i, t.x, trunk + size * 0.75, t.z, size * 1.7, size * 1.9, size * 1.7);
      fields.tree.paint(i, "tree", { ink: 0.7 });
    });
    for (const f of Object.values(fields)) { f.moved(); f.painted(); }
    stage.shadowsChanged();
  }

  return {
    setProgress,
    dispose() { for (const f of Object.values(fields)) f.dispose(); stage.dispose(); },
  };
}
