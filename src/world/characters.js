// Round 2 hand-sculpted 3D modeling-clay characters (Squish, Smoosh, Plink, Stretch).
// Every character uses seamless UVs (zero pole-pinch rings), organic clay relief, grounded contact AO,
// and faithful proportions matched directly to the locked Character Sheets.
import * as THREE from "three";
import { PALETTE, CHARACTER_HOMES, H } from "./layout.js";
import {
  sculptClayGeo,
  applyBoxUVs,
  applyPlanarUVs,
  makeContactShadow,
  getSmooshHandprintMaterial,
} from "./clayMaterial.js";
import { Spring } from "./spring.js";
import { playSquish, playSplat, playBoing, playPop, playStretch, playPlink, playThump } from "./sound.js";

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// Chunky flat-faced stop-motion clay button eye + proud matte charcoal clay pupil + soft pressed-clay contact rim
const _eyeRimMat = new THREE.MeshBasicMaterial({
  color: "#3c2c1e",
  transparent: true,
  opacity: 0.18,
  depthWrite: false,
});

function makeClayEye(whiteMat, blackMat, rx, ry, pupilR, pupilOffsetX = 0, pupilOffsetY = 0, curveFit = 0) {
  const g = new THREE.Group();
  const thickness = Math.min(rx, ry) * 0.26;

  // Soft pressed-clay contact shadow ring where the clay button meets the face
  const rimGeo = new THREE.CircleGeometry(1, 28);
  rimGeo.scale(rx * 1.05, ry * 1.05, 1);
  const rim = new THREE.Mesh(rimGeo, _eyeRimMat);
  rim.position.z = -thickness * 0.14;
  g.add(rim);

  // Softly flattened hand-pressed clay wafer (curveFit wraps it gently around curved cheeks like Plink!)
  const scleraGeo = new THREE.SphereGeometry(1, 28, 20);
  const sp = scleraGeo.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const ux = sp.getX(i);
    const uy = sp.getY(i);
    const uz = sp.getZ(i);
    const fz = Math.sign(uz) * Math.pow(Math.abs(uz), 0.48);
    const r2 = ux * ux + uy * uy;
    const bend = curveFit * r2 * Math.min(rx, ry);
    sp.setXYZ(i, ux * rx, uy * ry, fz * thickness - bend);
  }
  applyPlanarUVs(scleraGeo, 0.48 / Math.max(rx, ry));
  scleraGeo.computeVertexNormals();

  const sclera = new THREE.Mesh(scleraGeo, whiteMat);
  sclera.castShadow = true;
  sclera.receiveShadow = true;

  // Pressed matte charcoal clay pupil disc (sits nearly flush on the white wafer — NEVER a protruding glossy bead!)
  const pupilGeo = new THREE.SphereGeometry(pupilR, 18, 14);
  pupilGeo.scale(1, 1, 0.32);
  const pupil = new THREE.Mesh(pupilGeo, blackMat);
  pupil.position.set(pupilOffsetX, pupilOffsetY, thickness * 0.9);
  pupil.castShadow = true;
  pupil.receiveShadow = true;

  g.add(sclera, pupil);
  return g;
}

function mountOnEllipsoid(feature, rx, ry, rz, centerY, azim, elev, lift = 0.005) {
  const ce = Math.cos(elev);
  const se = Math.sin(elev);
  const sa = Math.sin(azim);
  const ca = Math.cos(azim);
  const px = rx * ce * sa;
  const py = centerY + ry * se;
  const pz = rz * ce * ca;
  const n = new THREE.Vector3((ce * sa) / rx, se / ry, (ce * ca) / rz).normalize();
  feature.position.set(px + n.x * lift, py + n.y * lift, pz + n.z * lift);
  feature.lookAt(px + n.x * (lift + 1), py + n.y * (lift + 1), pz + n.z * (lift + 1));
}

