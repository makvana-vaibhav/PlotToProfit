// Draws thousands of boxes in one go: a scale model of white card and glass, or a blueprint of it.
//
// All boxes share one shape (a cube of 1 × 1 × 1). For every box the graphics card gets a matrix (where it
// is and how big), two colours (on paper and on the blueprint) and a few numbers. This is called instancing:
// 300 units with all their windows are still only a few draw calls.
//
// What each pixel looks like is decided in the shader below:
//  - the edges are not separate lines. The shader works out how many screen pixels a pixel is from the edge
//    of its face and darkens it when it is close, so a line is equally thin at any distance and costs nothing;
//  - a window is one box: its frame, its bars, the curtain and the sky in the glass are all worked out;
//  - the soft dark under a slab, and round the foot of a building, is worked out from the distance to it;
//  - `uEdge` is a line across the screen. Above it everything is blueprint, below it everything is the model.
//    Moving that one number rolls the blueprint sheet up or down over the picture.

import {
  BoxGeometry, Color, CylinderGeometry, DoubleSide, DynamicDrawUsage, FrontSide, IcosahedronGeometry,
  InstancedBufferAttribute, InstancedMesh, MeshLambertMaterial, Vector4,
} from "three";
import { PAPER, PRINT } from "./theme.js";

const MOST_FEET = 12; // buildings that get a soft dark round their foot

// Values every material shares.
export function createLook() {
  return {
    uEdge: { value: 1e6 },                       // where the blueprint begins, in screen pixels from the bottom
    uLine: { value: 0.8 },                       // the width of a line, in screen pixels
    uInk: { value: new Color(PAPER.ink) },
    uChalk: { value: new Color(PRINT.ink) },
    uSheet: { value: new Color(PRINT.table) },
    uPlan: { value: new Color("#1f4bd8") },      // lines of what isn't built yet
    uDark: { value: 1 },                         // how strong the worked-out soft dark is (less when refine.js measures it)
    uFeet: { value: Array.from({ length: MOST_FEET }, () => new Vector4()) }, // x0, z0, x1, z1 of each building
    uFeetHigh: { value: new Array(MOST_FEET).fill(0) },                       // 0 to 1: how much of it stands
  };
}

// What a box is made of. The number goes to the shader.
const STUFF = { card: 0, glass: 1, wall: 2, ground: 3, rail: 4, leaf: 5 };

const VERTEX_HEAD = /* glsl */`
attribute vec3 aPaper;
attribute vec3 aPrint;
attribute vec4 aStyle;   // x: line strength, y: panes (and a chance number after the dot), z: stuff, or the fill of a ghost, w: how much of the edges is drawn
varying vec3 vLocal;
varying vec3 vSize;
varying vec3 vSide;      // the direction this face looks in
varying vec3 vWorld;
varying vec3 vPaper;
varying vec3 vPrint;
varying vec4 vStyle;
`;

const VERTEX_BODY = /* glsl */`
#include <begin_vertex>
vSize = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
vLocal = position * vSize;
vSide = normal;
vWorld = (instanceMatrix * vec4(position, 1.0)).xyz;
vPaper = aPaper;
vPrint = aPrint;
vStyle = aStyle;
`;

const FRAGMENT_HEAD = /* glsl */`
#define MOST_FEET ${MOST_FEET}
uniform float uEdge, uLine, uDark;
uniform vec3 uInk, uChalk, uSheet, uPlan;
uniform vec4 uFeet[MOST_FEET];
uniform float uFeetHigh[MOST_FEET];
varying vec3 vLocal;
varying vec3 vSize;
varying vec3 vSide;
varying vec3 vWorld;
varying vec3 vPaper;
varying vec3 vPrint;
varying vec4 vStyle;
`;

