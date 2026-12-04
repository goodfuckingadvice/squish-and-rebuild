// Procedural stop-motion modeling-clay materials:
// - 78-82% smooth, gently uneven waxy-satin Plasticine + discrete localized oval thumbprint stamps (ZERO waffle moiré!)
// - Dedicated pixel-aligned Smoosh handprint material (soft concave finger dishes + delicate fingertip-only micro-ridges)
// - Stop-motion clay eye button material with subtle clay micro-specks
// - Seamless spherical / planar / box UV helpers and soft studio contact AO shadows.
import * as THREE from "three";

const TAU = Math.PI * 2;

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const linearToSRGB = (c) => {
  c = clamp01(c);
  return 255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function boxBlur(src, size, r, passes = 1) {
  const N = size * size;
  const mask = size - 1;
  let cur = src;
  const inv = 1 / (2 * r + 1);
  for (let p = 0; p < passes; p++) {
    const tmp = new Float32Array(N);
    const out = new Float32Array(N);
    for (let y = 0; y < size; y++) {
      const row = y * size;
      for (let x = 0; x < size; x++) {
        let s = 0;
        for (let k = -r; k <= r; k++) s += cur[row + ((x + k) & mask)];
        tmp[row + x] = s * inv;
      }
    }
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let s = 0;
        for (let k = -r; k <= r; k++) s += tmp[((y + k) & mask) * size + x];
        out[y * size + x] = s * inv;
      }
    }
    cur = out;
  }
  return cur;
}

function makeDataTex(data, size, colorSpace, wrapMode = THREE.RepeatWrapping) {
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.colorSpace = colorSpace;
  tex.wrapS = tex.wrapT = wrapMode;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.flipY = false;
  tex.needsUpdate = true;
  return tex;
}