// Continuous variable-radius clay tube with rotation-minimizing frames (ZERO Frenet twist flips!)
// radiusFn(t, distFromStart, distFromEnd) receives exact arc-length distances for precise sculpting!
// Optional endDomeR appends a smooth multi-ring hemispherical dome cap at the end (ZERO pointed crown!).
export function buildVariableClayTube(
  curve,
  tubularSegs,
  radialSegs,
  radiusFn,
  uvScale = 2.5,
  { capStart = true, capEnd = true, startDomeR = 0, endDomeR = 0, endDomeH = 0, tangentEndDome = false } = {}
) {
  const basePts = curve.getSpacedPoints(tubularSegs);
  const len = curve.getLength();
  const startRings = startDomeR > 0 ? 10 : 0;
  const endRings = endDomeR > 0 ? 14 : 0;

  const pts = [];
  const startRadii = [];
  if (startRings > 0) {
    const startP = basePts[0];
    const startTan = new THREE.Vector3().subVectors(basePts[1], startP).normalize();
    for (let k = startRings; k >= 1; k--) {
      const phi = (k / startRings) * (Math.PI * 0.5);
      pts.push(startP.clone().addScaledVector(startTan, -Math.sin(phi) * startDomeR));
      startRadii.push(Math.max(0.0012, Math.cos(phi) * startDomeR));
    }
  }
  for (const p of basePts) pts.push(p);

  const endRadii = [];
  if (endRings > 0) {
    const endP = basePts[basePts.length - 1];
    const endTan = new THREE.Vector3().subVectors(endP, basePts[basePts.length - 2]).normalize();
    if (tangentEndDome) {
      // Exact G1 tangent-continuous spherical tip matching the tube's exact inward taper slope dr/ds!
      const eps = 1 / tubularSegs;
      const r1 = endDomeR;
      const rPrev = radiusFn(1 - eps, len * (1 - eps), len * eps);
      const ds = endP.distanceTo(basePts[basePts.length - 2]) || eps * len;
      const slope = clamp((rPrev - r1) / ds, 0, 1.8);
      const phi0 = Math.atan(slope);
      const Rs = r1 / Math.max(0.25, Math.cos(phi0));
      for (let k = 1; k <= endRings; k++) {
        const phi = phi0 + (k / endRings) * (Math.PI * 0.5 - phi0);
        const axialOffset = Rs * (Math.sin(phi) - Math.sin(phi0));
        pts.push(endP.clone().addScaledVector(endTan, axialOffset));
        endRadii.push(Math.max(0.001, Rs * Math.cos(phi)));
      }
    } else {
      const dH = endDomeH > 0 ? endDomeH : endDomeR;
      for (let k = 1; k <= endRings; k++) {
        const phi = (k / endRings) * (Math.PI * 0.5);
        pts.push(endP.clone().addScaledVector(endTan, Math.sin(phi) * dH));
        endRadii.push(Math.max(0.0012, Math.cos(phi) * endDomeR));
      }
    }
  }

  const rings = pts.length;
  const cols = radialSegs + 1;
  const positions = new Float32Array(rings * cols * 3);
  const uvs = new Float32Array(rings * cols * 2);
  const indices = [];

  const tangents = [];
  for (let i = 0; i < rings; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[Math.min(rings - 1, i + 1)];
    const t = new THREE.Vector3().subVectors(p1, p0);
    if (t.lengthSq() < 1e-10) t.set(0, 1, 0);
    tangents.push(t.normalize());
  }

  // Parallel-transport (rotation-minimizing) frames prevent inflection-point twists
  const normals = new Array(rings);
  const binormals = new Array(rings);
  const initRef = Math.abs(tangents[0].y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  normals[0] = new THREE.Vector3().crossVectors(tangents[0], initRef).normalize();
  binormals[0] = new THREE.Vector3().crossVectors(tangents[0], normals[0]).normalize();
  for (let i = 1; i < rings; i++) {
    const t = tangents[i];
    const prevN = normals[i - 1];
    const n = prevN.clone().addScaledVector(t, -prevN.dot(t));
    if (n.lengthSq() < 1e-8) {
      const ref = Math.abs(t.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      n.crossVectors(t, ref);
    }
    n.normalize();
    normals[i] = n;
    binormals[i] = new THREE.Vector3().crossVectors(t, n).normalize();
  }

  for (let i = 0; i < rings; i++) {
    const P = pts[i];
    const N = normals[i];
    const B = binormals[i];
    let r;
    let uCoord;

    if (i < startRings) {
      r = startRadii[i];
      uCoord = -(startRings - i) * (startDomeR / startRings) * uvScale;
    } else if (i <= startRings + tubularSegs) {
      const bi = i - startRings;
      const t = bi / tubularSegs;
      const distFromStart = t * len;
      const distFromEnd = (1 - t) * len;
      r = radiusFn(t, distFromStart, distFromEnd);
      if (capStart && startRings === 0) {
        if (bi === 0) r = 0.0015;
        else if (bi === 1) r *= 0.64;
      }
      if (capEnd && endRings === 0) {
        if (bi === tubularSegs) r = 0.0015;
        else if (bi === tubularSegs - 1) r *= 0.64;
      }
      uCoord = distFromStart * uvScale;
    } else {
      const dk = i - (startRings + tubularSegs) - 1;
      r = endRadii[dk];
      uCoord = (len + ((dk + 1) / endRings) * (endDomeH || endDomeR)) * uvScale;
    }

    for (let j = 0; j < cols; j++) {
      const ang = (j / radialSegs) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const idx = i * cols + j;
      positions[idx * 3] = P.x + r * (ca * N.x + sa * B.x);
      positions[idx * 3 + 1] = P.y + r * (ca * N.y + sa * B.y);
      positions[idx * 3 + 2] = P.z + r * (ca * N.z + sa * B.z);
      uvs[idx * 2] = uCoord;
      uvs[idx * 2 + 1] = (j / radialSegs) * Math.PI * 2 * Math.max(0.06, r) * uvScale;
    }
  }

  for (let i = 0; i < rings - 1; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * cols + j;
      const b = (i + 1) * cols + j;
      const c = (i + 1) * cols + (j + 1);
      const d = i * cols + (j + 1);
      indices.push(a, d, b, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// ---------------------------------------------------------------------------
// 1. SQUISH — Sunny Lemon-Yellow Hand-Rolled Clay Sphere (matched to squish_01_front.png)
// ---------------------------------------------------------------------------
export function buildSquishModel(matFn, scale = 1) {
  const root = new THREE.Group();
  const react = new THREE.Group();
  const bodyWrap = new THREE.Group();
  root.add(makeContactShadow(0.35 * scale, 0.33 * scale, 0.9));
  root.add(react);
  react.add(bodyWrap);

  const yellowMat = matFn(PALETTE.squish, { variant: "character", repeat: [2.2, 1.4], normalScale: 1.08, roughness: 0.86, sheen: 0.22 });
  const cavityMat = matFn("#7b5812", { variant: "smooth", roughness: 0.96, sheen: 0 });
  const whiteMat = matFn(PALETTE.creamEye, { variant: "eye", repeat: [1.1, 1.1], normalScale: 0.24, roughness: 0.88 });
  const blackMat = matFn("#24201c", { variant: "smooth", normalScale: 0.2, roughness: 0.91, sheen: 0.04 });

  const R = 0.38 * scale;
  const rx = R * 1.03;
  const ry = R * 0.96;
  const rz = R * 0.98;
  const cy = ry * 0.95;

  // High-res sphere keeps seamless continuous spherical UVs (ZERO box-UV stair-stepped belly seam!)
  const bodyGeo = new THREE.SphereGeometry(1, 64, 48);
  bodyGeo.scale(rx, ry, rz);

  // Hand-rolled organic matte clay lumps + tight deep thumb-dimple behind the raised O-mouth!
  const pos = bodyGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const md = Math.hypot(x / (0.048 * scale), (y + ry * 0.095) / (0.048 * scale));
    if (z > 0 && md < 1.1) {
      const k = Math.pow(Math.max(0, 1 - md / 1.1), 1.45);
      z -= k * 0.062 * scale;
    }
    pos.setXYZ(i, x, y, z);
  }
  sculptClayGeo(bodyGeo, { amp: 0.023 * scale, freq: 4.9 / scale, seed: 11, flattenBottomY: -ry * 0.89 });

  const body = new THREE.Mesh(bodyGeo, yellowMat);
  body.position.y = cy;
  body.castShadow = true;
  body.receiveShadow = true;
  bodyWrap.add(body);

  // Softly blended, outward-splayed 3-petal clay crown tuft matching squish_01_front.png
  const crown = new THREE.Group();
  crown.position.set(0, cy + ry * 0.86, 0);
  const tuftBaseGeo = new THREE.SphereGeometry(0.105 * scale, 20, 14);
  tuftBaseGeo.scale(1.38, 0.56, 0.92);
  applyBoxUVs(tuftBaseGeo, 2.2 / scale);
  const tuftBase = new THREE.Mesh(tuftBaseGeo, yellowMat);
  tuftBase.position.y = 0.012 * scale;
  crown.add(tuftBase);

  const lobes = [
    { x: 0, y: 0.076 * scale, rz: 0.04, sx: 0.049 * scale, sy: 0.076 * scale, sz: 0.046 * scale },
    { x: -0.076 * scale, y: 0.05 * scale, rz: 0.62, sx: 0.04 * scale, sy: 0.062 * scale, sz: 0.04 * scale },
    { x: 0.074 * scale, y: 0.048 * scale, rz: -0.66, sx: 0.039 * scale, sy: 0.06 * scale, sz: 0.04 * scale },
  ];
  for (const lb of lobes) {
    const lGeo = new THREE.SphereGeometry(1, 18, 14);
    lGeo.scale(lb.sx, lb.sy, lb.sz);
    sculptClayGeo(lGeo, { amp: 0.003 * scale, freq: 14 / scale, seed: lb.x * 100 });
    applyBoxUVs(lGeo, 2.2 / scale);
    const lm = new THREE.Mesh(lGeo, yellowMat);
    lm.position.set(lb.x, lb.y, 0);
    lm.rotation.z = lb.rz;
    lm.castShadow = true;
    lm.receiveShadow = true;
    crown.add(lm);
  }
  bodyWrap.add(crown);

  // Plump matte cream clay eyes + large (~35% diameter) matte charcoal clay pupils matching squish_01_front.png!
  const eyeL = makeClayEye(whiteMat, blackMat, 0.08 * scale, 0.084 * scale, 0.03 * scale, 0.007 * scale, -0.003 * scale, 0.14);
  mountOnEllipsoid(eyeL, rx, ry, rz, cy, -0.37, 0.145, 0.002 * scale);
  const eyeR = makeClayEye(whiteMat, blackMat, 0.084 * scale, 0.087 * scale, 0.031 * scale, -0.006 * scale, -0.002 * scale, 0.14);
  mountOnEllipsoid(eyeR, rx, ry, rz, cy, 0.36, 0.175, 0.002 * scale);
  bodyWrap.add(eyeL, eyeR);

  // Chunky hand-rolled yellow clay 'O'-ring mouth with warm shadowed clay interior!
  const mouthGrp = new THREE.Group();
  const ringGeo = new THREE.TorusGeometry(0.034 * scale, 0.02 * scale, 16, 26);
  applyBoxUVs(ringGeo, 3.0 / scale);
  const ring = new THREE.Mesh(ringGeo, yellowMat);
  ring.castShadow = true;
  ring.receiveShadow = true;
  const cavity = new THREE.Mesh(new THREE.SphereGeometry(0.025 * scale, 14, 12), cavityMat);
  cavity.scale.z = 0.2;
  cavity.position.z = -0.017 * scale;
  mouthGrp.add(ring, cavity);
  mountOnEllipsoid(mouthGrp, rx, ry, rz, cy, 0, -0.1, 0.003 * scale);
  bodyWrap.add(mouthGrp);

  return { root, react, bodyWrap, eyeL, eyeR, mouthGrp, crown, radius: R };
}

// ---------------------------------------------------------------------------
// 2. SMOOSH — Upright Thin Hand-Flattened Terracotta Clay Disc + Soft 5-Finger Handprint + Flush Round Thumb-Poke Mouth
// Matched directly to smoosh_v2b_01_gold_reference.jpg, 03_three_quarter.png & 04_side_edge-on.png!
// ---------------------------------------------------------------------------
export function buildSmooshModel(matFn, scale = 1) {
  const root = new THREE.Group();
  const react = new THREE.Group();
  const bodyWrap = new THREE.Group();
  root.add(makeContactShadow(0.36 * scale, 0.2 * scale, 0.9));
  root.add(react);
  react.add(bodyWrap);

  const whiteMat = matFn(PALETTE.creamEye, { variant: "eye", repeat: [1.1, 1.1], normalScale: 0.24, roughness: 0.88 });
  const blackMat = matFn("#24201c", { variant: "smooth", normalScale: 0.2, roughness: 0.91, sheen: 0.04 });

  // Upright thin hand-squished clay pancake (~18.5% thickness-to-diameter, organic uneven rim & back face!)
  const R = 0.44 * scale;
  const halfT = 0.082 * scale;
  const tilt = new THREE.Group();
  tilt.position.y = R * 0.972;
  tilt.rotation.x = 0.0; // upright like smoosh_v2b_04_side_edge-on.png!
  bodyWrap.add(tilt);

  // Clean 5-finger right-hand anatomy matching smoosh_v2b_01_gold_reference.jpg:
  // ONE clean diagonally-angled thumb impression on left (~9:00) + Index, tallest Middle, Ring, stepped-down Pinky!
  const fingers = [
    { ax: -0.45, ay: -0.07, bx: -0.66, by: 0.14, r: 0.118, depth: 0.52 }, // Clean single diagonal THUMB pad
    { ax: -0.22, ay: 0.27, bx: -0.27, by: 0.72, r: 0.102, depth: 0.58 },  // Index finger
    { ax: -0.02, ay: 0.29, bx: -0.01, by: 0.84, r: 0.106, depth: 0.64 },  // Middle finger (tallest!)
    { ax: 0.17, ay: 0.28, bx: 0.22, by: 0.76, r: 0.102, depth: 0.58 },    // Ring finger
    { ax: 0.37, ay: 0.17, bx: 0.49, by: 0.49, r: 0.095, depth: 0.54 },    // Pinky finger (stepped down right!)
  ];

  const mouthCenterY = -0.34;
  const mouthRx = 0.178;
  const mouthRy = 0.168;

  const discMat = getSmooshHandprintMaterial({
    color: PALETTE.smoosh,
    fingers,
    mouthCenterY,
    mouthRx,
    mouthRy,
  });

  // High-resolution 160x128 hand-pressed disc with organic deckled rim, streak-free edge, and undulating back face!
  const discGeo = new THREE.SphereGeometry(1, 160, 128);
  const pos = discGeo.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  const colors = new Float32Array(pos.count * 3);
  const baseC = new THREE.Color("#ffffff");
  const grooveC = new THREE.Color("#c07d67");
  const cavityC = new THREE.Color("#8e3a26");

  const segDist = (px, py, ax, ay, bx, by) => {
    const dx = bx - ax;
    const dy = by - ay;
    const l2 = dx * dx + dy * dy || 1e-6;
    const t = clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1);
    return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
  };

  // Subtle organic irregular edge compression (no uniform extruded V-cuts in side view!)
  const rimNicks = [-2.68, -2.02, -1.25, -0.46, 0.42, 1.28, 2.18, 2.82];

  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i);
    const uy = pos.getY(i);
    const uz = pos.getZ(i);
    const ang = Math.atan2(uy, ux);
    const rad = Math.hypot(ux, uy);

    let nick = 0;
    for (let ni = 0; ni < rimNicks.length; ni++) {
      let da = ang - rimNicks[ni];
      da -= Math.PI * 2 * Math.round(da / (Math.PI * 2));
      if (Math.abs(da) < 0.05) {
        const amp = (ni % 2 === 0 ? 0.0055 : 0.0038) * (0.65 + 0.35 * Math.sin(uz * 6 + ni));
        nick += Math.exp(-(da * da) / 0.00032) * amp;
      }
    }
    const rimNoise =
      1 +
      0.011 * Math.sin(ang * 5 + 0.6) +
      0.008 * Math.cos(ang * 9 - 0.7) +
      0.004 * Math.sin(ang * 17 + 1.3) -
      nick;

    let x = ux * R * rimNoise;
    let y = uy * R * rimNoise;
    // Organic uneven hand-pressed slab thickness + subtle front/back clay undulation (matches smoosh_v2b_04_side_edge-on.png!)
    const localHalfT =
      halfT * (1 + 0.08 * Math.sin(ang * 3 + 0.5) + 0.05 * Math.cos(uy * 4.5 - ux * 3.2));
    let z = Math.sign(uz) * Math.pow(Math.abs(uz), 0.34) * localHalfT;

    // Flat resting foot at bottom so Smoosh stands solidly upright on the studio table
    if (y < -R * 0.968) y = -R * 0.968 + (y + R * 0.968) * 0.18;

    let handPress = 0;
    let interRidge = 0;
    let mouthDepth = 0;

    if (uz > 0.12) {
      // Soft palm hollow right behind the eyes
      const dp = Math.hypot((ux + 0.02) / 0.4, (uy - 0.02) / 0.3);
      if (dp < 1) {
        const s = 1 - dp * dp;
        handPress = Math.max(handPress, s * s * 0.14);
      }

      // Soft, gently dished 5-finger impressions (ZERO harsh canyon walls!)
      for (const f of fingers) {
        const d = segDist(ux, uy, f.ax, f.ay, f.bx, f.by);
        if (d < f.r) {
          const s = 1 - (d / f.r) ** 2;
          handPress = Math.max(handPress, s * s * f.depth);
        } else if (d < f.r * 1.42) {
          const rt = (d - f.r) / (f.r * 0.42);
          interRidge = Math.max(interRidge, Math.sin(rt * Math.PI) * 0.09);
        }
      }

      // Rounder, wider, flush thumb-poked 'O' mouth cavity (blends flush into face — NO puffy outer donut lip!)
      const my = uy - mouthCenterY;
      const wideBottom = 1 + clamp(-my * 1.1, 0, 1) * 0.08;
      const dm = Math.hypot(ux / (mouthRx * wideBottom), my / mouthRy);
      if (dm < 1.0) {
        const k = clamp((1.0 - dm) / 0.56, 0, 1);
        mouthDepth = k * k * (3 - 2 * k);
      }

      z -= handPress * halfT * 0.34;
      z += interRidge * halfT * 0.18;
      z -= mouthDepth * halfT * 1.48;
    } else if (uz < -0.12) {
      // Organic hand-pressed gentle back-face undulation (so side view never looks ruler-flat!)
      const backWave =
        Math.sin(ux * 3.8 + 0.4) * Math.cos(uy * 3.4 - 0.6) * 0.14 +
        Math.cos(uy * 6.2 + ux * 2.1) * 0.06;
      const bp = Math.hypot((ux - 0.06) / 0.58, (uy + 0.05) / 0.54);
      const backHollow = bp < 1 ? (1 - bp * bp) * (1 - bp * bp) * 0.2 : 0;
      z += (backHollow + backWave) * halfT * (1 - Math.max(0, rad - 0.72) * 2.2);
    }

    pos.setXYZ(i, x, y, z);

    // Pixel-aligned planar UV coordinates matching getSmooshHandprintMaterial()
    // Outer rim vertices clamp cleanly inside the un-grooved smooth clay margin (ZERO rim streaks!)
    const uvRad = Math.min(rad, 0.96);
    const uvScale = rad > 1e-4 ? uvRad / rad : 1;
    uvs[i * 2] = ux * uvScale * 0.46 + 0.5;
    uvs[i * 2 + 1] = uy * uvScale * 0.46 + 0.5;

    const c = baseC
      .clone()
      .lerp(grooveC, clamp(handPress * 0.18, 0, 1))
      .lerp(cavityC, clamp(mouthDepth * mouthDepth * 0.78, 0, 1));
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  discGeo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  discGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  discGeo.computeVertexNormals();

  const disc = new THREE.Mesh(discGeo, discMat);
  disc.castShadow = true;
  disc.receiveShadow = true;
  tilt.add(disc);

  // Two chunky closer-set warm-ivory clay button eyes + lively satin charcoal pupils
  for (const sx of [-1, 1]) {
    const eye = makeClayEye(whiteMat, blackMat, 0.088 * scale, 0.091 * scale, 0.024 * scale, -sx * 0.004 * scale, -0.002 * scale);
    eye.position.set(sx * 0.116 * scale, 0.03 * scale, halfT * 0.95);
    tilt.add(eye);
  }

  return { root, react, bodyWrap, tilt, radius: R };
}

// ---------------------------------------------------------------------------
// 3. PLINK — Smooth Satin Cobalt Clay Teardrop + Discrete Thumbprints + Soft Rounded Clay Smile (ZERO Side Beak!)
// Matched directly to plink_v2_01_front.png, 02_three_quarter.png & 03_side.png!
// ---------------------------------------------------------------------------
export function buildPlinkModel(matFn, scale = 1) {
  const root = new THREE.Group();
  const react = new THREE.Group();
  const bodyWrap = new THREE.Group();
  root.add(makeContactShadow(0.32 * scale, 0.3 * scale, 0.92));
  root.add(react);
  react.add(bodyWrap);

  // Tactile matte cobalt Plasticine with readable discrete oval thumbprint whorls (ZERO glossy plastic!)
  const blueMat = matFn(PALETTE.plink, { variant: "character", repeat: [1.35, 1.35], normalScale: 1.08, roughness: 0.87, sheen: 0.2 });
  const smileDarkMat = matFn("#122c58", { variant: "smooth", roughness: 0.98, sheen: 0 });
  const whiteMat = matFn(PALETTE.creamEye, { variant: "eye", repeat: [1.1, 1.1], normalScale: 0.24, roughness: 0.88 });
  const blackMat = matFn("#24201c", { variant: "smooth", normalScale: 0.2, roughness: 0.91, sheen: 0.04 });

  const H_DROP = 0.84 * scale;
  const R_BELLY = 0.278 * scale;

  // Sweep rightward (+X) AND gracefully backward (-Z) away from the face (matches plink_v2_01_front AND plink_v2_03_side.png!)
  const leanXAt = (t) => Math.pow(Math.max(0, (t - 0.4) / 0.6), 2.55) * 0.23 * scale;
  const leanZAt = (t) => -Math.pow(Math.max(0, (t - 0.34) / 0.66), 2.3) * 0.13 * scale;

  const spinePts = [];
  for (let i = 0; i <= 32; i++) {
    const t = i / 32;
    spinePts.push(new THREE.Vector3(leanXAt(t), t * H_DROP, leanZAt(t)));
  }
  const spineCurve = new THREE.CatmullRomCurve3(spinePts);

  const radiusAt = (t) => {
    const tc = clamp(t, 0, 1);
    const th = Math.acos(clamp(1 - 2 * tc * 0.958, -1, 1));
    const bell = R_BELLY * 1.38 * Math.sin(th) * Math.pow(Math.max(0.0001, Math.cos(th * 0.5)), 1.42);
    return Math.max(0.0012, bell);
  };

  // Keep buildVariableClayTube's continuous seamless cylindrical UVs (ZERO box-UV stair-stepped seams!)
  const bodyGeo = buildVariableClayTube(spineCurve, 96, 76, (t) => radiusAt(t), 1.55 / scale, {
    capStart: false,
    capEnd: false,
    endDomeR: radiusAt(1.0),
    tangentEndDome: true,
  });

  // Soft recessed crescent smile bed hugging the rounded cheek contour (ZERO side-profile beak or diagonal cheek pinch!)
  const pos = bodyGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const t = clamp(y / H_DROP, 0, 1);
    const cx = leanXAt(t);
    const cz = leanZAt(t);
    const dx = x - cx;
    const dz = z - cz;
    const rHor = Math.hypot(dx, dz) || 1;
    const az = Math.atan2(dx, dz);

    if (dz > 0.05 * scale && t < 0.52) {
      if (az > -0.4 && az < 0.48) {
        const u = (az + 0.4) / 0.88;
        const endFade = Math.pow(Math.sin(u * Math.PI), 0.95);
        const smileT = 0.295 - Math.sin(u * Math.PI) * 0.036 + (u - 0.5) * 0.036;
        const dt = (t - smileT) / 0.024;
        if (Math.abs(dt) < 1.6) {
          const indent = Math.exp(-dt * dt * 2.2) * endFade * 0.018 * scale;
          x -= (dx / rHor) * indent;
          z -= (dz / rHor) * indent;
        }
      }
    }
    pos.setXYZ(i, x, y, z);
  }

  // Organic hand-rolled clay lumpiness + grounded flat resting foot under gravity
  sculptClayGeo(bodyGeo, { amp: 0.009 * scale, freq: 5.2 / scale, seed: 33, flattenBottomY: 0.032 * scale });
  bodyGeo.computeVertexNormals();

  const body = new THREE.Mesh(bodyGeo, blueMat);
  body.castShadow = true;
  body.receiveShadow = true;
  bodyWrap.add(body);

  // Softly wrapped flush-hugging U-shaped clay smile lips (barely breaks the round cheek curve in plink_side.png!)
  const buildSmileArc = (tOffset, radLift, maxThick, mat, cast = true) => {
    const pts = [];
    const steps = 22;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const az = -0.34 + u * 0.74;
      const st = 0.295 - Math.sin(u * Math.PI) * 0.036 + (u - 0.5) * 0.036 + tOffset;
      const sr = radiusAt(st) + radLift;
      const scx = leanXAt(st);
      const scz = leanZAt(st);
      pts.push(new THREE.Vector3(scx + Math.sin(az) * sr, st * H_DROP, scz + Math.cos(az) * sr));
    }
    const geo = buildVariableClayTube(
      new THREE.CatmullRomCurve3(pts),
      28,
      14,
      (u) => Math.max(0.002 * scale, maxThick * Math.pow(Math.sin(u * Math.PI), 0.7)),
      1.6 / scale,
      { capStart: true, capEnd: true }
    );
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = true;
    return m;
  };

  // Recessed dark smile slit + flush-wrapped rounded clay upper & lower lips (ZERO jutting horizontal flaps in side profile!)
  const smileCrease = buildSmileArc(0.0, -0.015 * scale, 0.011 * scale, smileDarkMat, false);
  const upperLip = buildSmileArc(0.017, -0.0095 * scale, 0.011 * scale, blueMat, true);
  const lowerLip = buildSmileArc(-0.02, -0.0075 * scale, 0.014 * scale, blueMat, true);
  bodyWrap.add(smileCrease, upperLip, lowerLip);

  const mountOnDrop = (feat, t, azim, lift = -0.005 * scale) => {
    const y = t * H_DROP;
    const r = radiusAt(t);
    const cx = leanXAt(t);
    const cz = leanZAt(t);
    const dr = (radiusAt(Math.min(0.99, t + 0.02)) - radiusAt(Math.max(0.01, t - 0.02))) / (0.04 * H_DROP);
    const sa = Math.sin(azim);
    const ca = Math.cos(azim);
    const px = cx + r * sa;
    const pz = cz + r * ca;
    const n = new THREE.Vector3(sa, -dr, ca).normalize();
    feat.position.set(px + n.x * lift, y + n.y * lift, pz + n.z * lift);
    feat.lookAt(px + n.x * (lift + 1), y + n.y * (lift + 1), pz + n.z * (lift + 1));
  };

  // SIGNATURE ASYMMETRIC FLUSH-CURVED CLAY WAFER EYES + MATTE CHARCOAL PUPIL DISCS (100% proud & unclipped!)
  const eyeL = makeClayEye(whiteMat, blackMat, 0.106 * scale, 0.11 * scale, 0.038 * scale, 0.011 * scale, 0.002 * scale, 0.08);
  mountOnDrop(eyeL, 0.47, -0.31, 0.009 * scale);
  const eyeR = makeClayEye(whiteMat, blackMat, 0.056 * scale, 0.06 * scale, 0.02 * scale, -0.004 * scale, 0.002 * scale, 0.05);
  mountOnDrop(eyeR, 0.445, 0.44, 0.008 * scale);
  bodyWrap.add(eyeL, eyeR);

  return { root, react, bodyWrap, radius: 0.3 * scale };
}

