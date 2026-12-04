// Infinite warm stop-motion studio tabletop/clay mat beneath the Clay World island,
// inspired by Yarn World's blanket.js so the diorama never floats in an empty void.
import * as THREE from "three";
import { clayMaterial } from "./clayMaterial.js";

const RADIUS = 68;
const PATCH = 6;
const CELL = 1.0;
const TILT = (18 * Math.PI) / 180;
// Seamless warm stop-motion studio craft tabletop beneath the Clay World island (ZERO checkerboard tiles!)
const COLORS = ["#e8d8be", "#e8d8be", "#e8d8be", "#e8d8be"];
const AMP = 0.22;
const EPS = 0.08;

const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function hash(i, j, s) {
  let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1440670441)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const WAVES = [
  [0.5, 16, 0.45, 0.7],
  [0.3, 11, 1.95, 2.1],
  [0.2, 8.5, 3.3, 4.0],
].map(([w, wl, a, ph]) => ({ w, k: (Math.PI * 2) / wl, dx: Math.cos(a), dz: Math.sin(a), ph }));

function fold(x, z, clearR) {
  const r = Math.hypot(x, z);
  const ramp = smoothstep(clearR * 1.05, clearR * 2.1, r);
  if (ramp === 0) return 0;
  let s = 0;
  for (const { w, k, dx, dz, ph } of WAVES) {
    s += w * Math.sin(k * (x * dx + z * dz) + ph + 0.65 * Math.sin(k * 0.55 * (x * dz - z * dx)));
  }
  return ramp * AMP * s;
}

export function buildStudioFloor({ y = -0.82, clearR = 9.5 } = {}) {
  const group = new THREE.Group();
  group.name = "studioFloor";

  const cosT = Math.cos(TILT);
  const sinT = Math.sin(TILT);
  const n = Math.ceil(RADIUS / PATCH) + 1;

  const colorOf = new Map();
  const patches = [];
  for (let i = -n; i <= n; i++) {
    for (let j = -n; j <= n; j++) {
      if (Math.hypot((i + 0.5) * PATCH, (j + 0.5) * PATCH) > RADIUS) continue;
      const banned = [colorOf.get(`${i - 1},${j}`), colorOf.get(`${i},${j - 1}`)];
      const allowed = COLORS.map((_, c) => c).filter((c) => !banned.includes(c));
      const c = allowed[Math.floor(hash(i, j, 7) * allowed.length)];
      colorOf.set(`${i},${j}`, c);
      patches.push({ i, j, c });
    }
  }

  const cells = Math.max(1, Math.round(PATCH / CELL));
  const step = PATCH / cells;
  const row = cells + 1;
  const vPer = row * row;

  for (let c = 0; c < COLORS.length; c++) {
    const mine = patches.filter((p) => p.c === c);
    const pos = new Float32Array(mine.length * vPer * 3);
    const nor = new Float32Array(mine.length * vPer * 3);
    const uv = new Float32Array(mine.length * vPer * 2);
    const idx = new Uint32Array(mine.length * cells * cells * 6);
    let vi = 0;
    let ti = 0;

    mine.forEach(({ i, j }, pi) => {
      const base = pi * vPer;
      for (let b = 0; b <= cells; b++) {
        for (let a = 0; a <= cells; a++) {
          const lx = i * PATCH + a * step;
          const lz = j * PATCH + b * step;
          const x = cosT * lx - sinT * lz;
          const z = sinT * lx + cosT * lz;
          const hx = (fold(x + EPS, z, clearR) - fold(x - EPS, z, clearR)) / (2 * EPS);
          const hz = (fold(x, z + EPS, clearR) - fold(x, z - EPS, clearR)) / (2 * EPS);
          const il = 1 / Math.hypot(hx, 1, hz);
          pos.set([x, y + fold(x, z, clearR), z], vi * 3);
          nor.set([-hx * il, il, -hz * il], vi * 3);
          uv.set([lx * 0.25, lz * 0.25], vi * 2);
          vi++;
        }
      }
      for (let b = 0; b < cells; b++) {
        for (let a = 0; a < cells; a++) {
          const v00 = base + b * row + a;
          const v10 = v00 + 1;
          const v01 = v00 + row;
          const v11 = v01 + 1;
          idx.set([v00, v01, v10, v10, v01, v11], ti);
          ti += 6;
        }
      }
    });

    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    g.setIndex(new THREE.BufferAttribute(idx, 1));

    const mat = clayMaterial({
      color: COLORS[c],
      variant: "studio",
      repeat: [1, 1],
      normalScale: 0.22,
      roughness: 0.94,
      sheen: 0.18,
    });
    const mesh = new THREE.Mesh(g, mat);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.matrixAutoUpdate = false;
    mesh.raycast = () => {};
    group.add(mesh);
  }

  return group;
}