function bakeHeightToMaps(
  h,
  specks,
  size,
  { slope = 5.2, aoStrength = 0.14, roughMin = 0.66, roughSpan = 0.18, wrapMode = THREE.RepeatWrapping } = {}
) {
  const N = size * size;
  const mask = size - 1;
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < N; i++) {
    if (h[i] < min) min = h[i];
    if (h[i] > max) max = h[i];
  }
  const span = Math.max(1e-5, max - min);
  const hn = new Float32Array(N);
  for (let i = 0; i < N; i++) hn[i] = (h[i] - min) / span;

  const cavityBlur = boxBlur(hn, size, size >= 1024 ? 10 : 6, 2);
  const normal = new Uint8Array(N * 4);
  const albedo = new Uint8Array(N * 4);
  const rough = new Uint8Array(N * 4);

  for (let y = 0; y < size; y++) {
    const yUp = ((y - 1) & mask) * size;
    const yDn = ((y + 1) & mask) * size;
    const row = y * size;
    for (let x = 0; x < size; x++) {
      const i = row + x;
      const gx = (hn[row + ((x + 1) & mask)] - hn[row + ((x - 1) & mask)]) * 0.5;
      const gy = (hn[yDn + x] - hn[yUp + x]) * 0.5;
      let nx = -gx * slope;
      let ny = -gy * slope;
      const inv = 1 / Math.sqrt(nx * nx + ny * ny + 1);
      nx *= inv;
      ny *= inv;
      const nz = inv;

      const o = i * 4;
      normal[o] = Math.round((nx * 0.5 + 0.5) * 255);
      normal[o + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      normal[o + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      normal[o + 3] = 255;

      // Subtle warm micro-cavity AO darkening inside thumb hollows, pinholes & localized print valleys
      const cav = clamp01((cavityBlur[i] - hn[i]) * 3.4);
      const speckDark = specks ? specks[i] : 0;
      const ao = clamp01(0.965 + 0.045 * smoothstep(0.18, 0.85, hn[i]) - aoStrength * cav - speckDark);
      const g = Math.round(linearToSRGB(ao));
      albedo[o] = albedo[o + 1] = albedo[o + 2] = g;
      albedo[o + 3] = 255;

      // Authentic waxy-satin stop-motion Plasticine (soft satin roll-off on smooth clay, slightly matte in hollows)
      const rv = Math.round(clamp01(roughMin + (1 - hn[i]) * roughSpan + cav * 0.06) * 255);
      rough[o] = rough[o + 1] = rough[o + 2] = rv;
      rough[o + 3] = 255;
    }
  }

  return {
    map: makeDataTex(albedo, size, THREE.SRGBColorSpace, wrapMode),
    normalMap: makeDataTex(normal, size, THREE.NoColorSpace, wrapMode),
    roughnessMap: makeDataTex(rough, size, THREE.NoColorSpace, wrapMode),
  };
}

function buildClayField(variant) {
  const size = variant === "character" ? 1024 : 512;
  const N = size * size;
  const mask = size - 1;
  const scaleK = size / 512;
  const h = new Float32Array(N);
  const specks = new Float32Array(N);

  const seedMap = {
    ground: 2026,
    smooth: 999,
    studio: 7171,
    eye: 5151,
    character: 9012,
    clay: 4242,
  };
  const rng = mulberry32(seedMap[variant] || 4242);

  // 1. Broad, gentle hand-kneaded thumb hollows & smooth Plasticine swells (~80% of surface stays tactile smooth clay!)
  const blobs =
    variant === "eye" ? 26
    : variant === "smooth" ? 22
    : variant === "studio" ? 32
    : variant === "ground" ? 110
    : variant === "character" ? 95
    : 68;
  const blobAmp =
    variant === "eye" ? 0.14
    : variant === "smooth" ? 0.15
    : variant === "studio" ? 0.18
    : variant === "ground" ? 0.78
    : variant === "character" ? 0.68
    : 0.48;

  for (let b = 0; b < blobs; b++) {
    const cx = rng() * size;
    const cy = rng() * size;
    const rx = (38 + rng() * 72) * scaleK;
    const ry = (30 + rng() * 62) * scaleK;
    const ang = rng() * TAU;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const amp = (rng() - 0.5) * blobAmp;
    const ext = Math.ceil(Math.max(rx, ry)) + 2;
    for (let py = Math.floor(cy) - ext; py <= Math.floor(cy) + ext; py++) {
      const yw = (py & mask) * size;
      for (let px = Math.floor(cx) - ext; px <= Math.floor(cx) + ext; px++) {
        const dx = px + 0.5 - cx;
        const dy = py + 0.5 - cy;
        const u = (dx * ca + dy * sa) / rx;
        const v = (-dx * sa + dy * ca) / ry;
        const d2 = u * u + v * v;
        if (d2 >= 1) continue;
        const w = (1 - d2) * (1 - d2);
        h[yw + (px & mask)] += amp * w;
      }
    }
  }

  // 2. Discrete, localized, strictly NON-OVERLAPPING oval thumbprint stamps (~30% coverage -> readable stop-motion
  // thumbprints on Plink/Squish/Stretch with ZERO 90-degree crosshatch waffle moiré or 3D-printer stripes!)
  const prints = variant === "character" ? 13 : variant === "clay" ? 6 : 0;
  const printAmp = variant === "character" ? 0.145 : 0.075;

  const placedPrints = [];
  for (let p = 0; p < prints; p++) {
    const rad = (variant === "character" ? 42 + rng() * 24 : 32 + rng() * 20) * scaleK;
    const aspect = 1.38 + rng() * 0.24;
    let cx = rng() * size;
    let cy = rng() * size;
    let ok = false;
    for (let tries = 0; tries < 60; tries++) {
      let tooClose = false;
      for (const prev of placedPrints) {
        let dx = Math.abs(cx - prev.cx);
        let dy = Math.abs(cy - prev.cy);
        if (dx > size * 0.5) dx = size - dx;
        if (dy > size * 0.5) dy = size - dy;
        if (Math.hypot(dx, dy) < (rad * aspect + prev.rad * prev.aspect) * 1.04) {
          tooClose = true;
          break;
        }
      }
      if (!tooClose) {
        ok = true;
        break;
      }
      cx = rng() * size;
      cy = rng() * size;
    }
    if (!ok) continue;
    placedPrints.push({ cx, cy, rad, aspect });

    const ang = rng() * TAU;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    // Crisp, clearly readable anti-aliased thumbprint ridge pitch (~12-14px at 1024px -> tactile without moiré!)
    const freq = (0.48 + rng() * 0.07) / scaleK;
    const phase = rng() * TAU;
    const archCurve = (0.26 + rng() * 0.18) * (rng() > 0.5 ? 1 : -1);
    const ext = Math.ceil(rad * aspect) + 2;

    for (let py = Math.floor(cy) - ext; py <= Math.floor(cy) + ext; py++) {
      const yw = (py & mask) * size;
      for (let px = Math.floor(cx) - ext; px <= Math.floor(cx) + ext; px++) {
        const dx = px + 0.5 - cx;
        const dy = py + 0.5 - cy;
        const rx = dx * ca + dy * sa;
        const ry = -dx * sa + dy * ca;
        const u = rx / rad;
        const v = ry / (rad * aspect);
        const r2 = u * u + v * v;
        if (r2 >= 1) continue;
        const env = Math.pow(1 - r2, 1.9);
        const loopArch = ry * 0.88 + archCurve * (rx * rx) / Math.max(18, rad * 0.82);
        const s = Math.sin(loopArch * freq + phase);
        const ridge = s > 0 ? Math.pow(s, 0.82) : -Math.pow(-s, 1.12);
        h[yw + (px & mask)] += printAmp * env * (ridge * 0.62 - 0.34);
        // Subtle tactile valley darkening inside each localized thumbprint stamp so prints read clearly at camera distance!
        if (variant === "character") {
          specks[yw + (px & mask)] = Math.max(specks[yw + (px & mask)], env * Math.max(0, -ridge) * 0.055);
        }
      }
    }
  }

  // 3. Occasional natural Plasticine micro-pores, pinholes & tiny studio dust flecks
  const pores = variant === "eye" ? 70 : variant === "smooth" ? 60 : variant === "character" ? 950 : 320;
  for (let s = 0; s < pores; s++) {
    const cx = Math.floor(rng() * size);
    const cy = Math.floor(rng() * size);
    const rad = variant === "character" && rng() > 0.82 ? 2 : 1;
    const d = (variant === "character" ? 0.055 : 0.035) + rng() * 0.055;
    for (let oy = -rad; oy <= rad; oy++) {
      for (let ox = -rad; ox <= rad; ox++) {
        const d2 = ox * ox + oy * oy;
        if (d2 > rad * rad + 0.4) continue;
        const idx = ((cy + oy) & mask) * size + ((cx + ox) & mask);
        h[idx] -= d * Math.exp(-d2 * 0.8);
      }
    }
  }

  // Subtle scattered natural dark clay micro-specks (gives eyes & bodies real tactile stop-motion craft!)
  const speckCount = variant === "character" ? 260 : variant === "eye" ? 36 : 0;
  for (let s = 0; s < speckCount; s++) {
    const cx = Math.floor(rng() * size);
    const cy = Math.floor(rng() * size);
    const r = rng() > 0.78 ? 2 : 1;
    const dark = (variant === "eye" ? 0.13 : 0.08) + rng() * 0.09;
    for (let oy = -r; oy <= r; oy++) {
      for (let ox = -r; ox <= r; ox++) {
        const d2 = ox * ox + oy * oy;
        if (d2 > r * r + 0.25) continue;
        const idx = ((cy + oy) & mask) * size + ((cx + ox) & mask);
        specks[idx] = Math.max(specks[idx], dark * (1 - d2 / (r * r + 1)));
        h[idx] -= 0.03;
      }
    }
  }

  const hs = boxBlur(h, size, 1, variant === "character" ? 1 : 2);

  return bakeHeightToMaps(hs, specks, size, {
    slope:
      variant === "eye" ? 2.6
      : variant === "smooth" ? 2.2
      : variant === "studio" ? 2.8
      : variant === "ground" ? 6.2
      : variant === "character" ? 7.6
      : 4.8,
    aoStrength: variant === "character" ? 0.22 : variant === "eye" ? 0.1 : 0.08,
    roughMin: variant === "character" ? 0.72 : 0.76,
    roughSpan: variant === "character" ? 0.18 : 0.14,
  });
}

// ---------------------------------------------------------------------------
// Dedicated pixel-aligned 1024x1024 SMOOSH terracotta clay + soft fingertip-pad normal/AO material!
// Matches smoosh_v2b_01_gold_reference.jpg: soft gently-dished 5-finger handprint with delicate
// fingertip-tip-only skin lines (ZERO terraced canyon banding!), natural hand-pressed face variation,
// and clean outer band so edge walls NEVER get planar UV-stretching streaks!
// ---------------------------------------------------------------------------
let smooshTileCache = null;

export function getSmooshHandprintMaterial({ color, fingers, mouthCenterY = -0.34, mouthRx = 0.178, mouthRy = 0.168 }) {
  if (!smooshTileCache) {
    const size = 1024;
    const N = size * size;
    const h = new Float32Array(N);
    const specks = new Float32Array(N);
    const rng = mulberry32(314159);

    const segInfo = (px, py, ax, ay, bx, by) => {
      const dx = bx - ax;
      const dy = by - ay;
      const len = Math.hypot(dx, dy) || 1e-6;
      const t = clamp01(((px - ax) * dx + (py - ay) * dy) / (len * len));
      const cx = ax + dx * t;
      const cy = ay + dy * t;
      const vx = px - cx;
      const vy = py - cy;
      const perp = (vx * -dy + vy * dx) / len;
      const along = ((px - ax) * dx + (py - ay) * dy) / len;
      return { dist: Math.hypot(vx, vy), t, perp, along, len };
    };

    // 1. Broad, organic hand-pressed terracotta clay unevenness across face (smooth satin clay feel!)
    for (let b = 0; b < 90; b++) {
      const cx = rng() * size;
      const cy = rng() * size;
      const rx = 55 + rng() * 115;
      const ry = 48 + rng() * 100;
      const ang = rng() * TAU;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const amp = (rng() - 0.5) * 0.44;
      const ext = Math.ceil(Math.max(rx, ry)) + 2;
      const y0 = Math.max(0, Math.floor(cy) - ext);
      const y1 = Math.min(size - 1, Math.floor(cy) + ext);
      const x0 = Math.max(0, Math.floor(cx) - ext);
      const x1 = Math.min(size - 1, Math.floor(cx) + ext);
      for (let py = y0; py <= y1; py++) {
        const row = py * size;
        for (let px = x0; px <= x1; px++) {
          const dx = px - cx;
          const dy = py - cy;
          const u = (dx * ca + dy * sa) / rx;
          const v = (-dx * sa + dy * ca) / ry;
          const d2 = u * u + v * v;
          if (d2 >= 1) continue;
          const w = (1 - d2) * (1 - d2);
          h[row + px] += amp * w;
        }
      }
    }

    // 2. Soft concave finger dishes + ultra-delicate fingertip-only skin ridges (ZERO dark racing stripes!)
    // Matches applySmooshPlanarUVs: u = ux * 0.46 + 0.5, v = uy * 0.46 + 0.5
    for (let py = 0; py < size; py++) {
      const v = (py + 0.5) / size;
      const uy = (v - 0.5) / 0.46;
      const row = py * size;
      for (let px = 0; px < size; px++) {
        const u = (px + 0.5) / size;
        const ux = (u - 0.5) / 0.46;
        const idx = row + px;
        const rad = Math.hypot(ux, uy);

        // Keep outer margin (rad > 0.90) free of directional grooves so the side-edge rim stays 100% streak-free!
        if (rad < 0.91) {
          for (let fi = 0; fi < fingers.length; fi++) {
            const f = fingers[fi];
            const info = segInfo(ux, uy, f.ax, f.ay, f.bx, f.by);
            if (info.dist < f.r * 1.25) {
              const nr = info.dist / f.r;
              if (nr < 1.0) {
                const s = 1 - nr * nr;
                const env = s * s;
                // ZERO horizontal ladder bars! Ultra-delicate vertical fingertip whorl loops ONLY in the rounded fingertip pad!
                const tipMask = smoothstep(0.45, 0.92, info.t);
                const tipWhorl = Math.hypot((ux - f.bx) * 2.4, (uy - f.by) * 1.15) * 235 + fi * 1.7;
                const ridge = Math.sin(tipWhorl);
                h[idx] += env * (tipMask * ridge * 0.02 - 0.025);
                // Soft dry-terracotta shadow inside finger dish (ZERO dark corrugated bars!)
                specks[idx] = Math.max(specks[idx], env * (0.042 + tipMask * Math.max(0, -ridge) * 0.02));
              }
            }
          }

          // Dry matte terracotta thumb-poked 'O' mouth cavity (softly shadowed in same clay tone — NOT wet/dark!)
          const my = uy - mouthCenterY;
          const wideBottom = 1 + clamp01(-my * 1.1) * 0.08;
          const dm = Math.hypot(ux / (mouthRx * wideBottom), my / mouthRy);
          if (dm < 1.0) {
            const k = smoothstep(1.0, 0.25, dm);
            const upperShade = 0.78 + 0.22 * smoothstep(-0.1, 0.14, my);
            specks[idx] = Math.max(specks[idx], k * 0.22 * upperShade);
          }
        }
      }
    }

    // 3. Natural earthy terracotta micro-pores, tiny hand-pressed nicks & mineral clay specks
    for (let p = 0; p < 2200; p++) {
      const cx = Math.floor(rng() * size);
      const cy = Math.floor(rng() * size);
      const r = rng() > 0.8 ? 2 : 1;
      const d = 0.038 + rng() * 0.055;
      for (let oy = -r; oy <= r; oy++) {
        for (let ox = -r; ox <= r; ox++) {
          const nx = cx + ox;
          const ny = cy + oy;
          if (nx < 0 || nx >= size || ny < 0 || ny >= size) continue;
          const d2 = ox * ox + oy * oy;
          if (d2 > r * r + 0.4) continue;
          h[ny * size + nx] -= d * Math.exp(-d2 * 0.75);
        }
      }
    }
    for (let s = 0; s < 420; s++) {
      const cx = Math.floor(rng() * size);
      const cy = Math.floor(rng() * size);
      const dark = 0.055 + rng() * 0.095;
      specks[cy * size + cx] = Math.max(specks[cy * size + cx], dark);
      if (cx + 1 < size) specks[cy * size + cx + 1] = Math.max(specks[cy * size + cx + 1], dark * 0.55);
    }

    const hs = boxBlur(h, size, 1, 1);
    smooshTileCache = bakeHeightToMaps(hs, specks, size, {
      slope: 6.4,
      aoStrength: 0.2,
      roughMin: 0.8,
      roughSpan: 0.14,
      wrapMode: THREE.ClampToEdgeWrapping,
    });
  }

  const c = new THREE.Color(color);
  return new THREE.MeshPhysicalMaterial({
    color: c,
    map: smooshTileCache.map,
    normalMap: smooshTileCache.normalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: smooshTileCache.roughnessMap,
    roughness: 0.92,
    metalness: 0.0,
    sheen: 0.14,
    sheenRoughness: 0.92,
    sheenColor: sheenColorFor(c),
    vertexColors: true,
  });
}

const tileCache = new Map();
function getTile(variant) {
  if (!tileCache.has(variant)) tileCache.set(variant, buildClayField(variant));
  return tileCache.get(variant);
}

function sheenColorFor(color) {
  const hsl = {};
  color.getHSL(hsl);
  return new THREE.Color().setHSL(hsl.h, hsl.s * 0.5, Math.min(0.96, hsl.l + (1 - hsl.l) * 0.34));
}

function cloneTex(base, repeat) {
  const t = base.clone();
  t.repeat.set(repeat[0], repeat[1]);
  t.needsUpdate = true;
  return t;
}

export function clayMaterial({
  color = "#ffffff",
  variant = "clay",
  repeat = [1.2, 1.2],
  normalScale = 0.52,
  roughness = 0.8,
  sheen = 0.28,
  clearcoat = 0,
  clearcoatRoughness = 0.35,
  emissive = null,
  emissiveIntensity = 0,
  side = THREE.FrontSide,
} = {}) {
  const tile = getTile(variant);
  const c = new THREE.Color(color);
  return new THREE.MeshPhysicalMaterial({
    color: c,
    map: cloneTex(tile.map, repeat),
    normalMap: cloneTex(tile.normalMap, repeat),
    normalScale: new THREE.Vector2(normalScale, normalScale),
    roughnessMap: cloneTex(tile.roughnessMap, repeat),
    roughness,
    metalness: 0.0,
    sheen,
    sheenRoughness: 0.82,
    sheenColor: sheenColorFor(c),
    ...(clearcoat > 0 ? { clearcoat, clearcoatRoughness } : {}),
    ...(emissive ? { emissive: new THREE.Color(emissive), emissiveIntensity } : {}),
    side,
  });
}

// Organic hand-pinched clay vertex displacement
export function sculptClayGeo(geo, { amp = 0.015, freq = 3.5, seed = 1, flattenBottomY = null } = {}) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const n1 = Math.sin(x * freq + seed * 1.7) * Math.cos(y * freq * 1.15 - seed) * Math.sin(z * freq * 0.9 + seed * 2.3);
    const n2 = Math.cos(x * freq * 2.1 - z * freq * 1.7 + seed) * Math.sin(y * freq * 1.9 + seed * 0.6);
    const d = (n1 * 0.65 + n2 * 0.35) * amp;
    const len = Math.hypot(x, y, z) || 1;
    x += (x / len) * d;
    y += (y / len) * d;
    z += (z / len) * d;
    if (flattenBottomY !== null && y < flattenBottomY) {
      y = flattenBottomY + (y - flattenBottomY) * 0.16;
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

// Re-project UVs using dominant-axis box projection (for flat/blocky architectural clay props)
export function applyBoxUVs(geo, scale = 1.6) {
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ax = Math.abs(nor.getX(i));
    const ay = Math.abs(nor.getY(i));
    const az = Math.abs(nor.getZ(i));
    let u, v;
    if (az >= ax && az >= ay) {
      u = x * scale;
      v = y * scale;
    } else if (ax >= ay) {
      u = z * scale;
      v = y * scale;
    } else {
      u = x * scale;
      v = z * scale;
    }
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = v;
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  return geo;
}

// Planar front/back UV projection
export function applyPlanarUVs(geo, scale = 1.4) {
  const pos = geo.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uvs[i * 2] = pos.getX(i) * scale + 0.5;
    uvs[i * 2 + 1] = pos.getY(i) * scale + 0.5;
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  return geo;
}

// Soft radial contact-AO shadow disc placed directly beneath a character/home for studio grounding
let contactTex = null;
function getContactShadowTex() {
  if (contactTex) return contactTex;
  const s = 128;
  const cv = document.createElement("canvas");
  cv.width = cv.height = s;
  const ctx = cv.getContext("2d");
  const g = ctx.createRadialGradient(s / 2, s / 2, s * 0.06, s / 2, s / 2, s * 0.5);
  g.addColorStop(0, "rgba(54,38,24,0.52)");
  g.addColorStop(0.55, "rgba(54,38,24,0.24)");
  g.addColorStop(1, "rgba(54,38,24,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  contactTex = new THREE.CanvasTexture(cv);
  return contactTex;
}

export function makeContactShadow(rx = 0.45, rz = rx, opacity = 0.88) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(rx * 2, rz * 2),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTex(),
      transparent: true,
      opacity,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  m.rotation.x = -Math.PI * 0.5;
  m.position.y = 0.005;
  m.raycast = () => {};
  return m;
}
