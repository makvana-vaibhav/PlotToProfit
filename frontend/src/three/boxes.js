// Draws thousands of boxes in one go, each with thin ink edges, like a model cut from card.
//
// All boxes share one shape (a cube of 1 × 1 × 1). For every box the graphics card gets a matrix (where it
// is and how big), two colours (on paper and on the blueprint) and a few numbers. This is called instancing:
// 500 units with all their windows are still only one draw call.
//
// The edges are not separate lines. While a pixel of a face is coloured, the shader works out how many
// screen pixels it is from the edge of that face, and makes it ink-coloured when it is close. So every line
// has the same thin width at any distance, and costs nothing extra.

import {
  BoxGeometry, Color, CylinderGeometry, DoubleSide, DynamicDrawUsage, FrontSide, IcosahedronGeometry,
  InstancedBufferAttribute, InstancedMesh, MeshLambertMaterial,
} from "three";
import { PAPER, PRINT } from "./theme.js";

// Values every material shares: how far the change to blueprint has gone (0 paper, 1 print), the line
// width in screen pixels, and how much of each edge has been drawn (for the landing page story).
export function createLook() {
  return {
    uPrint: { value: 0 },
    uLine: { value: 0.8 },
    uInk: { value: new Color(PAPER.ink) },
    uChalk: { value: new Color(PRINT.ink) },
  };
}

const VERTEX_HEAD = /* glsl */`
attribute vec3 aPaper;
attribute vec3 aPrint;
attribute vec4 aStyle;   // x: line strength, y: panes, z: fill of a ghost, w: how much of the edges is drawn
varying vec3 vLocal;
varying vec3 vSize;
varying vec3 vFace;
varying vec3 vPaper;
varying vec3 vPrint;
varying vec4 vStyle;
`;

const VERTEX_BODY = /* glsl */`
#include <begin_vertex>
vSize = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
vLocal = position * vSize;
vFace = abs(normal);
vPaper = aPaper;
vPrint = aPrint;
vStyle = aStyle;
`;

const FRAGMENT_HEAD = /* glsl */`
uniform float uPrint;
uniform float uLine;
uniform vec3 uInk;
uniform vec3 uChalk;
varying vec3 vLocal;
varying vec3 vSize;
varying vec3 vFace;
varying vec3 vPaper;
varying vec3 vPrint;
varying vec4 vStyle;
`;