// ---------------------------------------------------------------------------
// 4. STRETCH — Sleek Spring-Coiled Green Clay Noodle + Prominent Thumbprints + Relaxed S-Neck + Matte Clay Eyes
// ---------------------------------------------------------------------------
export function buildStretchModel(matFn, scale = 1) {
  const root = new THREE.Group();
  const react = new THREE.Group();
  const bodyWrap = new THREE.Group();
  root.add(makeContactShadow(0.32 * scale, 0.3 * scale, 0.92));
  root.add(react);
  react.add(bodyWrap);

  const greenMat = matFn(PALETTE.stretch, { variant: "character", repeat: [1.35, 1.35], normalScale: 1.15, roughness: 0.86, sheen: 0.2 });
  const mouthDarkMat = matFn("#274417", { variant: "smooth", roughness: 0.98, sheen: 0 });
  const whiteMat = matFn(PALETTE.creamEye, { variant: "eye", repeat: [1.1, 1.1], normalScale: 0.24, roughness: 0.88 });
  const blackMat = matFn("#24201c", { variant: "smooth", normalScale: 0.2, roughness: 0.91, sheen: 0.04 });

  // Sleeker coil tube + slightly taller pitch so crisp shadowed air-gaps separate the 3 spring coils (stretch_v3_01_front_coiled.png!)
  const coilR = 0.074 * scale;
  const pitch = 0.168 * scale;
  const pts = [];

  pts.push(new THREE.Vector3(0.21 * scale, 0.064 * scale, -0.02 * scale));
  pts.push(new THREE.Vector3(0.145 * scale, 0.068 * scale, -0.1 * scale));
  pts.push(new THREE.Vector3(0.0 * scale, 0.074 * scale, -0.14 * scale));
  pts.push(new THREE.Vector3(-0.13 * scale, coilR * 0.98, -0.072 * scale));

  const totalTurns = 2.62;
  const steps = 152;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const turn = u * totalTurns;
    const ang = Math.PI - turn * Math.PI * 2;
    const rad = (0.144 - u * 0.012) * scale;
    const y = coilR * 0.98 + u * totalTurns * pitch;
    pts.push(new THREE.Vector3(Math.cos(ang) * rad, y, Math.sin(ang) * rad));
  }

  // Relaxed, smooth open S-curve neck rising gracefully out of top coil into tilted head (ZERO sharp chin pinch!)
  const lastP = pts[pts.length - 1];
  const neckPts = [
    new THREE.Vector3(lastP.x - 0.03 * scale, lastP.y + 0.075 * scale, lastP.z + 0.035 * scale),
    new THREE.Vector3(-0.12 * scale, lastP.y + 0.16 * scale, 0.02 * scale),
    new THREE.Vector3(-0.085 * scale, lastP.y + 0.245 * scale, 0.032 * scale),
    new THREE.Vector3(-0.025 * scale, lastP.y + 0.315 * scale, 0.042 * scale),
    new THREE.Vector3(0.025 * scale, lastP.y + 0.355 * scale, 0.048 * scale),
  ];
  for (const np of neckPts) pts.push(np);

  const curve = new THREE.CatmullRomCurve3(pts);
  const headR = 0.126 * scale;
  const headCrownH = 0.13 * scale;
  const tailR = 0.06 * scale;
  const headBlendH = 0.25 * scale;

  const radiusFn = (_t, distFromStart, distFromEnd) => {
    if (distFromStart < 0.16 * scale) {
      const s = distFromStart / (0.16 * scale);
      return tailR + (coilR - tailR) * (s * s * (3 - 2 * s));
    }
    if (distFromEnd >= headBlendH) {
      return coilR;
    }
    const u = clamp(distFromEnd / headBlendH, 0, 1);
    return coilR + (headR - coilR) * 0.5 * (1 + Math.cos(u * Math.PI));
  };

  // Continuous seamless cylindrical UVs along the coiled rope + NO flattenBottomY clamp (kills bottom-coil horizontal band!)
  const bodyGeo = buildVariableClayTube(curve, 260, 28, radiusFn, 1.55 / scale, {
    capStart: false,
    capEnd: false,
    startDomeR: tailR,
    endDomeR: headR,
    endDomeH: headCrownH,
  });
  sculptClayGeo(bodyGeo, { amp: 0.004 * scale, freq: 11 / scale, seed: 55 });
  const bodyMesh = new THREE.Mesh(bodyGeo, greenMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodyWrap.add(bodyMesh);

  // Mount Stretch's eyes + cute tiny recessed 'o' mouth cleanly on the gently tilted round head!
  const headCenter = curve.getPointAt(1.0);
  const head = new THREE.Group();
  head.position.copy(headCenter);
  head.rotation.z = -0.14; // playful curious head tilt matching stretch_v3_01_front_coiled.png!
  bodyWrap.add(head);

  const hrx = headR;
  const hry = headCrownH;
  const hrz = headR;

  const eyeL = makeClayEye(whiteMat, blackMat, 0.048 * scale, 0.052 * scale, 0.019 * scale, 0.004 * scale, 0);
  mountOnEllipsoid(eyeL, hrx, hry, hrz, 0, -0.38, 0.18, 0.005 * scale);
  const eyeR = makeClayEye(whiteMat, blackMat, 0.048 * scale, 0.052 * scale, 0.019 * scale, -0.004 * scale, 0);
  mountOnEllipsoid(eyeR, hrx, hry, hrz, 0, 0.42, 0.14, 0.005 * scale);
  head.add(eyeL, eyeR);

  const mouthGrp = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.019 * scale, 0.0085 * scale, 12, 20), greenMat);
  const hole = new THREE.Mesh(new THREE.SphereGeometry(0.015 * scale, 12, 10), mouthDarkMat);
  hole.scale.z = 0.25;
  hole.position.z = -0.005 * scale;
  mouthGrp.add(ring, hole);
  mountOnEllipsoid(mouthGrp, hrx, hry, hrz, 0, 0.02, -0.18, 0.004 * scale);
  head.add(mouthGrp);

  return { root, react, bodyWrap, head, radius: 0.31 * scale };
}

