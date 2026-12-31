// The finishing touch on a picture that stands still.
//
// While the model moves, every frame is drawn once, with a quick estimate of the soft shadows. As soon as it
// rests, the same view is drawn a hundred times more, each time with the light coming from a slightly
// different place: half of them from somewhere on the sun, half from somewhere in the sky. The average of all
// those is what daylight does to a real scale model: shadows that get softer with distance, and corners that
// are a little darker. It fades in over the quick picture within a second, and stops when anything moves.
//
// Phones keep the quick picture, and so does a computer that turns out to be too slow for this.

import { CustomBlending, HalfFloatType, LinearFilter, Mesh, NoBlending, OneMinusSrcAlphaFactor, OrthographicCamera, PlaneGeometry, ShaderMaterial, SrcAlphaFactor, Vector3, WebGLRenderTarget } from "three";

const TIMES = 120;

// Points that are spread evenly, whatever the number of them (a Halton row)
function spread(i, base) {
  let part = 1, result = 0;
  for (let n = i + 1; n > 0; n = Math.floor(n / base)) { part /= base; result += part * (n % base); }
  return result;
}

const FULL = "varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";

// light: { sun(direction), sky(direction), quick() } sets the light for the next drawing.
// nudge(x, y): moves the picture by a part of a pixel, which smooths the edges.
export function createRefiner(renderer, scene, camera, { light, nudge }) {
  const target = (samples) => new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples, minFilter: LinearFilter, magFilter: LinearFilter });
  let quick = null, one = null, sum = null, times = 0, tooSlow = false, lastTime = 0, late = 0;

  const plane = new PlaneGeometry(2, 2), flat = new OrthographicCamera();
  const add = new Mesh(plane, new ShaderMaterial({
    uniforms: { uOne: { value: null }, uPart: { value: 1 } },
    vertexShader: FULL,
    fragmentShader: "varying vec2 vAt; uniform sampler2D uOne; uniform float uPart; void main() { gl_FragColor = vec4(texture2D(uOne, vAt).rgb, uPart); }",
    blending: CustomBlending, blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor, transparent: true, depthTest: false, depthWrite: false,
  }));
  const show = new Mesh(plane, new ShaderMaterial({
    uniforms: { uQuick: { value: null }, uSum: { value: null }, uPart: { value: 0 } },
    vertexShader: FULL,
    fragmentShader: "varying vec2 vAt; uniform sampler2D uQuick, uSum; uniform float uPart; void main() { gl_FragColor = vec4(mix(texture2D(uQuick, vAt).rgb, texture2D(uSum, vAt).rgb, uPart), 1.0);\n#include <colorspace_fragment>\n}",
    blending: NoBlending, depthTest: false, depthWrite: false,
  }));
  add.frustumCulled = show.frustumCulled = false;

  function begin() {
    const w = renderer.domElement.width, h = renderer.domElement.height;
    if (!quick) { quick = target(4); one = target(0); sum = target(0); }
    for (const t of [quick, one, sum]) if (t.width !== w || t.height !== h) t.setSize(w, h);
    renderer.setRenderTarget(quick);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
  }

  const way = new Vector3();
  function drawOne() {
    const i = times >> 1, a = spread(i, 2), b = spread(i, 3), turn = b * Math.PI * 2;
    if (times % 2 === 0) { // somewhere on the sun
      const out = Math.sqrt(a);
      light.sun(way.set(Math.cos(turn) * out, Math.sin(turn) * out, 0));
    } else { // somewhere in the sky
      const up = 0.04 + 0.96 * a, side = Math.sqrt(1 - up * up);
      light.sky(way.set(Math.cos(turn) * side, up, Math.sin(turn) * side));
    }
    nudge(spread(times, 2) - 0.5, spread(times, 3) - 0.5);
    renderer.shadowMap.needsUpdate = true;
    renderer.setRenderTarget(one);
    renderer.render(scene, camera);
    times++;
    add.material.uniforms.uOne.value = one.texture;
    add.material.uniforms.uPart.value = 1 / times;
    renderer.setRenderTarget(sum);
    renderer.autoClear = false;
    renderer.render(add, flat);
    renderer.autoClear = true;
    renderer.setRenderTarget(null);
  }

  return {
    ready: () => !tooSlow && times < TIMES,
    reset() { times = 0; lastTime = 0; late = 0; },
    // One step, once per frame. The light and the picture are back as they were afterwards.
    step(now) {
      if (times === 0) begin();
      else if (lastTime && now - lastTime > 40 && ++late > 5) tooSlow = true;
      lastTime = now;
      const each = late ? 1 : 3;
      for (let n = 0; n < each && times < TIMES; n++) drawOne();
      light.quick();
      nudge(0, 0);
      const t = Math.min(1, Math.max(0, (times - 8) / (TIMES - 16)));
      Object.assign(show.material.uniforms, { uQuick: { value: quick.texture }, uSum: { value: sum.texture }, uPart: { value: t * t * (3 - 2 * t) } });
      renderer.render(show, flat);
      if (times >= TIMES) renderer.shadowMap.needsUpdate = true; // the next moving picture starts with its own shadows
    },
    dispose() {
      for (const t of [quick, one, sum]) t?.dispose();
      plane.dispose(); add.material.dispose(); show.material.dispose();
    },
  };
}