const HELPERS = /* glsl */`
bool madeOf(float stuff) { return abs(vStyle.z - stuff) < 0.25; }

// How much line a pixel gets, 0 to 1
float lineAt() {
  float width = uLine * (0.4 + 0.6 * vStyle.x);
#ifdef ROUND
  // Round things get their outline where the surface turns away from the eye
  float facing = abs(dot(normalize(vNormal), normalize(vViewPosition)));
  return (1.0 - smoothstep(width * 0.6, width * 0.6 + 1.0, facing / (fwidth(facing) + 1e-4))) * min(vStyle.x, 1.0);
#else
  // Feet per screen pixel along each side of the box, then the distance to the nearest edge in pixels.
  // face is 1 for the direction this face looks in; that one doesn't count.
  vec3 face = abs(vSide);
  vec3 perPixel = sqrt(dFdx(vLocal) * dFdx(vLocal) + dFdy(vLocal) * dFdy(vLocal)) + 1e-5;
  vec3 far = face * 1e6;
  vec3 toEdge = (vSize * 0.5 - abs(vLocal)) / perPixel + far;
  float nearest = min(toEdge.x, min(toEdge.y, toEdge.z));
  vec3 across = vSize / perPixel + far;                  // the size of this face on the screen
  float smallest = min(across.x, min(across.y, across.z));
  float line = 1.0 - smoothstep(width, width + 1.0, nearest);

  // Window bars and awning stripes: more lines, spread evenly over the longer side
  float panes = floor(vStyle.y + 0.001);
  if (panes > 1.5) {
    vec3 at = vLocal / vSize + 0.5;
    float along = face.x > 0.5 ? at.z : at.x;
    float pixels = face.x > 0.5 ? across.z : across.x;
    float cell = fract(along * panes);
    float pane = min(cell, 1.0 - cell) * pixels / panes;
    line = max(line, (1.0 - smoothstep(width * 0.5, width * 0.5 + 1.0, pane)) * 0.7 * smoothstep(4.0, 9.0, pixels / panes));
  }

  // Edges that draw themselves, from one end to the other
  if (vStyle.w < 1.0) {
    vec3 at = vLocal / vSize + 0.5;
    vec3 isNearest = step(toEdge, vec3(nearest + 1e-3));
    float along = dot(at, (1.0 - face) * (1.0 - isNearest));
    line *= step(along, vStyle.w);
  }

#ifdef GHOST
  // Dashes for what isn't built yet. From far away the dashes get longer, so they never turn into noise.
  vec3 running = (1.0 - face) * (1.0 - step(toEdge, vec3(nearest + 1e-3)));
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

// The sky, as a window reflects it: pale at the horizon, bluer above, the ground below
vec3 skyAt(vec3 way) {
  vec3 sky = mix(vec3(0.78, 0.86, 0.97), vec3(0.24, 0.42, 0.74), smoothstep(-0.05, 0.8, way.y));
  return mix(vec3(0.34, 0.39, 0.47), sky, smoothstep(-0.3, 0.04, way.y));
}

// A pixel of the model, in daylight. lit: the light that falls on it (sun, shadow and sky)
vec3 inDaylight(vec3 lit) {
  vec3 colour = vPaper;
#ifdef ROUND
  return colour * lit * (0.86 + 0.2 * vLocal.y / vSize.y); // leaves: darker underneath
#else
  vec3 face = abs(vSide);
  vec3 gap = vSize * 0.5 - abs(vLocal) + face * 1e6;     // feet to the edges of this face
  float beside = face.x > 0.5 ? gap.z : gap.x;
  float under = vSize.y * 0.5 - vLocal.y, above = vSize.y * 0.5 + vLocal.y;
  bool upright = face.y < 0.5;

  if (madeOf(1.0) && upright) {
    // A window: white frame and bars, and the sky in the glass
    float wide = face.x > 0.5 ? vSize.z : vSize.x;
    float along = (face.x > 0.5 ? vLocal.z : vLocal.x) / wide + 0.5;
    float panes = max(1.0, floor(vStyle.y + 0.001)), chance = fract(vStyle.y);
    float soft = max(fwidth(along) * wide, 0.02);
    float cell = fract(along * panes);
    float bar = min(cell, 1.0 - cell) * wide / panes;
    float rim = min(gap.y, beside);
    float frame = max(1.0 - smoothstep(0.24, 0.24 + soft, rim), panes > 1.5 ? 1.0 - smoothstep(0.1, 0.1 + soft, bar) : 0.0);
    vec3 eye = normalize(cameraPosition - vWorld);
    float turned = pow(1.0 - max(dot(eye, vSide), 0.0), 3.0);
    vec3 inside = vPaper * (0.55 + 0.45 * lit);
    // Some windows have a curtain, drawn from both sides
    float curtain = smoothstep(0.42, 1.0, chance) * 0.36;
    float cloth = 1.0 - smoothstep(curtain - 0.01, curtain, min(along, 1.0 - along));
    inside = mix(inside, vec3(0.6, 0.64, 0.7) * lit * (0.86 + 0.14 * sin(along * wide * 9.0)), cloth * step(0.01, curtain));
    vec3 glass = mix(inside, skyAt(reflect(-eye, vSide)) * (0.5 + 0.5 * lit), 0.24 + 0.62 * turned);
    glass *= 1.0 - 0.5 * exp(-max(under - 0.24, 0.0) / 0.8);        // the shade of the wall it sits in
    return mix(glass, vec3(0.93, 0.95, 0.98) * lit, frame);
  }
  if (madeOf(4.0)) {
    // Frosted glass, with a handrail on top
    float rail = upright ? 1.0 - smoothstep(0.26, 0.3 + fwidth(under), under) : 1.0;
    vec3 eye = normalize(cameraPosition - vWorld);
    vec3 glass = mix(colour, vec3(0.86, 0.92, 1.0), 0.35 + 0.3 * vLocal.y / vSize.y) * (0.3 + 0.7 * lit);
    return mix(glass, vec3(0.97) * lit, rail);
  }

  float dark = 1.0;
  if (madeOf(2.0) && upright) {
    // A wall: soft dark under the slab above it, on the floor below it and in its corners
    dark -= uDark * (0.4 * exp(-under / 1.5) + 0.16 * exp(-above / 1.0) + 0.12 * exp(-beside / 1.0));
  } else if (madeOf(3.0)) {
    for (int i = 0; i < MOST_FEET; i++) {
      if (uFeetHigh[i] <= 0.0 || vWorld.y > 4.0) continue; // not on a roof
      vec4 r = uFeet[i];
      vec2 out2 = max(max(r.xy - vWorld.xz, vWorld.xz - r.zw), 0.0);
      float away = length(out2);
      dark *= 1.0 - uDark * uFeetHigh[i] * (0.26 * exp(-away / 13.0) + 0.24 * exp(-away / 2.6));
    }
  } else if (upright) {
    dark -= uDark * 0.1 * exp(-above / 1.2);
  }
  return colour * lit * dark;
#endif
}
`;