// ---------------------------------------------------------------------------
// Living autonomous + interactive herd controller
// ---------------------------------------------------------------------------
export function setupCharacters({ root, matFn, groundAt, onInteraction }) {
  const chars = [];
  const grabbables = [];
  const crumbs = [];

  const crumbMats = {
    plink: matFn(PALETTE.plink, { variant: "clay" }),
    squish: matFn(PALETTE.squish, { variant: "clay" }),
  };
  const crumbGeo = new THREE.SphereGeometry(0.04, 10, 8);
  for (let i = 0; i < 20; i++) {
    const m = new THREE.Mesh(crumbGeo, crumbMats.plink);
    m.visible = false;
    m.castShadow = true;
    root.add(m);
    crumbs.push({ mesh: m, life: 0, v: new THREE.Vector3(), maxLife: 1.4 });
  }

  function spawnCrumbs(pos, kind = "plink", count = 6) {
    let spawned = 0;
    for (const c of crumbs) {
      if (c.life > 0) continue;
      c.mesh.material = crumbMats[kind] || crumbMats.plink;
      c.mesh.visible = true;
      c.mesh.position.set(pos.x + (Math.random() - 0.5) * 0.16, pos.y + 0.12, pos.z + (Math.random() - 0.5) * 0.16);
      c.v.set((Math.random() - 0.5) * 2.1, 1.5 + Math.random() * 1.4, (Math.random() - 0.5) * 2.1);
      c.life = c.maxLife;
      spawned++;
      if (spawned >= count) break;
    }
  }

  function makeInteractiveCharacter(id, name, model, home, opts) {
    const g = model.root;
    g.position.set(home.x, groundAt(home.x, home.z), home.z);
    g.rotation.y = opts.yaw ?? 0;
    root.add(g);

    const state = {
      id,
      name,
      g,
      react: model.react,
      bodyWrap: model.bodyWrap,
      home: { x: home.x, z: home.z },
      target: { x: home.x, z: home.z },
      yaw: opts.yaw ?? 0,
      radius: model.radius,
      sy: new Spring(250, 11, 1),
      hopY: new Spring(190, 12, 0),
      tilt: new Spring(180, 11, 0),
      held: false,
      holdTarget: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      wanderTimer: 2.0 + Math.random() * 2.5,
      phase: Math.random() * 10,
    };

    g.userData.onPoke = () => {
      opts.onPoke(state);
      onInteraction?.(`${name} squished! Tap the YouTube badge above ${name} to watch!`);
    };
    g.userData.onHover = (on) => {
      if (state.sy.settled) state.sy.target = on ? 1.07 : 1.0;
    };

    const tmpP = new THREE.Vector3();
    grabbables.push({
      pick(ray) {
        if (!g.visible) return null;
        tmpP.set(g.position.x, g.position.y + 0.36, g.position.z);
        const d = ray.distanceToPoint(tmpP);
        if (d > state.radius * 1.55) return null;
        return { distance: ray.origin.distanceTo(tmpP) };
      },
      grab() {
        state.held = true;
        state.holdTarget.copy(g.position).setY(g.position.y + 0.55);
        state.sy.snap(1.18);
        playPop({ pitch: opts.pitch ?? 1.0 });
        onInteraction?.(`Picked up ${name}`);
        return {
          move(pt) {
            const lim = H * 0.78;
            state.holdTarget.set(
              clamp(pt.x, -lim, lim),
              Math.max(pt.y + 0.22, groundAt(pt.x, pt.z) + 0.35),
              clamp(pt.z, -lim, lim)
            );
          },
          release() {
            state.held = false;
            state.sy.value = 0.54;
            state.sy.velocity = 0;
            state.hopY.value = Math.max(0, g.position.y - groundAt(g.position.x, g.position.z));
            state.hopY.velocity = -2.2;
            playThump({ pitch: opts.pitch ?? 1 });
          },
        };
      },
    });

    chars.push({ state, opts });
    return state;
  }

  const squishModel = buildSquishModel(matFn, 1.05);
  makeInteractiveCharacter("squish", "Squish", squishModel, CHARACTER_HOMES.squish, {
    yaw: 0.25,
    pitch: 1.05,
    wanderRadius: 1.1,
    speed: 0.85,
    pinY: 0.84,
    pinColor: "#e6b822",
    onPoke(s) {
      s.sy.value = 0.44;
      s.sy.velocity = 0;
      s.hopY.kick(4.8);
      playSquish({ pitch: 1.05 });
      playBoing({ pitch: 1.15 });
      spawnCrumbs(s.g.position, "squish", 4);
    },
    animate(s, t, dt) {
      const sp = Math.hypot(s.vel.x, s.vel.z);
      if (sp > 0.05) {
        s.bodyWrap.rotation.x += sp * dt * 1.3;
        s.bodyWrap.position.y = Math.abs(Math.sin(t * 7)) * 0.05;
      } else {
        s.bodyWrap.rotation.x *= Math.exp(-7 * dt);
        s.bodyWrap.position.y = Math.abs(Math.sin(t * 2.2 + s.phase)) * 0.032;
      }
    },
  });

  const smooshModel = buildSmooshModel(matFn, 1.02);
  makeInteractiveCharacter("smoosh", "Smoosh", smooshModel, CHARACTER_HOMES.smoosh, {
    yaw: 0.56,
    pitch: 0.78,
    wanderRadius: 1.0,
    speed: 0.45,
    pinY: 0.78,
    pinColor: "#bc5840",
    onPoke(s) {
      s.sy.value = 0.44;
      s.sy.velocity = 0;
      s.tilt.kick(7.2);
      playSplat({ pitch: 0.85 });
    },
    animate(s, t) {
      smooshModel.tilt.rotation.z = Math.sin(t * 1.7 + s.phase) * 0.05 + s.tilt.value * 0.09;
    },
  });

  const plinkModel = buildPlinkModel(matFn, 1.02);
  makeInteractiveCharacter("plink", "Plink", plinkModel, CHARACTER_HOMES.plink, {
    yaw: 0.35,
    pitch: 1.25,
    wanderRadius: 1.15,
    speed: 1.15,
    pinY: 0.9,
    pinColor: "#3a7bc8",
    onPoke(s) {
      s.sy.value = 0.48;
      s.sy.velocity = 0;
      s.hopY.kick(6.4);
      playPlink({ pitch: 1.1 + Math.random() * 0.22 });
      playPop({ pitch: 1.3 });
      spawnCrumbs(s.g.position, "plink", 7);
    },
    animate(s, t) {
      const b = Math.abs(Math.sin(t * 3.8 + s.phase));
      s.bodyWrap.position.y = b * 0.08;
      s.bodyWrap.rotation.z = Math.sin(t * 3.8 + s.phase) * 0.065;
    },
  });

  const stretchModel = buildStretchModel(matFn, 1.02);
  makeInteractiveCharacter("stretch", "Stretch", stretchModel, CHARACTER_HOMES.stretch, {
    yaw: -0.38,
    pitch: 0.95,
    wanderRadius: 0.95,
    speed: 0.6,
    pinY: 0.98,
    pinColor: "#579848",
    onPoke(s) {
      s.sy.value = 1.65;
      s.sy.velocity = 0;
      s.hopY.kick(2.0);
      playStretch({ pitch: 1.0 });
    },
    animate(s, t) {
      stretchModel.head.rotation.y = Math.sin(t * 1.5 + s.phase) * 0.22;
      stretchModel.head.rotation.z = Math.sin(t * 1.1 + s.phase) * 0.05;
    },
  });

  function update(t, dt, worldReady) {
    for (const c of crumbs) {
      if (c.life <= 0) continue;
      c.life -= dt;
      c.v.y -= 9.5 * dt;
      c.mesh.position.addScaledVector(c.v, dt);
      const gy = groundAt(c.mesh.position.x, c.mesh.position.z) + 0.03;
      if (c.mesh.position.y < gy) {
        c.mesh.position.y = gy;
        c.v.y *= -0.35;
        c.v.x *= 0.65;
        c.v.z *= 0.65;
      }
      c.mesh.scale.setScalar(Math.max(0.001, c.life / c.maxLife));
      if (c.life <= 0) c.mesh.visible = false;
    }

    if (!worldReady) return;

    for (const { state: s, opts } of chars) {
      s.sy.update(dt);
      s.hopY.update(dt);
      s.tilt.update(dt);

      if (s.held) {
        s.g.position.lerp(s.holdTarget, 1 - Math.exp(-18 * dt));
        s.react.rotation.z = Math.sin(t * 9) * 0.14;
      } else {
        s.react.rotation.z *= Math.exp(-8 * dt);
        s.wanderTimer -= dt;
        if (s.wanderTimer <= 0) {
          s.wanderTimer = 3.0 + Math.random() * 3.5;
          const ang = Math.random() * Math.PI * 2;
          const r = Math.random() * opts.wanderRadius;
          s.target.x = s.home.x + Math.cos(ang) * r;
          s.target.z = s.home.z + Math.sin(ang) * r;
        }
        const dx = s.target.x - s.g.position.x;
        const dz = s.target.z - s.g.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.08) {
          const v = Math.min(opts.speed, dist * 1.6);
          s.vel.set((dx / dist) * v, 0, (dz / dist) * v);
          s.g.position.x += s.vel.x * dt;
          s.g.position.z += s.vel.z * dt;
          const targetYaw = Math.atan2(dx, dz);
          let diff = targetYaw - s.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          s.yaw += diff * Math.min(1, dt * 6);
          s.g.rotation.y = s.yaw;
        } else {
          s.vel.set(0, 0, 0);
        }

        const gy = groundAt(s.g.position.x, s.g.position.z);
        s.g.position.y = gy + Math.max(0, s.hopY.value);
        if (s.hopY.value < 0) s.hopY.snap(0);
      }

      const sy = clamp(s.sy.value, 0.36, 1.9);
      const sxz = 1 / Math.sqrt(sy);
      s.react.scale.set(sxz, sy, sxz);
      opts.animate(s, t, dt);
    }
  }

  function reset() {
    for (const { state: s, opts } of chars) {
      s.g.position.set(s.home.x, groundAt(s.home.x, s.home.z), s.home.z);
      s.target.x = s.home.x;
      s.target.z = s.home.z;
      s.yaw = opts.yaw ?? 0;
      s.g.rotation.y = s.yaw;
      s.sy.snap(1);
      s.hopY.snap(0);
      s.tilt.snap(0);
    }
  }

  return {
    objects: chars.map((c) => c.state.g),
    anchors: chars.map(({ state: s, opts }) => ({
      id: s.id,
      name: s.name,
      obj: s.g,
      pinY: opts.pinY,
      color: opts.pinColor,
      isHeld: () => s.held,
    })),
    grabbables,
    update,
    reset,
  };
}
