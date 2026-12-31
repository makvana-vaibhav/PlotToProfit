// The stage every 3D scene stands on: the canvas, the camera, the daylight, the studio table and the loop
// that draws. The scenes (siteScene.js, storyScene.js) only put things on it.
//
// It draws on demand: a frame is drawn when something moves, and nothing runs while the picture stands still,
// while it is scrolled out of sight or while the tab is hidden. That keeps laptops and phones cool.

import {
  Color, DirectionalLight, HemisphereLight, Mesh, MOUSE, PCFShadowMap, PerspectiveCamera, PlaneGeometry,
  Scene, ShaderMaterial, ShadowMaterial, Spherical, SRGBColorSpace, TOUCH, Vector2, Vector3, WebGLRenderer,
} from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { createLook, softShadows } from "./boxes.js";
import { createRefiner } from "./refine.js";
import { PAPER, PRINT } from "./theme.js";

export const ease = {
  out: (t) => 1 - Math.pow(1 - t, 3),
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  settle: (t) => 1 - Math.pow(1 - t, 4),
};

const LENS = 24; // a long lens (degrees), so upright walls look upright, as in a photo of a scale model

// Daylight: the sun from the front left, and the sky all round
const SUN = new Vector3(-0.62, 1, 0.8).normalize();
const SUN_WIDE = 0.075;               // how wide the sun is: the wider, the softer its shadows
const LIGHT = { sun: 2.4, sky: 1.8, ground: 1.15 };
const SHADE = { sun: 0.24, sky: 0.42 }; // how dark the shadows on the table are

