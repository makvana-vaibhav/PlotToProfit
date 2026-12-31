// The stage every 3D scene stands on: the canvas, the camera, the light, the drafting table and the loop
// that draws. The scenes (siteScene.js, storyScene.js) only put things on it.
//
// It draws on demand: a frame is drawn when something moves, and nothing runs while the picture stands still,
// while it is scrolled out of sight or while the tab is hidden. That keeps laptops and phones cool.

import {
  Color, DirectionalLight, HemisphereLight, Mesh, MOUSE, PCFShadowMap, PerspectiveCamera, PlaneGeometry,
  Scene, ShaderMaterial, ShadowMaterial, Spherical, SRGBColorSpace, TOUCH, Vector3, WebGLRenderer,
} from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { createLook } from "./boxes.js";
import { PAPER, PRINT } from "./theme.js";

export const ease = {
  out: (t) => 1 - Math.pow(1 - t, 3),
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  settle: (t) => 1 - Math.pow(1 - t, 4),
};

const LENS = 26; // a long lens (degrees), so upright walls look upright, as in a photo of a scale model

export function createStage(box, { controls: withControls = true, seeThrough = false, onDraw, onHint } = {}) {
  // Ask quietly first: without this, Three also writes an error to the console on a device without 3D
  if (!document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: false })) throw new Error("This device cannot draw 3D");
  const renderer = new WebGLRenderer({ antialias: true, alpha: seeThrough });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false; // only when something on the plot has moved
  const canvas = renderer.domElement;
  canvas.className = "d3-canvas";
  canvas.setAttribute("aria-hidden", "true"); // the box around it carries the label
  box.prepend(canvas);

  const scene = new Scene();
  scene.background = seeThrough ? null : new Color(PAPER.table); // see-through: the page's own colour shows behind it
  const camera = new PerspectiveCamera(LENS, 1, 8, 9000);
  const look = createLook();

  // ---------- Light: a warm sun from the front left, and a cool sky ----------
  const sun = new DirectionalLight("#fff8ec", 2.65);
  const sky = new HemisphereLight("#f4f6fb", "#d9d3c8", 1.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 3.2;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.35;
  scene.add(sun, sun.target, sky);

  // ---------- The drafting table: a wide sheet with a fine grid that fades out, and the model's shadow ----------
  const tableLook = {
    uPrint: look.uPrint,
    uTable: { value: new Color(PAPER.table) }, uTablePrint: { value: new Color(PRINT.table) },
    uGrid: { value: new Color(PAPER.grid) }, uGridPrint: { value: new Color(PRINT.grid) },
    uReach: { value: 400 },
    uSolid: { value: seeThrough ? 0 : 1 },
  };
  const plane = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const table = new Mesh(plane, new ShaderMaterial({
    uniforms: tableLook,
    depthWrite: false,
    transparent: seeThrough,
    vertexShader: "varying vec3 vWorld; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: /* glsl */`
      varying vec3 vWorld;
      uniform float uPrint, uReach, uSolid;
      uniform vec3 uTable, uTablePrint, uGrid, uGridPrint;
      float lines(vec2 at, float every, float width) {
        vec2 cell = at / every, pixel = fwidth(cell);
        vec2 near = abs(fract(cell - 0.5) - 0.5) / pixel;
        float line = 1.0 - smoothstep(width - 0.5, width + 0.5, min(near.x, near.y));
        return line * (1.0 - smoothstep(0.12, 0.35, max(pixel.x, pixel.y))); // gone before the lines run together
      }
      void main() {
        float fade = 1.0 - smoothstep(0.45, 1.0, length(vWorld.xz) / uReach);
        float grid = max(lines(vWorld.xz, 10.0, 0.5) * 0.45, lines(vWorld.xz, 50.0, 0.7)) * fade;
        gl_FragColor = vec4(mix(mix(uTable, uGrid, grid), mix(uTablePrint, uGridPrint, grid), uPrint), max(uSolid, grid));
        #include <colorspace_fragment>
      }`,
  }));
  table.position.y = -4.3;
  table.renderOrder = -2;
  const shade = new Mesh(plane, new ShadowMaterial({ color: "#4a3a26", opacity: 0.3, depthWrite: false }));
  shade.position.y = -4.25;
  shade.renderOrder = -1;
  shade.receiveShadow = true;
  scene.add(table, shade);

  // Fits the table, the light and its shadow to the size of the plot
  function setSize({ width, depth, height }) {
    const reach = Math.hypot(width, depth) / 2;
    tableLook.uReach.value = reach * 2.6;
    table.scale.setScalar(reach * 12);
    shade.scale.setScalar(reach * 12);
    const wide = reach + 24;
    sun.position.set(-0.55, 1, 0.86).normalize().multiplyScalar(reach * 2 + height + 200);
    Object.assign(sun.shadow.camera, { left: -wide, right: wide, top: wide * 0.9 + height * 0.7, bottom: -wide, near: 10, far: (reach * 2 + height + 200) * 2 });
    sun.shadow.camera.updateProjectionMatrix();
    shadowsChanged();
  }

  // ---------- The loop ----------
  let frame = 0, drawing = false, dirty = false, onScreen = true, disposed = false, lost = false;
  let clock = 0, lastTime = 0; // the scene's own time (ms). It stands still while nothing is drawn.
  const running = new Set();
  const visible = () => onScreen && !document.hidden && !lost;

  function invalidate() {
    dirty = true;
    if (!frame && !drawing && !disposed && visible()) { lastTime = 0; frame = requestAnimationFrame(draw); }
  }
  function draw(now) {
    frame = 0;
    if (disposed || !visible()) return;
    clock += lastTime ? Math.min(50, now - lastTime) : 16; // a slow frame makes the motion late, never jumpy
    lastTime = now;
    dirty = false;
    drawing = true;
    for (const step of [...running]) if (step(clock)) running.delete(step);
    controls?.update();
    onDraw?.(clock);
    renderer.render(scene, camera);
    drawing = false;
    if (dirty || running.size) frame = requestAnimationFrame(draw);
  }

  // Runs `change(t)` with t going from 0 to 1. Starting another one with the same name stops the first.
  const named = new Map();
  function animate(name, { ms, delay = 0, curve = ease.out }, change, done) {
    stop(name);
    if (ms <= 0) { change(1); done?.(); invalidate(); return; }
    let start = null;
    const step = (time) => {
      if (start === null) start = time + delay;
      if (time < start) return false;
      const t = Math.min(1, (time - start) / ms);
      change(curve(t));
      if (t < 1) return false;
      named.delete(name);
      done?.();
      return true;
    };
    named.set(name, step);
    running.add(step);
    invalidate();
  }
  function stop(name) {
    running.delete(named.get(name));
    named.delete(name);
  }
  function shadowsChanged() { renderer.shadowMap.needsUpdate = true; invalidate(); }

  // ---------- Camera ----------
  let controls = null;
  const target = new Vector3();
  if (withControls) {
    controls = new OrbitControls(camera, canvas);
    controls.target = target;
    controls.enableDamping = true;
    controls.dampingFactor = 0.12;
    controls.rotateSpeed = 0.75;
    controls.zoomSpeed = 0.8;
    controls.minPolarAngle = 0.05;
    controls.maxPolarAngle = 1.46; // never below the table
    controls.screenSpacePanning = false;
    controls.mouseButtons = { LEFT: MOUSE.ROTATE, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.PAN };
    controls.touches = { ONE: TOUCH.ROTATE, TWO: TOUCH.DOLLY_PAN };
    // One finger up or down still scrolls the page; one finger sideways turns the model; two fingers zoom
    canvas.style.touchAction = "pan-y";
    controls.addEventListener("change", invalidate);
    controls.addEventListener("start", () => { stop("camera"); keepLimits(); });
  }
  // How near and how far the camera may go, measured from the distance that shows everything
  let nearest = 0, farthest = Infinity;
  function setLimits(distance) { nearest = distance * 0.12; farthest = distance * 2.2; }
  function keepLimits() { if (controls) { controls.minDistance = nearest; controls.maxDistance = farthest; } }

  // The wheel scrolls the page as usual. It zooms only after a click on the model, or with Ctrl (or ⌘) held.
  let engaged = false;
  const onWheel = (e) => {
    if (engaged || e.ctrlKey || e.metaKey) return;
    e.stopPropagation();
    onHint?.();
  };
  const onLeave = (e) => { if (e.pointerType === "mouse") engaged = false; };

  // One finger: its first few pixels decide. Mostly sideways turns the model; up or down is left to the page,
  // and until that is clear the controls do not hear about it.
  const fingers = new Map();
  const onDown = (e) => {
    engaged = true;
    if (e.pointerType === "touch") fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, turning: false });
  };
  const onMove = (e) => {
    const finger = fingers.get(e.pointerId);
    if (!finger || finger.turning || fingers.size > 1) return;
    const across = Math.abs(e.clientX - finger.x), along = Math.abs(e.clientY - finger.y);
    if (across > 8 && across > along) finger.turning = true; else e.stopPropagation();
  };
  const onUp = (e) => fingers.delete(e.pointerId);
  box.addEventListener("wheel", onWheel, { capture: true, passive: true });
  box.addEventListener("pointerdown", onDown);
  box.addEventListener("pointermove", onMove);
  box.addEventListener("pointerup", onUp);
  box.addEventListener("pointercancel", onUp);
  box.addEventListener("pointerleave", onLeave);

  // Where the camera must be to see all these boxes ({ x0, x1, y0, y1, z0, z1 }) from a direction. angle: 0 looks from the road, tilt: 0 looks from above
  const toCamera = new Vector3(), right = new Vector3(), up = new Vector3(), corner = new Vector3();
  function viewOf(boxes, angle, tilt, margin = 1.08) {
    const points = boxes.flatMap((b) => [b.x0, b.x1].flatMap((x) => [b.y0, b.y1].flatMap((y) => [[x, y, b.z0], [x, y, b.z1]])));
    const between = (axis) => (Math.min(...points.map((p) => p[axis])) + Math.max(...points.map((p) => p[axis]))) / 2;
    const middle = new Vector3(between(0), between(1), between(2));
    toCamera.setFromSpherical(new Spherical(1, tilt, angle));
    right.set(Math.cos(angle), 0, -Math.sin(angle));
    up.crossVectors(toCamera, right);
    const tanV = Math.tan((camera.fov * Math.PI) / 360) / margin, tanH = tanV * camera.aspect;
    // A few rounds: fit all corners, then move the middle so that they are centred
    let distance = 0;
    for (let round = 0; round < 4; round++) {
      let l = Infinity, r = -Infinity, b = Infinity, t = -Infinity;
      distance = 0;
      const corners = [];
      for (const [x, y, z] of points) {
        corner.set(x, y, z).sub(middle);
        const c = [corner.dot(right), corner.dot(up), corner.dot(toCamera)];
        corners.push(c);
        distance = Math.max(distance, Math.abs(c[0]) / tanH + c[2], Math.abs(c[1]) / tanV + c[2]);
      }
      for (const [cx, cy, cz] of corners) {
        const d = distance - cz;
        l = Math.min(l, cx / d); r = Math.max(r, cx / d); b = Math.min(b, cy / d); t = Math.max(t, cy / d);
      }
      middle.addScaledVector(right, ((l + r) / 2) * distance).addScaledVector(up, ((b + t) / 2) * distance);
    }
    return { target: middle, distance, angle, tilt };
  }

  const now = () => {
    const s = new Spherical().setFromVector3(toCamera.copy(camera.position).sub(target));
    return { target: target.clone(), distance: s.radius, angle: s.theta, tilt: s.phi };
  };
  function look3d(view) {
    target.copy(view.target);
    camera.position.setFromSpherical(new Spherical(view.distance, view.tilt, view.angle)).add(target);
    camera.lookAt(target);
    invalidate();
  }
  // Moves the camera to a view in one smooth curve round the model (not in a straight line through it)
  let heading = null;
  function flyTo(view, ms) {
    const from = now();
    let turn = view.angle - from.angle;
    turn -= Math.round(turn / (2 * Math.PI)) * 2 * Math.PI; // the short way round
    const distance = Math.min(farthest, Math.max(nearest, view.distance));
    heading = { ...view, distance };
    if (controls) { controls.minDistance = 0; controls.maxDistance = Infinity; } // no limits on the way
    animate("camera", { ms, curve: ease.inOut }, (t) => look3d({
      target: from.target.clone().lerp(view.target, t),
      distance: from.distance * Math.pow(distance / from.distance, t),
      angle: from.angle + turn * t,
      tilt: from.tilt + (view.tilt - from.tilt) * t,
    }), keepLimits);
  }

  // ---------- Paper or blueprint ----------
  const paperTable = new Color(PAPER.table), printTable = new Color(PRINT.table);
  function setPrint(t) {
    look.uPrint.value = t;
    scene.background?.copy(paperTable).lerp(printTable, t);
    shade.material.opacity = 0.3 * (1 - t);
    invalidate();
  }

  // ---------- Size, sight and clean-up ----------
  let width = 0, height = 0, shifted = 0;
  let onResize = null;
  // Moves the whole picture up by a part of its height, without moving the camera
  function shift(part) {
    shifted = part;
    if (part > 0.001) camera.setViewOffset(width, height, 0, part * height, width, height); else camera.clearViewOffset();
    invalidate();
  }
  function resize() {
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h || (w === width && h === height)) return;
    const before = camera.aspect;
    width = w; height = h;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    look.uLine.value = 0.42 * ratio + 0.12;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (shifted) shift(shifted);
    onResize?.(before);
    invalidate();
  }
  const sizeWatcher = new ResizeObserver(resize);
  sizeWatcher.observe(box);
  const sightWatcher = new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; if (onScreen) invalidate(); }, { rootMargin: "80px" });
  sightWatcher.observe(box);
  const onTab = () => { if (!document.hidden) invalidate(); };
  document.addEventListener("visibilitychange", onTab);
  // The graphics card can take its memory back (a phone waking up). Three rebuilds everything; draw again.
  const onLost = (e) => { e.preventDefault(); lost = true; };
  const onRestored = () => { lost = false; shadowsChanged(); };
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);
  resize();

  function dispose() {
    disposed = true;
    cancelAnimationFrame(frame);
    running.clear();
    sizeWatcher.disconnect();
    sightWatcher.disconnect();
    document.removeEventListener("visibilitychange", onTab);
    box.removeEventListener("wheel", onWheel, { capture: true });
    box.removeEventListener("pointerdown", onDown);
    box.removeEventListener("pointermove", onMove);
    box.removeEventListener("pointerup", onUp);
    box.removeEventListener("pointercancel", onUp);
    box.removeEventListener("pointerleave", onLeave);
    canvas.removeEventListener("webglcontextlost", onLost);
    canvas.removeEventListener("webglcontextrestored", onRestored);
    controls?.dispose();
    plane.dispose();
    table.material.dispose();
    shade.material.dispose();
    sun.dispose();
    renderer.dispose();
    renderer.forceContextLoss(); // browsers allow only about 16 at a time, so give it back at once
    canvas.remove();
  }

  return {
    scene, camera, canvas, look, target, renderer,
    invalidate, animate, stop, shadowsChanged,
    setSize, setPrint, setLimits, shift, viewOf, flyTo, jumpTo: look3d, now, flying: () => named.has("camera"),
    goal: () => (named.has("camera") ? heading : now()), // where the camera is, or is on its way to
    size: () => ({ width, height }),
    scale: () => height / (2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.distanceTo(target)), // pixels a foot, at the middle of the view
    set onResize(fn) { onResize = fn; },
    dispose,
  };
}
