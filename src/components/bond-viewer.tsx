"use client";

import { useEffect, useImperativeHandle, useRef, useState } from "react";
import styles from "@/app/legami/legami.module.css";
import {
  ELEMENT_BY_SYMBOL,
  HYBRID_BY_ID,
  bondLengthAngstrom,
  bondPolarity,
  geometryEdges,
  hexToRgb01,
  mixHex,
  orientedDirs,
  type ElementInfo,
  type HybridId,
  type Vec3,
} from "@/lib/legami";

/* -------------------------------------------------------------------------- */
/*  Shader particellare                                                        */
/* -------------------------------------------------------------------------- */

const VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec3  aPos;
layout(location = 1) in vec3  aAxis;
layout(location = 2) in vec3  aColor;
layout(location = 3) in float aSize;
layout(location = 4) in vec3  aSeed;
layout(location = 5) in float aKind;   // 0 nuvola, 1 nucleo, 2 pi greco, 3 legame
layout(location = 6) in float aDelay;
layout(location = 7) in float aSpin;
layout(location = 8) in float aPivot;  // 0 = A, 1 = B, 2 = centro

uniform mat4  uView;
uniform mat4  uProj;
uniform vec3  uPivots[3];
uniform float uTime;
uniform float uProgress;
uniform float uDensity;
uniform float uPixelScale;

out vec3  vColor;
out float vGlow;

void main() {
  vec3 pivot = aPivot < 0.5 ? uPivots[0] : (aPivot < 1.5 ? uPivots[1] : uPivots[2]);
  vec3 axis = normalize(aAxis + vec3(1e-5));
  vec3 rel = aPos;

  float angle = uTime * aSpin * (0.55 + aSeed.x * 0.9) + aSeed.y * 6.28318;
  vec3 spun = rel * cos(angle)
            + cross(axis, rel) * sin(angle)
            + axis * dot(axis, rel) * (1.0 - cos(angle));

  spun += vec3(
    sin(uTime * 0.78 + aSeed.z * 17.0),
    cos(uTime * 0.94 + aSeed.x * 23.0),
    sin(uTime * 0.66 + aSeed.y * 19.0)
  ) * (0.011 + 0.014 * aSeed.z);

  spun += axis * sin(uTime * 1.25 + aSeed.z * 9.0) * 0.018;

  vec3 world = pivot + spun;
  vec4 viewPos = uView * vec4(world, 1.0);
  gl_Position = uProj * viewPos;

  float depth = max(0.2, -viewPos.z);
  float reveal = smoothstep(aDelay, aDelay + 0.32, uProgress);
  if (aKind > 0.5 && aKind < 1.5) reveal = 1.0;

  float size = aSize * uPixelScale / depth;
  size *= (0.82 + 0.36 * aSeed.x) * reveal;
  gl_PointSize = clamp(size, 0.0, 86.0);

  vColor = aColor + vec3(0.10) * aSeed.z;
  vGlow = mix(0.32, 1.0, aSeed.x) * reveal * uDensity;
  vGlow *= clamp(9.0 / depth, 0.34, 1.0);
  if (aKind > 0.5 && aKind < 1.5) vGlow *= 1.35;
}`;

const FRAG = `#version 300 es
precision highp float;

in vec3  vColor;
in float vGlow;
out vec4 fragColor;