export function createStage(box, { controls: withControls = true, onDraw, onHint } = {}) {
  // Ask quietly first: without this, Three also writes an error to the console on a device without 3D
  if (!document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: false })) throw new Error("This device cannot draw 3D");
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false; // only when something on the plot has moved
  const canvas = renderer.domElement;
  canvas.className = "d3-canvas";
  canvas.setAttribute("aria-hidden", "true"); // the box around it carries the label
  box.prepend(canvas);

  const scene = new Scene();
  scene.background = new Color(PAPER.table);
  const camera = new PerspectiveCamera(LENS, 1, 8, 9000);
  const look = createLook();

  // ---------- Light ----------
  const sun = new DirectionalLight("#fff7ec", LIGHT.sun);
  const sky = new HemisphereLight("#e8efff", "#dfe5f1", 1);
  const blueSky = new Color("#dae4ff"), quickShade = new Color("#1a2b52"), softShade = new Color("#345394"); // light adds up in another way in the careful picture, so its shade has to be bluer to look the same
  const skyColour = sky.color.clone(), groundColour = sky.groundColor.clone(), sunColour = sun.color.clone();
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.3;
  scene.add(sun, sun.target, sky);
  let away = 400, tall = 60, line = 0.8; // how far the lamp stands from the plot, how high the model is, and how wide a line is

  // The three ways to light the model: the quick one for moving pictures, and one ray of the sun or of the
  // sky for the careful one (see refine.js; those are twice as bright, because each is half of the rays)
  const across = new Vector3(), upright = new Vector3(), aim = new Vector3();
  const shine = (way) => sun.position.copy(sun.target.position).addScaledVector(way, away);
  const light = {
    quick() {
      shine(SUN);
      sun.color.copy(sunColour); sun.intensity = LIGHT.sun; sun.shadow.radius = 4.5; look.uLine.value = line;
      sky.color.copy(skyColour).multiplyScalar(LIGHT.sky); sky.groundColor.copy(groundColour).multiplyScalar(LIGHT.ground);
      look.uDark.value = 1; shade.uniforms.uShade.value = SHADE.sun; shade.uniforms.uFoot.value = 1; shade.uniforms.uReach.value = tall * 1.5 + 30; shadeMaterial.color.copy(quickShade);
    },
    sun(spot) {
      across.crossVectors(SUN, upright.set(0, 1, 0)).normalize();
      upright.crossVectors(across, SUN);
      shine(aim.copy(SUN).addScaledVector(across, spot.x * SUN_WIDE).addScaledVector(upright, spot.y * SUN_WIDE).normalize());
      sun.color.copy(sunColour); sun.intensity = LIGHT.sun * 2; sun.shadow.radius = 2.4; look.uLine.value = line * 1.5; // the average makes thin lines thinner
      sky.color.setScalar(0); sky.groundColor.setScalar(0);
      look.uDark.value = 0.25; shade.uniforms.uShade.value = SHADE.sun * 2.2; shade.uniforms.uFoot.value = 0; shade.uniforms.uReach.value = tall * 1.5 + 30; shadeMaterial.color.copy(softShade);
    },
    sky(way) {
      shine(way);
      sun.color.copy(blueSky); sun.intensity = LIGHT.sky * 4.3; sun.shadow.radius = 7; look.uLine.value = line * 1.5;
      sky.color.setScalar(0); sky.groundColor.copy(groundColour).multiplyScalar(LIGHT.ground * 2.3);
      look.uDark.value = 0.25; shade.uniforms.uShade.value = SHADE.sky * 4.4 * way.y; shade.uniforms.uFoot.value = 0; shade.uniforms.uReach.value = tall * 0.8 + 20;
    },
  };

  // ---------- Behind the model: the table, or the blueprint sheet with its grid ----------
  // The sheet covers the picture from the top down to `uEdge`, and its grid moves with that edge.
  const backLook = {
    uEdge: look.uEdge, uPixel: { value: 1 }, uStrong: { value: 1 },
    uTable: { value: new Color(PAPER.table) }, uSheet: { value: new Color(PRINT.table) }, uGrid: { value: new Color(PRINT.grid) },
  };
  const screen = new PlaneGeometry(2, 2);
  const back = new Mesh(screen, new ShaderMaterial({
    uniforms: backLook, depthTest: false, depthWrite: false,
    vertexShader: "void main() { gl_Position = vec4(position.xy, 1.0, 1.0); }",
    fragmentShader: /* glsl */`
      uniform float uEdge, uPixel;
      uniform vec3 uTable, uSheet, uGrid;
      float lines(vec2 at, float every) { vec2 cell = mod(at, every * uPixel); return max(step(cell.x, uPixel), step(cell.y, uPixel)); }
      void main() {
        vec2 at = vec2(gl_FragCoord.x, gl_FragCoord.y - uEdge);
        float grid = max(lines(at, 24.0) * 0.32, lines(at, 120.0) * 0.8);
        // The sheet lies on the table, so it throws a thin shadow under its edge
        vec3 table = uTable * (1.0 - 0.1 * exp(at.y / (10.0 * uPixel)));
        gl_FragColor = vec4(at.y > 0.0 ? mix(uSheet, uGrid, grid) : table, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  back.renderOrder = -3;
  back.frustumCulled = false;

  // The shadow of the model on the table, and the soft dark round the foot of its base
  const plane = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const shade = { uniforms: { uEdge: look.uEdge, uShade: { value: SHADE.sun }, uFoot: { value: 1 }, uReach: { value: 100 }, uBase: { value: new Vector2(50, 50) } } };
  const shadeMaterial = new ShadowMaterial({ color: "#1a2b52", depthWrite: false });
  shadeMaterial.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shade.uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvAt = (modelMatrix * vec4(position, 1.0)).xyz;");
    shader.fragmentShader = softShadows(shader.fragmentShader)
      .replace("#include <common>", "#include <common>\nvarying vec3 vAt;\nuniform float uEdge, uShade, uFoot, uReach;\nuniform vec2 uBase;")
      .replace("gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );", /* glsl */`
        if (gl_FragCoord.y > uEdge) discard;
        float away = length(max(abs(vAt.xz) - uBase, 0.0));
        float foot = uFoot * (0.16 * exp(-away / 5.0) + 0.08 * exp(-away / 26.0));
        // Shadows get weaker with the distance, so none of them ends in a hard corner far away on the table
        float near = 1.0 - smoothstep(0.0, uReach, away);
        gl_FragColor = vec4(color, clamp(uShade * near * near * (1.0 - getShadowMask()) + foot, 0.0, 4.0));`);
  };
  const ground = new Mesh(plane, shadeMaterial);
  ground.position.y = -4.25;
  ground.renderOrder = -1;
  ground.receiveShadow = true;
  scene.add(back, ground);
  light.quick();

  // Fits the table, the light and its shadow to the size of the plot
  function setSize({ width, depth, height }) {
    const reach = Math.hypot(width, depth) / 2, all = Math.hypot(reach, height / 2) + 24;
    ground.scale.setScalar(reach * 14);
    shade.uniforms.uBase.value.set(width / 2, depth / 2);
    sun.target.position.set(0, height * 0.4, 0);
    sun.target.updateMatrixWorld();
    away = all * 2 + 60;
    tall = height;
    Object.assign(sun.shadow.camera, { left: -all, right: all, top: all, bottom: -all, near: 10, far: away * 2 });
    sun.shadow.camera.updateProjectionMatrix();
    light.quick();
    shadowsChanged();
  }

  // ---------- The loop ----------
  let frame = 0, drawing = false, dirty = false, onScreen = true, disposed = false, lost = false;
  let clock = 0, lastTime = 0; // the scene's own time (ms). It stands still while nothing is drawn.
  const running = new Set();
  const visible = () => onScreen && !document.hidden && !lost;

  // When the picture rests, it is worked out more carefully. Not on phones, to keep them cool.
  const careful = window.matchMedia("(pointer: fine)").matches && renderer.extensions.has("EXT_color_buffer_float")
    ? createRefiner(renderer, scene, camera, { light, nudge: (x, y) => { nudgeX = x; nudgeY = y; aimPicture(); } }) : null;
  let restTimer = 0, refining = 0;
  function rest() {
    clearTimeout(restTimer);
    if (!careful || look.uEdge.value <= 0) return; // a blueprint has no shadows
    restTimer = setTimeout(() => { careful.reset(); refining = requestAnimationFrame(refine); }, 140);
  }
  function refine(now) {
    refining = 0;
    if (disposed || !visible() || !careful.ready()) return;
    careful.step(now);
    refining = requestAnimationFrame(refine);
  }

  function invalidate() {
    dirty = true;
    clearTimeout(restTimer);
    if (refining) { cancelAnimationFrame(refining); refining = 0; renderer.shadowMap.needsUpdate = true; }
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
    if (dirty || running.size) frame = requestAnimationFrame(draw); else rest();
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
    controls.dampingFactor = 0.075;
    controls.rotateSpeed = 0.7;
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
    const tan = Math.tan((camera.fov * Math.PI) / 360) / margin;
    const tanV = tan * place.h, tanH = tan * camera.aspect * place.w;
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

  // ---------- Model or blueprint ----------
  // How much of the picture the blueprint covers, from the top down: 0 the model, 1 all blueprint
  let covered = 0;
  function setSheet(part) {
    covered = part;
    look.uEdge.value = part <= 0 ? 1e6 : part >= 1 ? -1 : Math.round((1 - part) * canvas.height);
    invalidate();
  }

  // ---------- Size, sight and clean-up ----------
  let width = 0, height = 0;
  let onResize = null;
  // The part of the picture the model is fitted in (0 to 1 of the width and height; the page's words have the rest),
  // how far it is moved up, and the part of a pixel refine.js moves it
  let place = { x: 0, y: 0, w: 1, h: 1 }, lifted = 0, nudgeX = 0, nudgeY = 0;
  function aimPicture() {
    const x = (0.5 - place.x - place.w / 2) * width + nudgeX, y = (0.5 - place.y - place.h / 2 + lifted) * height + nudgeY;
    if (x || y) camera.setViewOffset(width, height, x, y, width, height); else if (camera.view?.enabled) camera.clearViewOffset();
  }
  function setPlace(next) { place = { ...place, ...next }; aimPicture(); invalidate(); }
  function shift(part) { lifted = part > 0.001 ? part : 0; aimPicture(); invalidate(); }
  function setLens(degrees) { if (Math.abs(camera.fov - degrees) > 1e-4) { camera.fov = degrees; camera.updateProjectionMatrix(); } }
  function resize() {
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h || (w === width && h === height)) return;
    const before = camera.aspect;
    width = w; height = h;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    look.uLine.value = line = 0.38 * ratio + 0.1;
    backLook.uPixel.value = ratio;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    aimPicture();
    setSheet(covered);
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
    cancelAnimationFrame(refining);
    clearTimeout(restTimer);
    careful?.dispose();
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
    screen.dispose();
    back.material.dispose();
    shadeMaterial.dispose();
    sun.dispose();
    renderer.dispose();
    renderer.forceContextLoss(); // browsers allow only about 16 at a time, so give it back at once
    canvas.remove();
  }

  return {
    scene, camera, canvas, look, target, renderer,
    invalidate, animate, stop, shadowsChanged,
    setSize, setSheet, setLimits, setPlace, setLens, shift, viewOf, flyTo, jumpTo: look3d, now, flying: () => named.has("camera"),
    goal: () => (named.has("camera") ? heading : now()), // where the camera is, or is on its way to
    size: () => ({ width, height }),
    scale: () => height / (2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.distanceTo(target)), // pixels a foot, at the middle of the view
    set onResize(fn) { onResize = fn; },
    dispose,
  };
}