// How much ink a pixel gets, 0 to 1
const EDGES = /* glsl */`
float inkAt() {
  float width = uLine * (0.55 + 0.45 * vStyle.x);
#ifdef ROUND
  // Round things get their outline where the surface turns away from the eye
  float facing = abs(dot(normalize(vNormal), normalize(vViewPosition)));
  return (1.0 - smoothstep(width * 0.6, width * 0.6 + 1.0, facing / (fwidth(facing) + 1e-4))) * min(vStyle.x, 1.0);
#else
  // Feet per screen pixel along each side of the box, then the distance to the nearest edge in pixels.
  // vFace is 1 for the direction this face looks in; that one doesn't count.
  vec3 perPixel = sqrt(dFdx(vLocal) * dFdx(vLocal) + dFdy(vLocal) * dFdy(vLocal)) + 1e-5;
  vec3 far = vFace * 1e6;
  vec3 toEdge = (vSize * 0.5 - abs(vLocal)) / perPixel + far;
  float nearest = min(toEdge.x, min(toEdge.y, toEdge.z));
  vec3 across = vSize / perPixel + far;                  // the size of this face on the screen
  float smallest = min(across.x, min(across.y, across.z));
  float line = 1.0 - smoothstep(width, width + 1.0, nearest);

  // Window panes and awning stripes: more lines, spread evenly over the longer side
  if (vStyle.y > 1.5) {
    vec3 at = vLocal / vSize + 0.5;
    float along = vFace.x > 0.5 ? at.z : at.x;
    float pixels = vFace.x > 0.5 ? across.z : across.x;
    float cell = fract(along * vStyle.y);
    float pane = min(cell, 1.0 - cell) * pixels / vStyle.y;
    line = max(line, (1.0 - smoothstep(width * 0.6, width * 0.6 + 1.0, pane)) * 0.8 * smoothstep(4.0, 9.0, pixels / vStyle.y));
  }

  // Edges that draw themselves, from one end to the other
  if (vStyle.w < 1.0) {
    vec3 at = vLocal / vSize + 0.5;
    vec3 isNearest = step(toEdge, vec3(nearest + 1e-3)) ;
    float along = dot(at, (1.0 - vFace) * (1.0 - isNearest));
    line *= step(along, vStyle.w);
  }

#ifdef GHOST
  // Dashes for what isn't built yet. From far away the dashes get longer, so they never turn into noise.
  vec3 running = (1.0 - vFace) * (1.0 - step(toEdge, vec3(nearest + 1e-3)));
  float feet = dot(vLocal, running);
  float pixel = dot(perPixel, running);
  float dash = 2.4 * exp2(ceil(log2(max(1.0, 9.0 * pixel / 2.4))));
  line *= smoothstep(0.0, 0.08, abs(fract(feet / dash) - 0.5) - 0.17);
  return line * vStyle.x;
#else
  // A face only a few pixels wide would become one dark blob, so its lines fade
  return line * min(vStyle.x, 1.0) * smoothstep(1.5, 7.0, smallest);
#endif
#endif
}
`;

const FRAGMENT_END = /* glsl */`
float ink = inkAt();
// Lit by the sun on paper; on the blueprint only a hint of light and shade
float light = dot(outgoingLight, vec3(0.333)) / max(0.02, dot(vPaper, vec3(0.333)));
vec3 onPaper = mix(outgoingLight, uInk, ink * 0.86);
vec3 onPrint = mix(vPrint * (0.82 + 0.26 * min(light, 1.1)), uChalk, ink * 0.92);
outgoingLight = mix(onPaper, onPrint, uPrint);
#ifdef GHOST
  // On paper the plan of what comes next is drawn in blueprint blue
  vec3 plan = mix(vec3(0.026, 0.09, 0.27), uChalk, uPrint);
  vec3 wash = mix(vPaper, vPrint * 1.25, uPrint);
  float front = gl_FrontFacing ? 1.0 : 0.3;   // the lines at the far side are fainter, as in a pencil drawing
  float line = ink * mix(0.72, 0.8, uPrint) * front;
  outgoingLight = mix(wash, plan, clamp(line * 3.0, 0.0, 1.0));
  diffuseColor.a = max(line, vStyle.z * step(0.999, vStyle.w) * front);
#endif
#include <opaque_fragment>
`;

function inkMaterial(look, defines) {
  const ghost = "GHOST" in defines;
  const material = new MeshLambertMaterial({ transparent: ghost, depthWrite: !ghost, side: ghost ? DoubleSide : FrontSide });
  material.defines = { ...defines };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, look);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\n" + VERTEX_HEAD).replace("#include <begin_vertex>", VERTEX_BODY);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\n" + FRAGMENT_HEAD)
      .replace("void main() {", EDGES + "\nvoid main() {")
      .replace("#include <color_fragment>", "diffuseColor.rgb = vPaper;")
      .replace("#include <opaque_fragment>", FRAGMENT_END);
  };
  material.customProgramCacheKey = () => "ink " + Object.keys(defines).join();
  return material;
}

const colours = new Map(); // "Sold" -> its two colours, ready for the graphics card
function colourPair(name) {
  if (!colours.has(name)) colours.set(name, [new Color(PAPER[name] || PAPER.card), new Color(PRINT[name] || PRINT.card)]);
  return colours.get(name);
}

