// Names and numbers on top of the 3D picture. They are ordinary HTML, so they stay sharp and the same size
// at any zoom. A label is shown only when it has room: it never covers another one, and a unit's number
// appears only when the unit is wide enough on the screen to carry it.

import { Vector3 } from "three";

const point = new Vector3();

export function createLabels(box) {
  const layer = document.createElement("div");
  layer.className = "d3-labels";
  layer.setAttribute("aria-hidden", "true"); // everything here is also in the lists and the details panel
  box.append(layer);
  const pool = [];

  // list: [{ text, x, y, z, kind, first, room }]. `kind`: one or more words, "unit Sold" gets the classes is-unit is-Sold.
  // `first`: the lower, the more important.
  // beside: -1 or 1 puts the text to the left or right of its point instead of over it.
  // above: stands on its point, like a pin (three.css draws the tip).
  // upright: read from below to above. fade: 0 to 1. low: hidden when it is lower in the picture than this.
  // room: { x, y, z } a vector along the wall; the label needs its length on the screen.
  function update(list, camera, width, height) {
    const taken = [];
    const project = (x, y, z) => {
      point.set(x, y, z).project(camera);
      return { x: ((point.x + 1) / 2) * width, y: ((1 - point.y) / 2) * height, behind: point.z > 1 };
    };
    const shown = [];
    for (const label of [...list].sort((a, b) => a.first - b.first)) {
      const p = project(label.x, label.y, label.z);
      if (p.behind || p.y > label.low - 12) continue;
      if (label.above) p.y -= 22;
      const w = label.text.length * (label.big ? 8.2 : 6.7) + 12, h = label.big ? 24 : 19;
      if (label.room) {
        const q = project(label.x + label.room.x, label.y + (label.room.y || 0), label.z + label.room.z);
        if (Math.hypot(q.x - p.x, q.y - p.y) < w * 0.92) continue;
      }
      if (label.beside) p.x += (label.beside * w) / 2; // text that starts or ends at the point
      const rect = [p.x - w / 2 - 3, p.y - h / 2 - 2, p.x + w / 2 + 3, p.y + h / 2 + 2];
      if (rect[0] < 0 || rect[2] > width || rect[1] < 0 || rect[3] > height) continue; // half a word is no use
      if (!label.always && taken.some((t) => rect[0] < t[2] && rect[2] > t[0] && rect[1] < t[3] && rect[3] > t[1])) continue;
      taken.push(rect);
      shown.push({ label, x: p.x, y: p.y, fade: label.fade ?? 1 });
      if (shown.length > 90) break;
    }
    while (pool.length < shown.length) { const span = document.createElement("span"); layer.append(span); pool.push({ span, text: null, kind: null }); }
    pool.forEach((item, i) => {
      const s = shown[i];
      if (!s) { if (item.text !== null) { item.span.hidden = true; item.text = null; } return; }
      if (item.text === null) item.span.hidden = false;
      if (item.text !== s.label.text) { item.span.textContent = s.label.text; item.text = s.label.text; }
      if (item.kind !== s.label.kind) { item.span.className = "d3-label " + s.label.kind.split(" ").map((k) => "is-" + k).join(" "); item.kind = s.label.kind; }
      item.span.style.transform = `translate(${Math.round(s.x)}px, ${Math.round(s.y)}px) translate(-50%, -50%)${s.label.upright ? " rotate(-90deg)" : ""}`;
      if (item.fade !== s.fade) { item.span.style.opacity = s.fade === 1 ? "" : s.fade; item.fade = s.fade; }
    });
  }

  return { update, dispose: () => layer.remove() };
}