const FRAGMENT_START = /* glsl */`
void main() {
  float printed = smoothstep(uEdge - 0.75, uEdge + 0.75, gl_FragCoord.y);
#ifdef PRINT_ONLY
  if (printed < 0.5) discard;
#endif
#ifdef PAPER_ONLY
  if (printed > 0.5) discard;
#endif
`;

const FRAGMENT_END = /* glsl */`
float line = lineAt();
vec3 lit = outgoingLight; // the box itself is white here, so this is only the light
#ifdef GHOST
  vec3 pen = mix(uPlan, uChalk, printed);
  vec3 wash = mix(vPaper, vPrint * 1.25, printed);
  float front = gl_FrontFacing ? 1.0 : 0.3;   // the lines at the far side are fainter, as in a pencil drawing
  float stroke = line * mix(0.8, 0.75, printed) * front;
  outgoingLight = mix(wash, pen, clamp(stroke * 3.0, 0.0, 1.0));
  diffuseColor.a = max(stroke, vStyle.z * step(0.999, vStyle.w) * front);
#else
  // A chosen unit has a line strength above 1: its edges go bold
  float bold = clamp(vStyle.x - 1.0, 0.0, 1.0);
  vec3 onPaper = mix(inDaylight(lit), uInk, line * mix(0.13, 0.9, bold));
  float light = dot(lit, vec3(0.333));
  vec3 face = mix(uSheet, vPrint * (0.9 + 0.14 * min(light, 1.1)), smoothstep(0.5, 1.0, vStyle.w));
  vec3 onPrint = mix(face, uChalk, line * mix(0.8, 1.0, bold));
  outgoingLight = mix(onPaper, onPrint, printed);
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
    shader.fragmentShader = softShadows(shader.fragmentShader)
      .replace("#include <common>", "#include <common>\n" + FRAGMENT_HEAD)
      .replace("void main() {", HELPERS + FRAGMENT_START)
      .replace("#include <color_fragment>", "diffuseColor.rgb = vec3(1.0);")
      .replace("#include <opaque_fragment>", FRAGMENT_END);
  };
  material.customProgramCacheKey = () => "ink " + Object.keys(defines).join();
  return material;
}

// Three looks at 5 places of the shadow for each pixel; 12 places over a wider circle give a softer edge
export function softShadows(fragmentShader) {
  return fragmentShader.replace("#include <shadowmap_pars_fragment>", /* glsl */`
    #include <shadowmap_pars_fragment>
    #ifdef USE_SHADOWMAP
    float softShadow(sampler2DShadow map, vec2 size, float strength, float bias, float radius, vec4 at) {
      at.xyz /= at.w;
      at.z += bias;
      if (at.x < 0.0 || at.x > 1.0 || at.y < 0.0 || at.y > 1.0 || at.z > 1.0) return 1.0;
      float turn = interleavedGradientNoise(gl_FragCoord.xy) * PI2, sum = 0.0;
      for (int i = 0; i < 12; i++) sum += texture(map, vec3(at.xy + vogelDiskSample(i, 12, turn) * radius / size, at.z));
      return mix(1.0, sum / 12.0, strength);
    }
    #define getShadow softShadow
    #endif`);
}