// A set of boxes (or cylinders, or balls) that are drawn together.
export class BoxField {
  constructor(look, { ghost = false, shape = "box" } = {}) {
    this.shape = () => (shape === "ball" ? new IcosahedronGeometry(0.5, 4) : shape === "drum" ? new CylinderGeometry(0.5, 0.5, 1, 28) : new BoxGeometry(1, 1, 1));
    this.geometry = null;
    this.material = inkMaterial(look, { ...(ghost ? { GHOST: "" } : {}), ...(shape === "ball" ? { ROUND: "" } : {}) });
    this.ghost = ghost;
    this.round = shape === "ball";
    this.mesh = null;
    this.capacity = 0;
    this.onRebuild = null; // called with (old mesh, new mesh), to swap them in the scene
  }

  // Makes room for this many boxes. Only builds a new mesh when the old one is too small.
  resize(count) {
    if (count > this.capacity || !this.mesh) {
      const old = this.mesh;
      this.capacity = Math.max(16, Math.ceil(count * 1.3));
      this.geometry?.dispose();
      this.geometry = this.shape();
      const mesh = new InstancedMesh(this.geometry, this.material, this.capacity);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      const extra = (name, size) => {
        const attribute = new InstancedBufferAttribute(new Float32Array(this.capacity * size), size);
        attribute.setUsage(DynamicDrawUsage);
        this.geometry.setAttribute(name, attribute);
        return attribute;
      };
      this.paper = extra("aPaper", 3);
      this.print = extra("aPrint", 3);
      this.style = extra("aStyle", 4);
      mesh.castShadow = !this.ghost;
      mesh.receiveShadow = !this.ghost && !this.round; // a ball in half shadow gets ugly rings
      mesh.frustumCulled = false;
      mesh.renderOrder = this.ghost ? 2 : 0;
      this.mesh = mesh;
      this.onRebuild?.(old, mesh);
      old?.dispose();
    }
    this.mesh.count = count;
  }

  // Puts box i somewhere. x, y, z is its middle; w, h, d its size; tilt leans it forward (awnings).
  place(i, x, y, z, w, h, d, tilt = 0) {
    const m = this.mesh.instanceMatrix.array, o = i * 16;
    const cos = Math.cos(tilt), sin = Math.sin(tilt);
    m[o] = w; m[o + 1] = 0; m[o + 2] = 0; m[o + 3] = 0;
    m[o + 4] = 0; m[o + 5] = h * cos; m[o + 6] = h * sin; m[o + 7] = 0;
    m[o + 8] = 0; m[o + 9] = -d * sin; m[o + 10] = d * cos; m[o + 11] = 0;
    m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1;
  }

  // The look of box i. `from` and `mix` blend two colours, `glow` makes it lighter.
  paint(i, colour, { ink = 1, panes = 0, fill = 0, drawn = 1, from = null, mix = 1, glow = 0 } = {}) {
    const [paper, print] = colourPair(colour);
    const a = from ? colourPair(from) : null;
    const put = (attribute, k, to) => {
      const start = a ? a[k] : to;
      for (const [n, c] of [[0, "r"], [1, "g"], [2, "b"]]) {
        const value = start[c] + (to[c] - start[c]) * mix;
        attribute.array[i * 3 + n] = value + (k ? 0.22 : 0) * glow * (1 - value);
      }
    };
    put(this.paper, 0, paper);
    put(this.print, 1, print);
    const s = this.style.array;
    s[i * 4] = ink; s[i * 4 + 1] = panes; s[i * 4 + 2] = fill; s[i * 4 + 3] = drawn;
  }

  moved() { this.mesh.instanceMatrix.needsUpdate = true; }
  painted() { this.paper.needsUpdate = true; this.print.needsUpdate = true; this.style.needsUpdate = true; }

  dispose() {
    this.mesh?.removeFromParent();
    this.mesh?.dispose();
    this.geometry?.dispose();
    this.material.dispose();
  }
}