void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(p, p);
  if (r2 > 1.0) discard;

  float core = exp(-r2 * 4.4);
  float halo = exp(-r2 * 1.65);
  float a = (core * 0.52 + halo * 0.20) * vGlow;
  vec3 c = vColor * (0.72 + core * 0.62) + vec3(core * 0.075);
  fragColor = vec4(c * a, a);
}`;

/* -------------------------------------------------------------------------- */
/*  Tipi                                                                       */
/* -------------------------------------------------------------------------- */

export type AtomSpec = { symbol: string; hybrid: HybridId };

export type BondViewerHandle = {
  resetView: () => void;
  replay: () => void;
  capture: () => string | null;
};

export type BondViewerProps = {
  a: AtomSpec;
  b: AtomSpec;
  order: number;
  playing: boolean;
  speed: number;
  autoRotate: boolean;
  density: number;
  showGeometry: boolean;
  showLabels: boolean;
  onProgress?: (value: number) => void;
  ref?: React.Ref<BondViewerHandle>;
};

type Scene = {
  key: string;
  bondLength: number;
  dirsA: Vec3[];
  dirsB: Vec3[];
  reachA: number;
  reachB: number;
  edgesA: Array<[number, number]>;
  edgesB: Array<[number, number]>;
  colorA: string;
  colorB: string;
  midColor: string;
  polarity: ReturnType<typeof bondPolarity>;
  elA: ElementInfo;
  elB: ElementInfo;
};

type GLState = {
  gl: WebGL2RenderingContext;
  program: WebGLProgram;
  vao: WebGLVertexArrayObject;
  buffer: WebGLBuffer;
  uniforms: Record<string, WebGLUniformLocation | null>;
  count: number;
};

type ParticleData = { data: Float32Array; count: number };

const STRIDE = 17;
const TAU = Math.PI * 2;

/* -------------------------------------------------------------------------- */
/*  Utilità                                                                    */
/* -------------------------------------------------------------------------- */

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashKey(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function gauss(rng: () => number): number {
  const u = Math.max(1e-6, rng());
  const v = rng();
  const g = Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v);
  return Math.max(-2.4, Math.min(2.4, g));
}

function basis(dir: Vec3): [Vec3, Vec3] {
  const helper: Vec3 = Math.abs(dir[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0];
  const u: Vec3 = [
    dir[1] * helper[2] - dir[2] * helper[1],
    dir[2] * helper[0] - dir[0] * helper[2],
    dir[0] * helper[1] - dir[1] * helper[0],
  ];
  const ul = Math.hypot(u[0], u[1], u[2]) || 1;
  const nu: Vec3 = [u[0] / ul, u[1] / ul, u[2] / ul];
  const v: Vec3 = [
    dir[1] * nu[2] - dir[2] * nu[1],
    dir[2] * nu[0] - dir[0] * nu[2],
    dir[0] * nu[1] - dir[1] * nu[0],
  ];
  return [nu, v];
}

function shade(rgb: [number, number, number], toward: number): [number, number, number] {
  return [
    rgb[0] * (1 - toward) + toward,
    rgb[1] * (1 - toward) + toward,
    rgb[2] * (1 - toward) + toward,
  ];
}

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("Shader non creato");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(log ?? "Compilazione shader fallita");
  }
  return shader;
}

/* matrici column-major ------------------------------------------------ */

function perspective(fov: number, aspect: number, near: number, far: number): Float32Array {
  const f = 1 / Math.tan(fov / 2);
  const nf = 1 / (near - far);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0,
  ]);
}

function normalize3(v: Vec3): Vec3 {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

function cross3(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function lookAt(eye: Vec3, target: Vec3, up: Vec3): Float32Array {
  const z = normalize3([eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]]);
  const x = normalize3(cross3(up, z));
  const y = cross3(z, x);
  return new Float32Array([
    x[0], y[0], z[0], 0,
    x[1], y[1], z[1], 0,
    x[2], y[2], z[2], 0,
    -(x[0] * eye[0] + x[1] * eye[1] + x[2] * eye[2]),
    -(y[0] * eye[0] + y[1] * eye[1] + y[2] * eye[2]),
    -(z[0] * eye[0] + z[1] * eye[1] + z[2] * eye[2]),
    1,
  ]);
}

type Projected = { x: number; y: number; depth: number };

function projectPoint(p: Vec3, view: Float32Array, proj: Float32Array, w: number, h: number): Projected | null {
  const vx = view[0] * p[0] + view[4] * p[1] + view[8] * p[2] + view[12];
  const vy = view[1] * p[0] + view[5] * p[1] + view[9] * p[2] + view[13];
  const vz = view[2] * p[0] + view[6] * p[1] + view[10] * p[2] + view[14];
  const vw = view[3] * p[0] + view[7] * p[1] + view[11] * p[2] + view[15];
  const cx = proj[0] * vx + proj[4] * vy + proj[8] * vz + proj[12] * vw;
  const cy = proj[1] * vx + proj[5] * vy + proj[9] * vz + proj[13] * vw;
  const cw = proj[3] * vx + proj[7] * vy + proj[11] * vz + proj[15] * vw;
  if (cw <= 0.001) return null;
  return {
    x: (cx / cw * 0.5 + 0.5) * w,
    y: (1 - (cy / cw * 0.5 + 0.5)) * h,
    depth: -vz,
  };
}

/* -------------------------------------------------------------------------- */
/*  Costruzione delle particelle                                               */
/* -------------------------------------------------------------------------- */

function piNormal(scene: Scene): Vec3 {
  const perp = [...scene.dirsA, ...scene.dirsB].filter((d) => Math.abs(d[0]) < 0.82);
  for (let i = 0; i < perp.length; i++) {
    for (let j = i + 1; j < perp.length; j++) {
      const c = cross3(perp[i], perp[j]);
      const l = Math.hypot(c[0], c[1], c[2]);
      if (l > 0.5 && Math.abs(c[0] / l) < 0.3) {
        const n: Vec3 = [c[0] / l, c[1] / l, c[2] / l];
        return n[1] < 0 ? [-n[0], -n[1], -n[2]] : n;
      }
    }
  }
  return [0, 1, 0];
}

function buildScene(a: AtomSpec, b: AtomSpec, order: number): Scene {
  const elA = ELEMENT_BY_SYMBOL[a.symbol];
  const elB = ELEMENT_BY_SYMBOL[b.symbol];
  const bondLength = bondLengthAngstrom(elA, elB, order);
  const orA = orientedDirs(a.hybrid, [1, 0, 0]);
  const orB = orientedDirs(b.hybrid, [-1, 0, 0]);
  const half = bondLength / 2;
  const reachA = half * 0.64 + elA.radius * 0.3 + 0.14;
  const reachB = half * 0.64 + elB.radius * 0.3 + 0.14;
  return {
    key: `${a.symbol}|${a.hybrid}|${b.symbol}|${b.hybrid}|${order}`,
    bondLength,
    dirsA: orA.dirs,
    dirsB: orB.dirs,
    reachA,
    reachB,
    edgesA: geometryEdges(orA.dirs),
    edgesB: geometryEdges(orB.dirs),
    colorA: elA.color,
    colorB: elB.color,
    midColor: mixHex(elA.color, elB.color, 0.5),
    polarity: bondPolarity(elA, elB),
    elA,
    elB,
  };
}

function buildParticles(scene: Scene, a: AtomSpec, b: AtomSpec, order: number): ParticleData {
  const rng = mulberry32(hashKey(scene.key));
  const total = 2 * (6000 + 3800) + 2600;
  const data = new Float32Array(total * STRIDE);
  let n = 0;

  const rgbA = hexToRgb01(scene.colorA);
  const rgbB = hexToRgb01(scene.colorB);
  const rgbMid = hexToRgb01(scene.midColor);

  function push(
    pos: Vec3,
    axis: Vec3,
    color: [number, number, number],
    size: number,
    seed: Vec3,
    kind: number,
    delay: number,
    spin: number,
    pivot: number
  ) {
    if (n >= total) return;
    const o = n * STRIDE;
    data[o] = pos[0];
    data[o + 1] = pos[1];
    data[o + 2] = pos[2];
    data[o + 3] = axis[0];
    data[o + 4] = axis[1];
    data[o + 5] = axis[2];
    data[o + 6] = Math.max(0, Math.min(1, color[0]));
    data[o + 7] = Math.max(0, Math.min(1, color[1]));
    data[o + 8] = Math.max(0, Math.min(1, color[2]));
    data[o + 9] = size;
    data[o + 10] = seed[0];
    data[o + 11] = seed[1];
    data[o + 12] = seed[2];
    data[o + 13] = kind;
    data[o + 14] = delay;
    data[o + 15] = spin;
    data[o + 16] = pivot;
    n++;
  }

  function lobeCloud(
    dirs: Vec3[],
    reach: number,
    color: [number, number, number],
    pivot: number,
    facing: Vec3
  ) {
    if (!dirs.length) {
      const R = reach * 0.78;
      for (let i = 0; i < 6800; i++) {
        const cosT = rng() * 2 - 1;
        const phi = rng() * TAU;
        const sinT = Math.sqrt(Math.max(0, 1 - cosT * cosT));
        const r = R * Math.pow(rng(), 0.42);
        const pos: Vec3 = [sinT * Math.cos(phi) * r, cosT * r, sinT * Math.sin(phi) * r];
        const toward = 0.12 + 0.22 * (1 - r / R) + rng() * 0.18;
        push(
          pos,
          [0, 1, 0],
          shade(color, toward),
          0.011 + Math.pow(rng(), 2.1) * 0.032,
          [rng(), rng(), rng()],
          0,
          rng() * 0.18,
          0.5 + rng() * 0.9,
          pivot
        );
      }
      return;
    }

    const perLobe = Math.max(280, Math.round(6400 / dirs.length));
    for (const dir of dirs) {
      const d = normalize3(dir);
      const [u, v] = basis(d);
      const isFacing = d[0] * facing[0] + d[1] * facing[1] + d[2] * facing[2] > 0.92;
      for (let i = 0; i < perLobe; i++) {
        const t = reach * (0.12 + 0.88 * Math.pow(rng(), 0.58));
        const taper = Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, t / reach))), 0.78);
        const width = reach * 0.285 * taper;
        const lateral = gauss(rng) * width;
        const angle = rng() * TAU + t * 0.85;
        const ca = Math.cos(angle);
        const sa = Math.sin(angle);
        const pos: Vec3 = [
          d[0] * t + u[0] * lateral * ca + v[0] * lateral * sa,
          d[1] * t + u[1] * lateral * ca + v[1] * lateral * sa,
          d[2] * t + u[2] * lateral * ca + v[2] * lateral * sa,
        ];
        const toward = 0.09 + rng() * 0.22 + (isFacing ? 0.14 : 0) + 0.12 * (1 - t / reach);
        push(
          pos,
          d,
          shade(isFacing ? rgbMid : color, toward),
          0.0105 + Math.pow(rng(), 2.2) * (isFacing ? 0.038 : 0.031),
          [rng(), rng(), rng()],
          0,
          rng() * 0.2,
          0.32 + rng() * 0.95,
          pivot
        );
      }
    }
  }

  // nuvole ibride dei due atomi
  lobeCloud(scene.dirsA, scene.reachA, rgbA, 0, [1, 0, 0]);
  lobeCloud(scene.dirsB, scene.reachB, rgbB, 1, [-1, 0, 0]);

  // nuclei luminosi
  for (const [pivot, color] of [
    [0, rgbA],
    [1, rgbB],
  ] as const) {
    for (let i = 0; i < 14; i++) {
      const halo = i < 3;
      push(
        [0, 0, 0],
        [0, 1, 0],
        shade(color, halo ? 0.68 : 0.28),
        halo ? 0.16 + rng() * 0.13 : 0.045 + rng() * 0.09,
        [halo ? 0.28 : 0.12 + rng() * 0.4, rng(), rng()],
        1,
        0,
        0,
        pivot
      );
    }
  }

  // nube di legame σ, leggermente spostata verso l'atomo più elettronegativo
  const enA = scene.elA.en ?? 2.2;
  const enB = scene.elB.en ?? 2.2;
  const shift = Math.max(-0.25, Math.min(0.25, (enB - enA) * 0.08)) * scene.bondLength;
  const sigmaCount = 1750;
  for (let i = 0; i < sigmaCount; i++) {
    const x = gauss(rng) * scene.bondLength * 0.22 + shift;
    const y = gauss(rng) * 0.1;
    const z = gauss(rng) * 0.1;
    const side = Math.max(0, Math.min(1, 0.5 + x / Math.max(0.35, scene.bondLength)));
    const base = mixHex(scene.colorA, scene.colorB, side);
    const col = hexToRgb01(base);
    push(
      [x, y, z],
      [1, 0, 0],
      shade(col, 0.24 + rng() * 0.28),
      0.013 + Math.pow(rng(), 1.8) * 0.038,
      [0.35 + rng() * 0.55, rng(), rng()],
      3,
      0.52 + rng() * 0.2,
      0.45 + rng() * 0.55,
      2
    );
  }

  // nubi π per i legami doppi e tripli
  if (order > 1) {
    // il piano π è perpendicolare al piano dei lobi ibridi: lo si ricava
    // dalle direzioni non allineate con l'asse di legame
    const baseNormal = piNormal(scene);
    const secondNormal = normalize3(cross3([1, 0, 0], baseNormal));
    const planes: Array<{ normal: Vec3; other: Vec3 }> = [
      { normal: baseNormal, other: secondNormal },
      { normal: secondNormal, other: baseNormal },
    ];
    for (let pi = 0; pi < Math.min(2, order - 1); pi++) {
      const plane = planes[pi];
      for (const sign of [-1, 1] as const) {
        for (let i = 0; i < 640; i++) {
          const along = gauss(rng) * scene.bondLength * 0.31;
          const w1 = gauss(rng) * 0.105;
          const w2 = gauss(rng) * 0.09;
          const off = (0.34 + scene.bondLength * 0.06) * sign;
          const pos: Vec3 = [
            along,
            plane.normal[1] * off + plane.normal[1] * w2 + plane.other[1] * w1,
            plane.normal[2] * off + plane.normal[2] * w2 + plane.other[2] * w1,
          ];
          const tint = mixHex(scene.midColor, pi === 0 ? "#a78bfa" : "#5eead4", 0.22);
          push(
            pos,
            plane.normal,
            shade(hexToRgb01(tint), 0.1 + rng() * 0.26),
            0.0095 + Math.pow(rng(), 2.2) * 0.026,
            [rng(), rng(), rng()],
            2,
            0.58 + rng() * 0.2,
            0.12 + rng() * 0.3,
            2
          );
        }
      }
    }
  }

  return { data: data.slice(0, n * STRIDE), count: n };
}

/* -------------------------------------------------------------------------- */
/*  Componente                                                                 */
/* -------------------------------------------------------------------------- */

export default function BondViewer(props: BondViewerProps) {
  const { ref, onProgress, ...rest } = props;
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<HTMLCanvasElement | null>(null);
  const glRef = useRef<GLState | null>(null);
  const renderNowRef = useRef<() => void>(() => {});
  const propsRef = useRef(rest as BondViewerProps);
  const progressCbRef = useRef(onProgress);
  const [webglError, setWebglError] = useState(false);

  const sceneRef = useRef<Scene | null>(null);
  const particlesRef = useRef<ParticleData | null>(null);
  const yawRef = useRef(0.52);
  const pitchRef = useRef(0.2);
  const zoomRef = useRef(1);
  const timeRef = useRef(0);
  const progressRef = useRef(0);
  const lastPercentRef = useRef(-1);
  const dragRef = useRef({ x: 0, y: 0, active: false });

  useEffect(() => {
    propsRef.current = rest as BondViewerProps;
  });
  useEffect(() => {
    progressCbRef.current = onProgress;
  }, [onProgress]);

  useImperativeHandle(ref, () => ({
    resetView() {
      yawRef.current = 0.52;
      pitchRef.current = 0.2;
      zoomRef.current = 1;
    },
    replay() {
      progressRef.current = 0;
      timeRef.current = 0;
      lastPercentRef.current = -1;
    },
    capture() {
      const glCanvas = glCanvasRef.current;
      const overlay = overlayRef.current;
      if (!glCanvas) return null;
      const out = document.createElement("canvas");
      out.width = glCanvas.width;
      out.height = glCanvas.height;
      const ctx = out.getContext("2d");
      if (!ctx) return null;
      ctx.fillStyle = "#05070f";
      ctx.fillRect(0, 0, out.width, out.height);
      ctx.drawImage(glCanvas, 0, 0);
      if (overlay) ctx.drawImage(overlay, 0, 0);
      return out.toDataURL("image/png");
    },
  }));

  /* ---------------------------------------------------------------- WebGL init */
  useEffect(() => {
    const canvas = glCanvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;

    const gl = canvas.getContext("webgl2", {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      preserveDrawingBuffer: true,
    });
    if (!gl) {
      setWebglError(true);
      return;
    }

    try {
      const vs = compile(gl, gl.VERTEX_SHADER, VERT);
      const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
      const program = gl.createProgram();
      if (!program) throw new Error("Programma non creato");
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(program) ?? "Link fallito");
      }
      gl.deleteShader(vs);
      gl.deleteShader(fs);

      const vao = gl.createVertexArray();
      const buffer = gl.createBuffer();
      if (!vao || !buffer) throw new Error("Buffer WebGL non creati");

      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      const strideBytes = STRIDE * 4;
      const attribute = (index: number, size: number, offset: number) => {
        gl.enableVertexAttribArray(index);
        gl.vertexAttribPointer(index, size, gl.FLOAT, false, strideBytes, offset * 4);
      };
      attribute(0, 3, 0);
      attribute(1, 3, 3);
      attribute(2, 3, 6);
      attribute(3, 1, 9);
      attribute(4, 3, 10);
      attribute(5, 1, 13);
      attribute(6, 1, 14);
      attribute(7, 1, 15);
      attribute(8, 1, 16);
      gl.bindVertexArray(null);

      const names = [
        "uView", "uProj", "uPivots", "uTime", "uProgress", "uDensity", "uPixelScale",
      ];
      const uniforms: Record<string, WebGLUniformLocation | null> = {};
      for (const name of names) uniforms[name] = gl.getUniformLocation(program, name);

      glRef.current = { gl, program, vao, buffer, uniforms, count: 0 };
      gl.useProgram(program);
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.clearColor(0, 0, 0, 0);
    } catch (err) {
      console.error("WebGL legami:", err);
      setWebglError(true);
    }

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.8);
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      const overlay = overlayRef.current;
      if (overlay && (overlay.width !== w || overlay.height !== h)) {
        overlay.width = w;
        overlay.height = h;
      }
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomRef.current = Math.max(0.5, Math.min(2.7, zoomRef.current * (1 - e.deltaY * 0.001)));
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });

    return () => {
      ro.disconnect();
      canvas.removeEventListener("wheel", onWheel);
      const state = glRef.current;
      if (state) {
        state.gl.deleteBuffer(state.buffer);
        state.gl.deleteVertexArray(state.vao);
        state.gl.deleteProgram(state.program);
        glRef.current = null;
      }
    };
  }, []);

  /* ------------------------------------------------ ricostruzione particelle */
  useEffect(() => {
    const scene = buildScene(props.a, props.b, props.order);
    sceneRef.current = scene;
    const particles = buildParticles(scene, props.a, props.b, props.order);
    particlesRef.current = particles;
    progressRef.current = props.playing ? 0 : 1;
    lastPercentRef.current = -1;
    progressCbRef.current?.(progressRef.current);

    const state = glRef.current;
    if (state) {
      const gl = state.gl;
      gl.bindVertexArray(state.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, state.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, particles.data, gl.DYNAMIC_DRAW);
      gl.bindVertexArray(null);
      state.count = particles.count;
    }
    renderNowRef.current();
  }, [props.a.symbol, props.a.hybrid, props.b.symbol, props.b.hybrid, props.order]);

  /* ------------------------------------------------------------- ciclo draw */
  useEffect(() => {
    let raf = 0;
    let last = performance.now();

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const p = propsRef.current;
      if (p.playing) {
        timeRef.current += dt * p.speed;
        progressRef.current = Math.min(1, progressRef.current + (dt * p.speed) / 2.15);
        if (p.autoRotate) yawRef.current += dt * p.speed * 0.075;
      }

      const scene = sceneRef.current;
      if (scene) {
        const percent = Math.round(progressRef.current * 100);
        if (percent !== lastPercentRef.current) {
          lastPercentRef.current = percent;
          progressCbRef.current?.(progressRef.current);
        }
      }

      const canvas = glCanvasRef.current;
      const overlay = overlayRef.current;
      const state = glRef.current;
      if (!canvas || !overlay || !scene) {
        raf = requestAnimationFrame(draw);
        return;
      }

      const rect = canvas.getBoundingClientRect();
      const cssW = Math.max(1, rect.width);
      const cssH = Math.max(1, rect.height);
      const aspect = cssW / cssH;
      const fov = (38 * Math.PI) / 180;
      const tanV = Math.tan(fov / 2);

      const revealed = progressRef.current;
      const eased = 1 - Math.pow(1 - revealed, 3);
      const startSep = scene.bondLength + 0.8;
      const vibration =
        revealed > 0.98
          ? Math.sin(timeRef.current * 5.4 + 0.7) * 0.009 * scene.bondLength
          : 0;
      const half = (startSep + (scene.bondLength - startSep) * eased) / 2 + vibration / 2;
      const pivotA: Vec3 = [-half, 0, 0];
      const pivotB: Vec3 = [half, 0, 0];
      const pivotMid: Vec3 = [0, 0, 0];

      const halfWidth = half + Math.max(scene.reachA, scene.reachB) * 0.95 + 0.2;
      const halfHeight = Math.max(scene.reachA * 0.92, scene.reachB * 0.92, scene.bondLength * 0.3) + 0.18;
      const fitDistance =
        Math.max(halfHeight / tanV, halfWidth / (tanV * Math.max(0.6, aspect))) * 1.12 + 0.55;
      const dist = fitDistance / zoomRef.current;

      const yaw = yawRef.current;
      const pitch = pitchRef.current;
      const cp = Math.cos(pitch);
      const target: Vec3 = [0, 0, 0];
      const eye: Vec3 = [
        Math.sin(yaw) * cp * dist,
        Math.sin(pitch) * dist,
        Math.cos(yaw) * cp * dist,
      ];
      const view = lookAt(eye, target, [0, 1, 0]);
      const proj = perspective(fov, aspect, 0.1, 80);

      if (state && canvas.width > 1) {
        const { gl, program, vao, uniforms } = state;
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.useProgram(program);
        gl.bindVertexArray(vao);
        gl.uniformMatrix4fv(uniforms.uView, false, view);
        gl.uniformMatrix4fv(uniforms.uProj, false, proj);
        gl.uniform3fv(
          uniforms.uPivots,
          new Float32Array([
            pivotA[0], pivotA[1], pivotA[2],
            pivotB[0], pivotB[1], pivotB[2],
            pivotMid[0], pivotMid[1], pivotMid[2],
          ])
        );
        gl.uniform1f(uniforms.uTime, timeRef.current);
        gl.uniform1f(uniforms.uProgress, progressRef.current);
        gl.uniform1f(uniforms.uDensity, p.density);
        gl.uniform1f(
          uniforms.uPixelScale,
          (canvas.height * 0.5) / Math.tan(fov / 2)
        );
        gl.drawArrays(gl.POINTS, 0, state.count);
      }

      /* ---------------------------------------------------------- overlay 2D */
      const ctx = overlay.getContext("2d");
      if (ctx) {
        const dpr = overlay.width / cssW;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, cssW, cssH);

        const project = (point: Vec3) => projectPoint(point, view, proj, cssW, cssH);

        if (p.showGeometry) {
          drawGeometry(ctx, scene, pivotA, pivotB, project);
        }

        // linea dell'asse di legame
        const pa = project(pivotA);
        const pb = project(pivotB);
        if (pa && pb) {
          const grad = ctx.createLinearGradient(pa.x, pa.y, pb.x, pb.y);
          grad.addColorStop(0, scene.colorA);
          grad.addColorStop(0.5, scene.midColor);
          grad.addColorStop(1, scene.colorB);
          ctx.save();
          ctx.strokeStyle = grad;
          ctx.globalAlpha = 0.2;
          ctx.lineWidth = 1;
          ctx.setLineDash([3, 7]);
          ctx.beginPath();
          ctx.moveTo(pa.x, pa.y);
          ctx.lineTo(pb.x, pb.y);
          ctx.stroke();
          ctx.restore();
        }

        if (p.showLabels) {
          drawAtomLabel(ctx, pa, scene.elA.symbol, HYBRID_BY_ID[p.a.hybrid].label, scene.colorA, -1);
          drawAtomLabel(ctx, pb, scene.elB.symbol, HYBRID_BY_ID[p.b.hybrid].label, scene.colorB, 1);
          if (scene.polarity.donor && scene.polarity.tone !== "neutral") {
            const aIsDonor = scene.polarity.donor === "a";
            drawDelta(ctx, pa, aIsDonor ? "δ+" : "δ−", aIsDonor ? "#fbbf24" : "#67e8f9", -1);
            drawDelta(ctx, pb, aIsDonor ? "δ−" : "δ+", aIsDonor ? "#67e8f9" : "#fbbf24", 1);
          }
        }
      }

      raf = requestAnimationFrame(draw);
    };

    renderNowRef.current = () => draw(performance.now());
    renderNowRef.current();
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      renderNowRef.current = () => {};
    };
  }, []);

  /* ------------------------------------------------------------- puntatori */
  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = { x: e.clientX, y: e.clientY, active: true };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag.active) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;
    yawRef.current -= dx * 0.0062;
    pitchRef.current = Math.max(-1.24, Math.min(1.24, pitchRef.current + dy * 0.0062));
  };
  const onPointerUp = () => {
    dragRef.current.active = false;
  };

  return (
    <div className={styles.viewerRoot} ref={wrapRef}>
      <canvas
        ref={glCanvasRef}
        className={styles.glCanvas}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        aria-label="Simulazione 3D del legame e degli orbitali ibridi"
      />
      <canvas ref={overlayRef} className={styles.overlayCanvas} aria-hidden="true" />
      {webglError && (
        <div className={styles.viewerError}>
          WebGL2 non disponibile: attiva l&apos;accelerazione hardware per vedere la nuvola elettronica.
        </div>
      )}
      <div className={styles.viewerHint}>trascina per ruotare · rotella per zoom</div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Overlay                                                                    */
/* -------------------------------------------------------------------------- */

function drawGeometry(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  pivotA: Vec3,
  pivotB: Vec3,
  project: (p: Vec3) => Projected | null
) {
  const groups: Array<{ pivot: Vec3; dirs: Vec3[]; reach: number; edges: Array<[number, number]>; color: string }> = [
    { pivot: pivotA, dirs: scene.dirsA, reach: scene.reachA, edges: scene.edgesA, color: scene.colorA },
    { pivot: pivotB, dirs: scene.dirsB, reach: scene.reachB, edges: scene.edgesB, color: scene.colorB },
  ];

  for (const group of groups) {
    const center = project(group.pivot);
    if (!center || !group.dirs.length) continue;
    const tips = group.dirs.map((d) =>
      project([
        group.pivot[0] + d[0] * group.reach,
        group.pivot[1] + d[1] * group.reach,
        group.pivot[2] + d[2] * group.reach,
      ])
    );

    ctx.save();
    // gabbia geometrica
    ctx.strokeStyle = group.color;
    ctx.globalAlpha = 0.13;
    ctx.lineWidth = 0.9;
    for (const [i, j] of group.edges) {
      const a = tips[i];
      const b = tips[j];
      if (!a || !b) continue;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    // raggi nucleo → lobi
    ctx.setLineDash([2, 6]);
    ctx.globalAlpha = 0.26;
    for (const tip of tips) {
      if (!tip) continue;
      ctx.beginPath();
      ctx.moveTo(center.x, center.y);
      ctx.lineTo(tip.x, tip.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // punte dei lobi
    ctx.globalAlpha = 0.62;
    ctx.fillStyle = group.color;
    ctx.shadowColor = group.color;
    ctx.shadowBlur = 7;
    for (const tip of tips) {
      if (!tip) continue;
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 1.9, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawAtomLabel(
  ctx: CanvasRenderingContext2D,
  point: Projected | null,
  symbol: string,
  hybrid: string,
  color: string,
  side: 1 | -1
) {
  if (!point) return;
  const x = point.x + side * 8;
  const y = point.y - 34;
  ctx.save();
  ctx.font = "700 13px ui-sans-serif, system-ui, sans-serif";
  const sw = ctx.measureText(symbol).width;
  ctx.font = "600 10.5px ui-sans-serif, system-ui, sans-serif";
  const hw = ctx.measureText(hybrid).width;
  const w = sw + hw + 26;
  const h = 24;
  const bx = x - w / 2;
  roundedRect(ctx, bx, y - h / 2, w, h, 8);
  ctx.fillStyle = "rgba(4, 8, 18, 0.74)";
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.fillStyle = color;
  ctx.font = "700 13px ui-sans-serif, system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(symbol, bx + 9, y + 0.5);
  ctx.fillStyle = "rgba(196, 212, 236, 0.82)";
  ctx.font = "600 10.5px ui-sans-serif, system-ui, sans-serif";
  ctx.fillText(hybrid, bx + 9 + sw + 6, y + 1);
  ctx.restore();
}

function drawDelta(
  ctx: CanvasRenderingContext2D,
  point: Projected | null,
  label: string,
  color: string,
  side: 1 | -1
) {
  if (!point) return;
  ctx.save();
  ctx.font = "700 10px ui-sans-serif, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const x = point.x + side * 8;
  const y = point.y + 27;
  ctx.fillStyle = "rgba(4, 8, 18, 0.65)";
  const w = ctx.measureText(label).width + 12;
  roundedRect(ctx, x - w / 2, y - 8, w, 16, 5);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.fillText(label, x, y + 0.5);
  ctx.restore();
}