const colours = new Map(); // "Sold" -> its two colours, ready for the graphics card
function colourPair(name) {
  if (!colours.has(name)) colours.set(name, [new Color(PAPER[name] || PAPER.card), new Color(PRINT[name] || PRINT.card)]);
  return colours.get(name);
}

const SHAPES = {
  box: () => new BoxGeometry(1, 1, 1),
  drum: () => new CylinderGeometry(0.5, 0.5, 1, 28),
  ball: () => new IcosahedronGeometry(0.5, 4),
};

// A set of boxes (or cylinders, or balls) that are drawn together.
// only: "print" or "paper" draws them on that side of the sheet's edge alone.
export class BoxField {
  constructor(look, { ghost = false, shape = "box", only = null } = {}) {
    this.shape = SHAPES[shape];
    this.geometry = null;
    this.material = inkMaterial(look, { ...(ghost ? { GHOST: "" } : {}), ...(shape === "ball" ? { ROUND: "" } : {}), ...(only ? { [only.toUpperCase() + "_ONLY"]: "" } : {}) });
    this.ghost = ghost;
    this.casts = !ghost && only !== "print"; // a drawing throws no shadow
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
      mesh.castShadow = this.casts;
      mesh.receiveShadow = !this.ghost;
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
  hide(i) { this.place(i, 0, 0, 0, 0, 0, 0); }

  // The look of box i. `from` and `mix` blend two colours, `glow` makes it lighter.
  // stuff: what it is made of (see STUFF); a ghost has a `fill` instead, how solid its faces are.
  paint(i, colour, { ink = 1, panes = 0, stuff = "card", fill = 0, drawn = 1, from = null, mix = 1, glow = 0 } = {}) {
    const [paper, print] = colourPair(colour);
    const a = from && mix < 1 ? colourPair(from) : null;
    const put = (attribute, k, to) => {
      const start = a ? a[k] : to, list = attribute.array, o = i * 3, t = a ? mix : 1, light = (k ? 0.22 : 0.5) * glow;
      const r = start.r + (to.r - start.r) * t, g = start.g + (to.g - start.g) * t, b = start.b + (to.b - start.b) * t;
      list[o] = r + light * (1 - r); list[o + 1] = g + light * (1 - g); list[o + 2] = b + light * (1 - b);
    };
    put(this.paper, 0, paper);
    put(this.print, 1, print);
    const s = this.style.array, o = i * 4;
    s[o] = ink; s[o + 1] = panes; s[o + 2] = this.ghost ? fill : STUFF[stuff] ?? 0; s[o + 3] = drawn;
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
