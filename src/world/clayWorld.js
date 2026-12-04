// Round 2 Clay World diorama + Yarn-World-grade "Squish & Roll Out" / "Squish Back" weave physics.
// Matches GOLD_REFERENCE_panorama.jpg: clean ribbon paths, fixed Plink/Squish/Smoosh/Stretch homes,
// dense 13-tree Wiggly Forest, bench+shovel Squish Yard, sculpted Pond bank, zero stray cloud shadows.
import * as THREE from "three";
import { clayMaterial, sculptClayGeo, applyBoxUVs, makeContactShadow } from "./clayMaterial.js";
import { Spring } from "./spring.js";
import { buildSquishModel, buildVariableClayTube, setupCharacters } from "./characters.js";
import { PALETTE, LOCATIONS, H, ROLL, S } from "./layout.js";
import { playSquish, playSplat, playBoing, playPop, playWhoosh, playFlute, playPlink, playHappyChime } from "./sound.js";

const NB = 96;
const TAU = Math.PI * 2;
const FLOOR_Y = -0.78;
const MAT_TOP = 0.1;
const MAT_R = 1.94;
const STREAK_N = 44;

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (x) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

function springOut(t, w = 15, z = 0.42) {
  if (t <= 0) return 0;
  const wd = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + ((z * w) / wd) * Math.sin(wd * t));
}

const sE = (gx, gz) => {
  const a = gx * gx;
  const b = gz * gz;
  return Math.pow(a * a * a * a + b * b * b * b, 0.125);
};

const E0 = 1 - ROLL / H;

function tableHeight(x, z) {
  // Hand-smoothed clay table with gentle sculpted dunes & natural Play-Doh surface relief
  const wave =
    Math.sin(x * 0.42 + 0.3) * Math.cos(z * 0.38 - 0.2) * 0.13 +
    Math.sin((x - z) * 0.78) * 0.048 +
    Math.cos(x * 0.26 - z * 0.3) * 0.072;
  const fade = 1 - smooth((sE(x / H, z / H) - 0.55) / 0.35);
  const dPond = Math.hypot(x - LOCATIONS.thePond.x, z - LOCATIONS.thePond.z);
  const pondDip = (1 - smooth((dPond - 0.95) / 0.65)) * 0.06;
  return 0.08 + wave * fade - pondDip;
}

function surfPoint(x, z, out) {
  const gx = x / H;
  const gz = z / H;
  const e = sE(gx, gz);
  if (e <= E0) return out.set(x, tableHeight(x, z), z);
  const k = E0 / e;
  const px = x * k;
  const pz = z * k;
  const h0 = tableHeight(px, pz);
  const th = Math.min(1, (e - E0) / (1 - E0)) * Math.PI * 0.52;
  const ax = Math.sign(gx) * Math.abs(gx) ** 8;
  const az = Math.sign(gz) * Math.abs(gz) ** 8;
  const l = Math.hypot(ax, az) || 1;
  return out.set(px + (ax / l) * ROLL * Math.sin(th), h0 - ROLL + ROLL * Math.cos(th), pz + (az / l) * ROLL * Math.sin(th));
}

function revealGlsl(halfSize) {
  return /* glsl */ `
#define CLAY_NB ${NB}
#define CLAY_H ${halfSize.toFixed(5)}
uniform float uReveal[ CLAY_NB ];
varying vec2 vClayXZ;

float clayMargin( vec2 xz ) {
  vec2 q = xz / CLAY_H;
  vec2 q2 = q * q;
  vec2 q4 = q2 * q2;
  vec2 q8 = q4 * q4;
  float a = pow( q8.x + q8.y + 1e-12, 0.125 ) * CLAY_H;
  float ang = atan( xz.y, xz.x );
  float t = ( ang / 6.2831853 + 0.5 ) * float( CLAY_NB );
  float sc = 0.055 * abs( sin( ang * 38.0 ) );
  int i0 = min( int( floor( t ) ), CLAY_NB - 1 );
  float fr = t - float( i0 );
  int i1 = i0 + 1;
  if ( i1 >= CLAY_NB ) i1 = 0;
  return mix( uReveal[ i0 ], uReveal[ i1 ], fr ) + sc - a;
}
`;
}

function createRevealPatch(halfSize, uniforms) {
  const common = revealGlsl(halfSize);
  const colorPatch = (shader) => {
    shader.uniforms.uReveal = uniforms.uReveal;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${common}`)
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvClayXZ = ( modelMatrix * vec4( transformed, 1.0 ) ).xz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${common}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
{
  float clayD = clayMargin( vClayXZ );
  if ( clayD < 0.0 ) discard;
  float edge = 1.0 - smoothstep( 0.0, 0.13, clayD );
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.99, 0.9, 0.62 ), 0.5 * edge );
}`
      );
  };
  const depthPatch = (shader) => {
    shader.uniforms.uReveal = uniforms.uReveal;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${common}`)
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvClayXZ = ( modelMatrix * vec4( transformed, 1.0 ) ).xz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${common}`)
      .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif ( clayMargin( vClayXZ ) < 0.0 ) discard;");
  };
  const depthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depthMaterial.onBeforeCompile = depthPatch;
  return { colorPatch, depthMaterial };
}

// Build a flattened hand-rolled clay ribbon path lying flush on the clay table (no blunt CAD pipes!)
function buildRibbonGeo(curve, segs, halfW, height, groundAt) {
  const pts = curve.getSpacedPoints(segs);
  const cols = 7;
  const pos = [];
  const uvs = [];
  const idx = [];
  const tan = new THREE.Vector3();

  for (let i = 0; i <= segs; i++) {
    const p = pts[i];
    const pPrev = pts[Math.max(0, i - 1)];
    const pNext = pts[Math.min(segs, i + 1)];
    tan.subVectors(pNext, pPrev);
    tan.y = 0;
    if (tan.lengthSq() < 1e-8) tan.set(1, 0, 0);
    tan.normalize();
    const nx = -tan.z;
    const nz = tan.x;
    const endTaper = Math.min(1, Math.min(i / 1.8, (segs - i) / 1.8));
    const w = halfW * (0.95 + 0.06 * Math.sin(i * 0.7)) * (0.82 + 0.18 * endTaper);

    for (let j = 0; j < cols; j++) {
      const s = (j / (cols - 1)) * 2 - 1; // -1..1
      const wx = p.x + nx * s * w;
      const wz = p.z + nz * s * w;
      const arch = Math.sqrt(Math.max(0, 1 - s * s));
      const wy = groundAt(wx, wz) + height * arch;
      pos.push(wx, wy, wz);
      uvs.push(i * 0.16, j / (cols - 1));
    }
  }
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < cols - 1; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const c = (i + 1) * cols + j;
      const d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function buildClayWorld(scene, { onStateChange, onInteraction, onSelect, startOpen = false } = {}) {
  const root = new THREE.Group();
  scene.add(root);

  const revealArray = new Float32Array(NB);
  const binA = new Float32Array(NB);
  for (let i = 0; i < NB; i++) binA[i] = (i / NB - 0.5) * TAU;
  const revealUniforms = { uReveal: { value: revealArray } };
  const patch = createRevealPatch(H, revealUniforms);

  const matFn = (color, opts = {}) => clayMaterial({ color, ...opts });
  const groundMat = (color, opts = {}) => {
    const m = clayMaterial({ color, ...opts });
    m.onBeforeCompile = patch.colorPatch;
    m.customProgramCacheKey = () => "clay_reveal_v3";
    return m;
  };

  const groundAt = (x, z) => tableHeight(x, z);

  // ---- 1. Sculpted Play-Doh Table Island + Rim Piping ----
  const groundGroup = new THREE.Group();
  root.add(groundGroup);

  const SEG = 128;
  const planeGeo = new THREE.PlaneGeometry(H * 2, H * 2, SEG, SEG);
  planeGeo.rotateX(-Math.PI * 0.5);
  const pos = planeGeo.attributes.position;
  const vTmp = new THREE.Vector3();
  const tableColors = new Float32Array(pos.count * 3);
  const warmLight = new THREE.Color("#ffffff");
  const warmShade = new THREE.Color("#e8d6b8");
  for (let i = 0; i < pos.count; i++) {
    surfPoint(pos.getX(i), pos.getZ(i), vTmp);
    pos.setXYZ(i, vTmp.x, vTmp.y, vTmp.z);
    // Subtle hand-kneaded clay tonal mottling across the diorama board (zero flat CG plastic look!)
    const mottle =
      0.5 +
      0.28 * Math.sin(vTmp.x * 0.65 + 0.4) * Math.cos(vTmp.z * 0.55 - 0.3) +
      0.22 * Math.sin((vTmp.x + vTmp.z) * 1.15);
    const tc = warmShade.clone().lerp(warmLight, clamp01(mottle));
    tableColors[i * 3] = tc.r;
    tableColors[i * 3 + 1] = tc.g;
    tableColors[i * 3 + 2] = tc.b;
  }
  planeGeo.setAttribute("color", new THREE.BufferAttribute(tableColors, 3));
  planeGeo.computeVertexNormals();

  const tableMat = groundMat(PALETTE.clayBg, { variant: "ground", repeat: [4.0, 4.0], normalScale: 1.15, roughness: 0.92 });
  tableMat.vertexColors = true;
  const tableMesh = new THREE.Mesh(planeGeo, tableMat);
  tableMesh.receiveShadow = true;
  tableMesh.castShadow = true;
  tableMesh.customDepthMaterial = patch.depthMaterial;
  groundGroup.add(tableMesh);

  // Thicker hand-rolled warm clay piping trim around table edge so miniature board pops cleanly off the studio table!
  {
    const rimPts = [];
    const sg = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.25);
    for (let k = 0; k < 128; k++) {
      const a = (k / 128) * TAU;
      const rx = E0 * 0.992 * H * sg(Math.cos(a));
      const rz = E0 * 0.992 * H * sg(Math.sin(a));
      rimPts.push(new THREE.Vector3(rx, groundAt(rx, rz) + 0.032, rz));
    }
    const rimMesh = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimPts, true), 160, 0.088, 10, true),
      groundMat("#c59567", { variant: "clay", repeat: [26, 1], normalScale: 0.55 })
    );
    rimMesh.castShadow = true;
    rimMesh.receiveShadow = true;
    rimMesh.customDepthMaterial = patch.depthMaterial;
    groundGroup.add(rimMesh);
  }

  // ---- Central Meeting Circle & Flattened Organic Brown Clay Ribbons ----
  const pathMat = groundMat(PALETTE.pathBrown, { variant: "clay", repeat: [2, 1], normalScale: 0.48 });
  const padMat = groundMat("#d2b388", { variant: "clay", repeat: [2, 2], normalScale: 0.46 });

  // Ring road around center (wide generous loop cleanly framing Squish's Dome & Plink's Teardrop with ZERO clipping!)
  const RING_RX = S(3.92);
  const RING_RZ = S(3.26);
  const ringPts = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * TAU;
    const wob = 1 + 0.012 * Math.sin(a * 5);
    ringPts.push(new THREE.Vector3(Math.cos(a) * RING_RX * wob, 0, LOCATIONS.center.z + Math.sin(a) * RING_RZ * wob));
  }
  const ringRoad = new THREE.Mesh(buildRibbonGeo(new THREE.CatmullRomCurve3(ringPts, true), 96, 0.17, 0.072, groundAt), pathMat);
  ringRoad.receiveShadow = true;
  ringRoad.castShadow = true;
  ringRoad.customDepthMaterial = patch.depthMaterial;
  groundGroup.add(ringRoad);

  const addClayRibbon = (pts, halfW = 0.15, height = 0.068, { capEnd = false } = {}) => {
    const vecs = pts.map(([x, z]) => new THREE.Vector3(x, 0, z));
    const curve = new THREE.CatmullRomCurve3(vecs);
    const mesh = new THREE.Mesh(buildRibbonGeo(curve, Math.max(24, Math.round(curve.getLength() * 8)), halfW, height, groundAt), pathMat);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    mesh.customDepthMaterial = patch.depthMaterial;
    groundGroup.add(mesh);
    if (capEnd) {
      const end = vecs[vecs.length - 1];
      const capGeo = new THREE.SphereGeometry(halfW * 0.96, 14, 10);
      capGeo.scale(1, (height / halfW) * 1.05, 1);
      const cap = new THREE.Mesh(capGeo, pathMat);
      cap.position.set(end.x, groundAt(end.x, end.z) + height * 0.15, end.z);
      cap.castShadow = true;
      cap.receiveShadow = true;
      cap.customDepthMaterial = patch.depthMaterial;
      groundGroup.add(cap);
    }
  };

  // Single clean continuous straight N & S spokes reaching cleanly INTO Rainbow Hill & stopping neatly AT Smoosh's Flat rim!
  addClayRibbon([
    [0, LOCATIONS.center.z - 1.02],
    [0, LOCATIONS.center.z - RING_RZ],
    [0, LOCATIONS.rainbowHill.z + 0.55],
  ]);
  addClayRibbon(
    [
      [0, LOCATIONS.center.z + 1.02],
      [0, LOCATIONS.center.z + RING_RZ],
      [0, LOCATIONS.smooshFlat.z - 1.66],
    ],
    0.155,
    0.064
  );

  // Remaining 4 inner wagon-wheel spokes terminating cleanly AT the ring road
  const addInnerSpoke = (angleDeg) => {
    const rad = (angleDeg * Math.PI) / 180;
    const ca = Math.cos(rad);
    const sa = Math.sin(rad);
    const sx = LOCATIONS.center.x + ca * 1.02;
    const sz = LOCATIONS.center.z + sa * 1.02;
    const ex = LOCATIONS.center.x + ca * RING_RX;
    const ez = LOCATIONS.center.z + sa * RING_RZ;
    addClayRibbon([[sx, sz], [(sx + ex) * 0.5, (sz + ez) * 0.5], [ex, ez]]);
  };
  addInnerSpoke(-176); // West spoke (well SOUTH of Squish's Dome!)
  addInnerSpoke(-4);   // East spoke (well SOUTH of Plink's Teardrop!)
  addInnerSpoke(140);  // SW spoke
  addInnerSpoke(40);   // SE spoke

  // Outer destination branches reach cleanly INTO every landmark edge with rounded clay end caps!
  const addOuterBranch = (tx, tz, height = 0.072) => {
    const dx = tx - LOCATIONS.center.x;
    const dz = tz - LOCATIONS.center.z;
    const ang = Math.atan2(dz / RING_RZ, dx / RING_RX);
    const sx = LOCATIONS.center.x + Math.cos(ang) * RING_RX;
    const sz = LOCATIONS.center.z + Math.sin(ang) * RING_RZ;
    const l = Math.hypot(tx - sx, tz - sz) || 1;
    const mx = (sx + tx) * 0.5 + (-(tz - sz) / l) * 0.08;
    const mz = (sz + tz) * 0.5 + ((tx - sx) / l) * 0.08;
    addClayRibbon([[sx, sz], [mx, mz], [tx, tz]], 0.155, height, { capEnd: true });
  };
  addOuterBranch(LOCATIONS.wigglyForest.x + 0.85, LOCATIONS.wigglyForest.z + 0.95);
  addOuterBranch(LOCATIONS.squishYard.x - 0.82, LOCATIONS.squishYard.z + 0.78, 0.088);
  addOuterBranch(LOCATIONS.smooshSlab.x + 1.05, LOCATIONS.smooshSlab.z + 0.05);
  addOuterBranch(LOCATIONS.bounceField.x + 0.85, LOCATIONS.bounceField.z - 0.55);
  addOuterBranch(LOCATIONS.thePond.x - 1.32, LOCATIONS.thePond.z - 0.58);

  // Single clean threshold path into Stretch's Tower front-left door (zero tower-wall clipping!)
  addClayRibbon(
    [
      [LOCATIONS.center.x + Math.cos(0.48) * RING_RX, LOCATIONS.center.z + Math.sin(0.48) * RING_RZ],
      [LOCATIONS.stretchTower.x - 0.75, LOCATIONS.stretchTower.z + 0.58],
      [LOCATIONS.stretchTower.x - 0.25, LOCATIONS.stretchTower.z + 0.72],
    ],
    0.15,
    0.068
  );

  // Sweeping organic S-curve STRETCH'S TRAIL looping cleanly INSIDE the right clay border with a rounded clay curl end!
  addClayRibbon(
    [
      [LOCATIONS.center.x + Math.cos(-0.34) * RING_RX, LOCATIONS.center.z + Math.sin(-0.34) * RING_RZ],
      [S(5.1), S(-1.35)],
      [S(6.35), S(-1.55)],
      [S(6.75), S(-0.68)],
      [S(5.82), S(0.06)],
      [S(6.85), S(0.82)],
      [S(6.12), S(1.55)],
      [S(6.72), S(2.22)],
    ],
    0.155,
    0.072,
    { capEnd: true }
  );

  // Raised Central Meeting Circle pad sitting cleanly ON TOP of the hub
  const centerPadGeo = new THREE.CylinderGeometry(1.06, 1.16, 0.14, 36);
  sculptClayGeo(centerPadGeo, { amp: 0.014, freq: 5, seed: 3 });
  applyBoxUVs(centerPadGeo, 1.3);
  const centerPad = new THREE.Mesh(centerPadGeo, padMat);
  centerPad.position.set(LOCATIONS.center.x, groundAt(LOCATIONS.center.x, LOCATIONS.center.z) + 0.055, LOCATIONS.center.z);
  centerPad.receiveShadow = true;
  centerPad.castShadow = true;
  centerPad.customDepthMaterial = patch.depthMaterial;
  groundGroup.add(centerPad);

  // ---- 2. World Objects Group ----
  const worldGroup = new THREE.Group();
  root.add(worldGroup);

  const revealables = [];
  const pokeAnimations = [];
  const registerReveal = (obj, stage = "prop", rhoOverride) => {
    const p = obj.position;
    const rho = rhoOverride ?? sE(p.x / H, p.z / H) * H;
    revealables.push({
      obj,
      stage,
      homePos: p.clone(),
      homeScale: obj.scale.clone(),
      rho,
      phase: 0,
      pt: 0,
      dur: 0.65,
      arc: 0.9,
    });
    return obj;
  };

  const makeSquishable = (obj, sfxFn = playPop, label, spotId = null, popY = 1.2) => {
    const spr = new Spring(250, 12, 1);
    const base = obj.scale.clone();
    pokeAnimations.push({ obj, spr, base });
    obj.userData.onPoke = () => {
      spr.value = 0.62;
      spr.velocity = 0;
      sfxFn?.({ pitch: 0.92 + Math.random() * 0.22 });
      if (label) onInteraction?.(label);
      if (spotId) {
        const wp = new THREE.Vector3();
        obj.getWorldPosition(wp);
        wp.y += popY;
        onSelect?.({ id: spotId, worldPos: wp });
      }
    };
    obj.userData.onHover = (on) => {
      if (spr.settled) spr.target = on ? 1.05 : 1.0;
    };
    return obj;
  };

  makeSquishable(centerPad, playPop, "Meeting Circle!", "center", 0.45);

  // ---- 3. RAINBOW HILL (Unified solid sculpted 3D clay half-dome with CRISP 1024px matte rainbow bands!) ----
  const rainbowGroup = new THREE.Group();
  rainbowGroup.position.set(LOCATIONS.rainbowHill.x, groundAt(LOCATIONS.rainbowHill.x, LOCATIONS.rainbowHill.z) - 0.05, LOCATIONS.rainbowHill.z);
  rainbowGroup.add(makeContactShadow(3.15, 1.95, 0.72));
  worldGroup.add(rainbowGroup);

  const hillR = 2.86;
  const hillH = 2.62;
  const hillD = 1.62;
  const hillGeo = new THREE.SphereGeometry(1, 96, 54, 0, TAU, 0, Math.PI * 0.52);
  const hPos = hillGeo.attributes.position;
  const hUV = new Float32Array(hPos.count * 2);
  for (let i = 0; i < hPos.count; i++) {
    const ux = hPos.getX(i);
    const uy = hPos.getY(i);
    const uz = hPos.getZ(i);
    let x = ux * hillR;
    let y = uy * hillH;
    let z = uz * hillD;
    // Subtle soft rolled-clay ridge swell along each of the 6 concentric rainbow arches
    const rNorm = Math.hypot(ux, uy);
    const bandF = (clamp01(1 - rNorm) * 6.0) % 1;
    const gentleRoll = Math.sin(bandF * Math.PI) * 0.032;
    const len = Math.hypot(x, y, z) || 1;
    x += (x / len) * gentleRoll;
    y += (y / len) * gentleRoll;
    z += (z / len) * gentleRoll;
    hPos.setXYZ(i, x, Math.max(-0.04, y), z);
    // Planar front-facing UV mapping directly to 1024x1024 crisp concentric rainbow canvas!
    hUV[i * 2] = ux * 0.49 + 0.5;
    hUV[i * 2 + 1] = uy * 0.96;
  }
  hillGeo.setAttribute("uv", new THREE.BufferAttribute(hUV, 2));
  sculptClayGeo(hillGeo, { amp: 0.02, freq: 3.0, seed: 7 });
  hillGeo.computeVertexNormals();

  // Paint razor-crisp, evenly proportioned 6-band rainbow arcs with soft organic hand-rolled clay edges!
  const rbCanvas = document.createElement("canvas");
  rbCanvas.width = 1024;
  rbCanvas.height = 1024;
  const rctx = rbCanvas.getContext("2d");
  rctx.fillStyle = PALETTE.rainbow[0];
  rctx.fillRect(0, 0, 1024, 1024);
  const cx = 512;
  const cy = 1024;
  const maxRad = 512;
  // Draw from outer Red (idx=0) inward to a fuller semicircular Purple base arch (idx=5)!
  const bandOuterFracs = [1.0, 0.85, 0.7, 0.55, 0.4, 0.26];
  PALETTE.rainbow.forEach((hex, idx) => {
    const outerFrac = bandOuterFracs[idx];
    const rad = outerFrac * maxRad;
    rctx.beginPath();
    for (let s = 0; s <= 180; s++) {
      const a = Math.PI + (s / 180) * Math.PI;
      const wob = 1 + 0.008 * Math.sin(a * 7 + idx * 1.9) + 0.004 * Math.cos(a * 13 - idx);
      const px = cx + Math.cos(a) * rad * wob;
      const py = cy + Math.sin(a) * rad * 1.96 * wob;
      if (s === 0) rctx.moveTo(px, py);
      else rctx.lineTo(px, py);
    }
    rctx.closePath();
    rctx.fillStyle = hex;
    rctx.fill();
    // Soft subtle clay-roll crease shadow line along the junction between adjacent colors
    if (idx > 0) {
      rctx.strokeStyle = "rgba(45, 32, 22, 0.14)";
      rctx.lineWidth = 6;
      rctx.stroke();
    }
  });
  const rbTex = new THREE.CanvasTexture(rbCanvas);
  rbTex.colorSpace = THREE.SRGBColorSpace;
  rbTex.anisotropy = 8;

  const hillBaseMat = matFn("#ffffff", { variant: "clay", repeat: [1.5, 1.5], normalScale: 0.62, roughness: 0.88 });
  hillBaseMat.map = rbTex;
  const hillMesh = new THREE.Mesh(hillGeo, hillBaseMat);
  hillMesh.castShadow = true;
  hillMesh.receiveShadow = true;
  const hillSpr = new Spring(260, 12, 1);
  pokeAnimations.push({ obj: hillMesh, spr: hillSpr, base: new THREE.Vector3(1, 1, 1) });
  hillMesh.userData.onPoke = () => {
    hillSpr.value = 0.86;
    hillSpr.velocity = 0;
    playPlink({ pitch: 1.05 });
    onInteraction?.("Rainbow Hill chimes!");
    spawnHillBall();
    const wp = new THREE.Vector3();
    rainbowGroup.getWorldPosition(wp);
    wp.y += 2.35;
    onSelect?.({ id: "rainbowHill", worldPos: wp });
  };
  rainbowGroup.add(hillMesh);
  registerReveal(rainbowGroup, "hill");

  const hillBall = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 14), matFn(PALETTE.squish, { variant: "clay" }));
  hillBall.visible = false;
  hillBall.castShadow = true;
  worldGroup.add(hillBall);
  let hillBallAnim = { active: false, t: 0 };
  function spawnHillBall() {
    if (hillBallAnim.active) return;
    hillBallAnim = { active: true, t: 0 };
    hillBall.visible = true;
  }

  // ---- 4. SQUISH'S DOME (Clean 2 eye holes + 1 open round doorway, NO sad frown!) ----
  const squishHome = new THREE.Group();
  squishHome.position.set(LOCATIONS.squishDome.x, groundAt(LOCATIONS.squishDome.x, LOCATIONS.squishDome.z), LOCATIONS.squishDome.z);
  squishHome.add(makeContactShadow(1.02, 1.0, 0.72));
  worldGroup.add(squishHome);

  const sqYellow = matFn(PALETTE.squish, { variant: "clay", repeat: [1, 1], normalScale: 0.48 });
  const darkHole = matFn("#2a1d06", { variant: "smooth", roughness: 0.98, sheen: 0 });
  const domeGeo = new THREE.SphereGeometry(0.9, 44, 28, 0, TAU, 0, Math.PI * 0.54);
  domeGeo.scale(1.06, 1.06, 1.0);
  // Sculpt gentle recessed sockets where the 2 eyes & 1 raised round mouth doorway sit!
  const dPos = domeGeo.attributes.position;
  for (let i = 0; i < dPos.count; i++) {
    let x = dPos.getX(i);
    let y = dPos.getY(i);
    let z = dPos.getZ(i);
    if (z > 0.35) {
      for (const sx of [-0.3, 0.3]) {
        const de = Math.hypot((x - sx) / 0.14, (y - 0.54) / 0.15);
        if (de < 1) z -= (1 - de * de) * 0.12;
      }
      const dm = Math.hypot(x / 0.21, (y - 0.26) / 0.22);
      if (dm < 1) z -= (1 - dm * dm) * 0.18;
    }
    dPos.setXYZ(i, x, y, z);
  }
  sculptClayGeo(domeGeo, { amp: 0.015, freq: 5.5, seed: 14 });
  applyBoxUVs(domeGeo, 1.1);
  const domeMesh = new THREE.Mesh(domeGeo, sqYellow);
  domeMesh.castShadow = true;
  domeMesh.receiveShadow = true;
  squishHome.add(domeMesh);

  // Deeply recessed sculpted clay eye windows & arched doorway (thick rounded clay bezels + deep dark interiors!)
  for (const sx of [-0.3, 0.3]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.044, 14, 24), sqYellow);
    rim.scale.set(0.92, 1.08, 0.92);
    rim.position.set(sx, 0.54, 0.695);
    rim.rotation.y = sx * 0.42;
    rim.castShadow = true;
    rim.receiveShadow = true;
    const eyeSock = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.088, 0.14, 20), darkHole);
    eyeSock.rotation.x = Math.PI * 0.5;
    eyeSock.rotation.z = -sx * 0.42;
    eyeSock.position.set(sx, 0.54, 0.64);
    squishHome.add(rim, eyeSock);
  }
  const doorRim = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.056, 14, 26), sqYellow);
  doorRim.scale.set(0.95, 1.06, 0.92);
  doorRim.position.set(0, 0.275, 0.75);
  doorRim.castShadow = true;
  doorRim.receiveShadow = true;
  const sqDoor = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.175, 0.18, 22), darkHole);
  sqDoor.rotation.x = Math.PI * 0.5;
  sqDoor.position.set(0, 0.275, 0.68);
  squishHome.add(doorRim, sqDoor);

  for (const [x, rz, sy] of [[0, 0, 1.25], [-0.11, 0.44, 0.95], [0.11, -0.44, 0.95]]) {
    const p = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.06 * sy, 6, 12), sqYellow);
    p.position.set(x, 0.96, 0);
    p.rotation.z = rz;
    p.castShadow = true;
    squishHome.add(p);
  }

  // Cute little hand-pinched yellow clay welcome mat neatly in front of Squish's Dome
  const welcomeGeo = new THREE.SphereGeometry(0.24, 18, 12);
  welcomeGeo.scale(1.15, 0.18, 0.85);
  sculptClayGeo(welcomeGeo, { amp: 0.008, freq: 9, seed: 18 });
  const welcomeMat = new THREE.Mesh(welcomeGeo, sqYellow);
  welcomeMat.position.set(0, 0.02, 1.08);
  welcomeMat.receiveShadow = true;
  welcomeMat.castShadow = true;
  squishHome.add(welcomeMat);

  // Small green clay tree standing cleanly to the left of Squish's Dome with clear daylight separation!
  const sideTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.09, 0.48, 12), matFn(PALETTE.woodDark));
  sideTrunk.position.set(-1.32, 0.24, -0.18);
  sideTrunk.castShadow = true;
  const sideLeafGeo = new THREE.SphereGeometry(0.25, 20, 16);
  sculptClayGeo(sideLeafGeo, { amp: 0.014, freq: 8, seed: 22 });
  applyBoxUVs(sideLeafGeo, 2.0);
  const sideLeaf = new THREE.Mesh(sideLeafGeo, matFn(PALETTE.stretch));
  sideLeaf.position.set(-1.32, 0.58, -0.18);
  sideLeaf.castShadow = true;
  squishHome.add(sideTrunk, sideLeaf);

  makeSquishable(squishHome, playSquish, "Knocked on Squish's Dome!", "squishDome", 1.25);
  registerReveal(squishHome, "home");

  // ---- 5. PLINK'S TEARDROP HOUSE (FIXED fat-bottom teardrop + genuine curly spiral roof + 2 visible cross-mullion windows!) ----
  const plinkHome = new THREE.Group();
  plinkHome.position.set(LOCATIONS.plinkTeardrop.x, groundAt(LOCATIONS.plinkTeardrop.x, LOCATIONS.plinkTeardrop.z), LOCATIONS.plinkTeardrop.z);
  plinkHome.add(makeContactShadow(0.95, 0.95, 0.72));
  worldGroup.add(plinkHome);

  const plBlue = matFn(PALETTE.plink, { variant: "clay", repeat: [1, 1], normalScale: 0.48 });
  const PH = 2.05;
  const PMAX_R = 0.8;
  const plRadiusAt = (t) => {
    if (t <= 0.001 || t >= 0.999) return 0.01;
    const baseRound = Math.pow(Math.sin(Math.min(1, t / 0.34) * Math.PI * 0.5), 0.72);
    const topTaper = Math.pow(1 - t, 1.05);
    return Math.max(0.03, PMAX_R * 1.38 * baseRound * topTaper);
  };
  const plLeanX = (t) => Math.pow(t, 2.1) * 0.34;

  const plPts = [];
  for (let i = 0; i <= 36; i++) {
    const t = i / 36;
    plPts.push(new THREE.Vector2(plRadiusAt(t), t * PH));
  }
  const plGeo = new THREE.LatheGeometry(plPts, 44, Math.PI, Math.PI * 2);
  const plPos = plGeo.attributes.position;
  for (let i = 0; i < plPos.count; i++) {
    const y = plPos.getY(i);
    const t = clamp01(y / PH);
    plPos.setX(i, plPos.getX(i) + plLeanX(t));
  }
  sculptClayGeo(plGeo, { amp: 0.014, freq: 5, seed: 29, flattenBottomY: 0.02 });
  applyBoxUVs(plGeo, 1.0);
  const plBody = new THREE.Mesh(plGeo, plBlue);
  plBody.castShadow = true;
  plBody.receiveShadow = true;
  plinkHome.add(plBody);

  // Open graceful storybook clay spiral swirl leaning right (NOT a closed 'O' loop!)
  const curlPts = [];
  for (let i = 0; i <= 32; i++) {
    const u = i / 32;
    const ang = -Math.PI * 0.48 + u * Math.PI * 1.25;
    const rad = 0.27 * (1 - u * 0.42);
    curlPts.push(new THREE.Vector3(0.32 + Math.cos(ang) * rad + u * 0.12, PH - 0.16 + (1 + Math.sin(ang)) * rad * 0.92, 0));
  }
  const curlGeo = buildVariableClayTube(
    new THREE.CatmullRomCurve3(curlPts),
    48,
    18,
    (u) => 0.135 * (1 - u * 0.56),
    1.8,
    { capStart: false, capEnd: false, endDomeR: 0.058 }
  );
  const curlMesh = new THREE.Mesh(curlGeo, plBlue);
  curlMesh.castShadow = true;
  curlMesh.receiveShadow = true;
  plinkHome.add(curlMesh);

  // Arched brown doorway + hinged door that opens on poke
  const doorFrame = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.25, 8, 14), matFn(PALETTE.woodDark));
  doorFrame.scale.set(1, 1, 0.38);
  doorFrame.position.set(-0.18, 0.26, 0.72);
  doorFrame.rotation.y = -0.22;
  const plDoorBack = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.22, 6, 12), matFn("#1b263b", { variant: "smooth" }));
  plDoorBack.scale.set(1, 1, 0.2);
  plDoorBack.position.set(-0.18, 0.25, 0.72);
  plDoorBack.rotation.y = -0.22;
  const plDoorHinge = new THREE.Group();
  plDoorHinge.position.set(-0.34, 0.24, 0.76);
  plDoorHinge.rotation.y = -0.22;
  const doorPanel = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.22, 8, 14), matFn(PALETTE.woodTan));
  doorPanel.scale.set(1, 1, 0.35);
  doorPanel.position.set(0.16, 0, 0);
  const doorKnob = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), matFn(PALETTE.goldKnob));
  doorKnob.position.set(0.25, -0.02, 0.055);
  plDoorHinge.add(doorPanel, doorKnob);
  plinkHome.add(doorFrame, plDoorBack, plDoorHinge);

  // 2 prominent cross-mullion round windows seated cleanly on Plink's Teardrop surface!
  const glowPaneMat = matFn("#ffe4a0", { variant: "smooth", emissive: "#ffb84a", emissiveIntensity: 0.42, roughness: 0.4 });
  const frameBrownMat = matFn(PALETTE.woodDark, { variant: "clay" });
  const mountPlinkWindow = (t, azim, r) => {
    const y = t * PH;
    const rad = plRadiusAt(t);
    const cx = plLeanX(t);
    const dr = (plRadiusAt(Math.min(0.99, t + 0.02)) - plRadiusAt(Math.max(0.01, t - 0.02))) / (0.04 * PH);
    const sa = Math.sin(azim);
    const ca = Math.cos(azim);
    const n = new THREE.Vector3(sa, -dr, ca).normalize();
    const wg = new THREE.Group();
    wg.position.set(cx + rad * sa + n.x * 0.03, y + n.y * 0.03, rad * ca + n.z * 0.03);
    wg.lookAt(wg.position.x + n.x, wg.position.y + n.y, wg.position.z + n.z);
    const frame = new THREE.Mesh(new THREE.TorusGeometry(r, 0.042, 12, 22), frameBrownMat);
    const glass = new THREE.Mesh(new THREE.CircleGeometry(r * 0.92, 18), glowPaneMat);
    const barH = new THREE.Mesh(new THREE.BoxGeometry(r * 1.85, 0.034, 0.048), frameBrownMat);
    const barV = new THREE.Mesh(new THREE.BoxGeometry(0.034, r * 1.85, 0.048), frameBrownMat);
    wg.add(frame, glass, barH, barV);
    plinkHome.add(wg);
  };
  mountPlinkWindow(0.56, -0.14, 0.18); // Upper large round cross-mullion window
  mountPlinkWindow(0.32, 0.48, 0.15);  // Lower-right round cross-mullion window

  const plDoorSpring = new Spring(140, 10, 0);
  const plHomeSpr = new Spring(250, 12, 1);
  pokeAnimations.push({ obj: plinkHome, spr: plHomeSpr, base: new THREE.Vector3(1, 1, 1) });
  plinkHome.userData.onPoke = () => {
    plHomeSpr.value = 0.68;
    plHomeSpr.velocity = 0;
    plDoorSpring.target = plDoorSpring.target > 0.5 ? 0 : 1.05;
    playPlink({ pitch: 1.05 });
    onInteraction?.("Plink's Teardrop door popped open!");
    const wp = new THREE.Vector3();
    plinkHome.getWorldPosition(wp);
    wp.y += 1.9;
    onSelect?.({ id: "plinkTeardrop", worldPos: wp });
  };
  plinkHome.userData.onHover = (on) => {
    if (plHomeSpr.settled) plHomeSpr.target = on ? 1.05 : 1.0;
  };
  registerReveal(plinkHome, "home");

  // ---- 6. SMOOSH'S SLAB (Two distinct plump stacked clay pancakes with pinched waist crease!) ----
  const smooshHome = new THREE.Group();
  smooshHome.position.set(LOCATIONS.smooshSlab.x, groundAt(LOCATIONS.smooshSlab.x, LOCATIONS.smooshSlab.z), LOCATIONS.smooshSlab.z);
  smooshHome.rotation.y = 0.48;
  smooshHome.add(makeContactShadow(1.22, 1.22, 0.72));
  worldGroup.add(smooshHome);

  const smRed = matFn(PALETTE.smoosh, { variant: "clay", repeat: [1, 1], normalScale: 0.48 });
  const makePancakeLayer = (r, h, y, seed) => {
    // Rounded cushion pancake (flattened sphere with flat top/bottom) so stacked double-pancake silhouette reads unmistakably!
    const g = new THREE.SphereGeometry(1, 44, 24);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const ux = p.getX(i);
      const uy = p.getY(i);
      const uz = p.getZ(i);
      const radial = Math.hypot(ux, uz);
      const flatY = Math.sign(uy) * Math.pow(Math.abs(uy), 0.38) * (h * 0.5);
      p.setXYZ(i, ux * r * (1 + 0.015 * Math.sin(Math.atan2(uz, ux) * 7)), flatY, uz * r);
    }
    sculptClayGeo(g, { amp: 0.015, freq: 4.5, seed });
    applyBoxUVs(g, 1.0);
    const m = new THREE.Mesh(g, smRed);
    m.position.y = y;
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };
  smooshHome.add(makePancakeLayer(1.16, 0.34, 0.16, 12));
  smooshHome.add(makePancakeLayer(1.12, 0.34, 0.46, 28));

  const slatMat = matFn("#7c4b27", { variant: "clay", normalScale: 0.62 });
  const smDoorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.54, 0.1), matFn("#5e361a", { variant: "clay" }));
  smDoorFrame.position.set(0, 0.28, 1.06);
  smDoorFrame.castShadow = true;
  smooshHome.add(smDoorFrame);
  const smDoorGroup = new THREE.Group();
  smDoorGroup.position.set(0, 0.27, 1.09);
  for (let s = -2; s <= 2; s++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.48, 0.1), slatMat);
    slat.position.x = s * 0.095;
    slat.castShadow = true;
    slat.receiveShadow = true;
    smDoorGroup.add(slat);
  }
  const smKnob = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), matFn(PALETTE.goldKnob));
  smKnob.position.set(0.15, 0, 0.065);
  smDoorGroup.add(smKnob);
  smooshHome.add(smDoorGroup);

  for (let i = 0; i < 5; i++) {
    const stGeo = new THREE.CylinderGeometry(0.16 - i * 0.01, 0.17 - i * 0.01, 0.055, 16);
    sculptClayGeo(stGeo, { amp: 0.008, freq: 12, seed: i + 5 });
    const stone = new THREE.Mesh(stGeo, smRed);
    stone.position.set(Math.sin(i * 0.85) * 0.22, 0.025, 1.38 + i * 0.32);
    stone.receiveShadow = true;
    stone.castShadow = true;
    smooshHome.add(stone);
  }
  makeSquishable(smooshHome, playSplat, "Smoosh's Slab jiggles!", "smooshSlab", 0.95);
  registerReveal(smooshHome, "home");

  // ---- 7. STRETCH'S COIL TOWER (Tapered 10-coil green pagoda + polka-dot cap + thick curly vines) ----
  const stretchHome = new THREE.Group();
  stretchHome.position.set(LOCATIONS.stretchTower.x, groundAt(LOCATIONS.stretchTower.x, LOCATIONS.stretchTower.z), LOCATIONS.stretchTower.z);
  stretchHome.rotation.y = -0.35;
  stretchHome.add(makeContactShadow(0.92, 0.92, 0.72));
  worldGroup.add(stretchHome);

  const stGreen = matFn(PALETTE.stretch, { variant: "clay", repeat: [1, 1], normalScale: 0.52 });
  const rings = 11;
  for (let i = 0; i < rings; i++) {
    const t = i / (rings - 1);
    const R = 0.72 - t * 0.3; // taller tapered conical pagoda silhouette matching GOLD_REFERENCE_panorama.jpg!
    const rGeo = new THREE.TorusGeometry(R, 0.095, 12, 28);
    sculptClayGeo(rGeo, { amp: 0.009, freq: 9, seed: i + 1 });
    applyBoxUVs(rGeo, 1.3);
    const ring = new THREE.Mesh(rGeo, stGreen);
    ring.rotation.x = Math.PI * 0.5;
    ring.position.y = 0.09 + i * 0.155;
    ring.castShadow = true;
    ring.receiveShadow = true;
    stretchHome.add(ring);
  }
  const stCapGeo = new THREE.SphereGeometry(0.52, 28, 18, 0, TAU, 0, Math.PI * 0.55);
  stCapGeo.scale(1.06, 0.82, 1.06);
  sculptClayGeo(stCapGeo, { amp: 0.014, freq: 7, seed: 41 });
  applyBoxUVs(stCapGeo, 1.4);
  const stCap = new THREE.Mesh(stCapGeo, stGreen);
  stCap.position.y = 1.66;
  stCap.castShadow = true;
  stretchHome.add(stCap);

  const dotMat = matFn(PALETTE.squish, { variant: "smooth" });
  for (let d = 0; d < 10; d++) {
    const a = (d / 10) * TAU;
    const rad = d % 2 === 0 ? 0.34 : 0.2;
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), dotMat);
    dot.position.set(Math.cos(a) * rad, d % 2 === 0 ? 1.86 : 2.02, Math.sin(a) * rad);
    stretchHome.add(dot);
  }

  // Clean unobstructed arched brown wooden/clay doorway nestled into Stretch's Tower base (ZERO green lump!)
  const stDoorFrame = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.22, 8, 14), matFn(PALETTE.woodDark, { variant: "clay" }));
  stDoorFrame.scale.set(1, 1, 0.34);
  stDoorFrame.position.set(0, 0.24, 0.74);
  const stDoorPanel = new THREE.Mesh(new THREE.CapsuleGeometry(0.155, 0.19, 8, 14), matFn(PALETTE.woodTan, { variant: "clay" }));
  stDoorPanel.scale.set(1, 1, 0.32);
  stDoorPanel.position.set(0, 0.23, 0.79);
  const stKnob = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), matFn(PALETTE.goldKnob));
  stKnob.position.set(0.085, 0.22, 0.845);
  stretchHome.add(stDoorFrame, stDoorPanel, stKnob);

  // Soft curling clay ground tendrils wrapping organically around base of Stretch's Tower
  for (const [sx, sz, h] of [[-1, 0.28, 0.44], [1, 0.26, 0.4], [-0.88, -0.32, 0.38], [0.88, -0.32, 0.34]]) {
    const pts = [
      new THREE.Vector3(sx * 0.66, 0.08, sz),
      new THREE.Vector3(sx * 0.92, 0.12, sz * 1.08),
      new THREE.Vector3(sx * 1.05, h * 0.75, sz * 1.08),
      new THREE.Vector3(sx * 0.96, h, sz * 1.02),
      new THREE.Vector3(sx * 0.86, h * 0.85, sz * 1.02),
    ];
    const vineGeo = buildVariableClayTube(new THREE.CatmullRomCurve3(pts), 28, 12, (u) => 0.058 * (1 - u * 0.45), 2.0);
    const vine = new THREE.Mesh(vineGeo, stGreen);
    vine.castShadow = true;
    stretchHome.add(vine);
  }

  makeSquishable(stretchHome, playFlute, "Stretch's Coil Tower springs!", "stretchTower", 2.0);
  registerReveal(stretchHome, "home");

  // ---- 8. WIGGLY FOREST (14 dense, chunky swirled clay lollipop & puff trees with sturdy flared clay trunks!) ----
  const trunkMat = matFn(PALETTE.woodDark, { variant: "clay", normalScale: 0.54 });
  const treeColors = ["#5aa844", "#f4ce36", "#f28828", "#eb6a66", "#4da252", "#ec829c"];
  const forestOffsets = [
    [-1.85, -1.45, 1.06, false],
    [-0.65, -1.52, 1.18, true],
    [0.58, -1.38, 1.06, false],
    [1.68, -0.95, 1.08, true],
    [-2.05, -0.35, 1.04, true],
    [-0.95, -0.42, 1.14, false],
    [0.22, -0.32, 1.1, true],
    [1.32, -0.15, 1.0, false],
    [-1.72, 0.72, 1.02, false],
    [-0.58, 0.82, 1.14, true],
    [0.55, 0.82, 1.06, true],
    [1.62, 0.75, 0.98, false],
    [-1.15, -1.05, 0.94, true],
    [0.05, -0.98, 0.96, true],
    [-2.18, 0.22, 0.92, true],
    [1.08, -1.12, 0.94, true],
  ];
  forestOffsets.forEach(([ox, oz, sc, lollipop], idx) => {
    const tx = LOCATIONS.wigglyForest.x + ox;
    const tz = LOCATIONS.wigglyForest.z + oz;
    const tree = new THREE.Group();
    tree.position.set(tx, groundAt(tx, tz), tz);
    // Sturdy tapered clay trunk + flared hand-pressed base collar + soft ground contact AO!
    tree.add(makeContactShadow(0.28 * sc, 0.28 * sc, 0.62));
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.088 * sc, 0.148 * sc, 0.84 * sc, 12), trunkMat);
    trunk.position.y = 0.4 * sc;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    const baseCollar = new THREE.Mesh(new THREE.SphereGeometry(0.185 * sc, 12, 10), trunkMat);
    baseCollar.scale.set(1, 0.36, 1);
    baseCollar.position.y = 0.03 * sc;
    baseCollar.castShadow = true;
    tree.add(trunk, baseCollar);

    const col = treeColors[idx % treeColors.length];
    const canopyMat = matFn(col, { variant: "clay", normalScale: 0.56 });
    if (lollipop) {
      const spPts = [];
      for (let k = 0; k <= 54; k++) {
        const u = k / 54;
        const a = u * TAU * 2.25;
        const r = (0.04 + u * 0.34) * sc;
        spPts.push(new THREE.Vector3(Math.cos(a) * r, 1.02 * sc + Math.sin(a) * r, 0));
      }
      // Thick chunky hand-rolled clay-rope spiral coiled in 3D with recessed dark core so spiral shadows POP!
      const coil = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spPts), 76, 0.105 * sc, 12, false), canopyMat);
      coil.castShadow = true;
      coil.receiveShadow = true;
      const darkBack = new THREE.Color(col).multiplyScalar(0.58);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * sc, 0.32 * sc, 0.06 * sc, 20), matFn(`#${darkBack.getHexString()}`, { variant: "smooth" }));
      core.rotation.x = Math.PI * 0.5;
      core.position.set(0, 1.02 * sc, -0.04 * sc);
      tree.add(coil, core);
    } else {
      const puffGeo = new THREE.SphereGeometry(0.41 * sc, 20, 16);
      sculptClayGeo(puffGeo, { amp: 0.022 * sc, freq: 7 / sc, seed: idx + 12 });
      applyBoxUVs(puffGeo, 1.8 / sc);
      const puff = new THREE.Mesh(puffGeo, canopyMat);
      puff.position.y = 1.0 * sc;
      puff.castShadow = true;
      puff.receiveShadow = true;
      tree.add(puff);
    }
    worldGroup.add(tree);
    makeSquishable(tree, playPop, "Wiggly Forest rustles!", "wigglyForest", 1.35 * sc);
    registerReveal(tree, "tree");
  });

  // ---- 9. SQUISH YARD (Raised sculpted clay pad + chunky readable park bench, stump & clay tools!) ----
  const yardGroup = new THREE.Group();
  yardGroup.position.set(LOCATIONS.squishYard.x, groundAt(LOCATIONS.squishYard.x, LOCATIONS.squishYard.z), LOCATIONS.squishYard.z);
  yardGroup.add(makeContactShadow(1.65, 1.56, 0.6));
  worldGroup.add(yardGroup);

  const yardPadGeo = new THREE.SphereGeometry(1, 40, 20);
  const ypPos = yardPadGeo.attributes.position;
  for (let i = 0; i < ypPos.count; i++) {
    const ux = ypPos.getX(i);
    const uy = ypPos.getY(i);
    const uz = ypPos.getZ(i);
    ypPos.setXYZ(i, ux * 1.56, Math.sign(uy) * Math.pow(Math.abs(uy), 0.34) * 0.085, uz * 1.48);
  }
  sculptClayGeo(yardPadGeo, { amp: 0.015, freq: 4.5, seed: 62 });
  applyBoxUVs(yardPadGeo, 1.1);
  const yardPad = new THREE.Mesh(yardPadGeo, matFn("#d5ba92", { variant: "clay", normalScale: 0.52 }));
  yardPad.position.y = 0.04;
  yardPad.castShadow = true;
  yardPad.receiveShadow = true;
  yardGroup.add(yardPad);

  const benchMat = matFn(PALETTE.woodTan, { variant: "clay", normalScale: 0.56 });
  const benchDark = matFn(PALETTE.woodDark, { variant: "clay", normalScale: 0.56 });
  const yardProps = new THREE.Group();
  yardProps.scale.setScalar(1.18);
  yardProps.position.y = 0.06;
  // Unmistakable miniature clay park bench: open daylight gap under seat + separated backrest plank on two rear posts!
  const seatGeo = new THREE.BoxGeometry(1.16, 0.1, 0.36, 6, 2, 4);
  sculptClayGeo(seatGeo, { amp: 0.008, freq: 8, seed: 64 });
  const seat = new THREE.Mesh(seatGeo, benchMat);
  seat.position.set(0.05, 0.36, -0.18);
  seat.castShadow = true;
  const backGeo = new THREE.BoxGeometry(1.16, 0.2, 0.09, 6, 2, 2);
  sculptClayGeo(backGeo, { amp: 0.008, freq: 8, seed: 65 });
  const back = new THREE.Mesh(backGeo, benchMat);
  back.position.set(0.05, 0.64, -0.37);
  back.rotation.x = -0.14;
  back.castShadow = true;
  yardProps.add(seat, back);
  for (const [lx, lz] of [[-0.42, -0.04], [0.52, -0.04], [-0.42, -0.32], [0.52, -0.32]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.068, 0.36, 10), benchDark);
    leg.position.set(lx, 0.18, lz);
    leg.castShadow = true;
    yardProps.add(leg);
  }
  for (const lx of [-0.42, 0.52]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.054, 0.32, 10), benchDark);
    post.position.set(lx, 0.52, -0.35);
    post.rotation.x = -0.14;
    post.castShadow = true;
    yardProps.add(post);
  }
  const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.3, 16), benchDark);
  stump.position.set(-0.72, 0.15, 0.14);
  stump.castShadow = true;
  // Chunky modeling-clay shovel leaning naturally against the bench backrest (NEVER floating vertically!)
  const shovelGroup = new THREE.Group();
  shovelGroup.position.set(0.68, 0.06, -0.06);
  shovelGroup.rotation.set(0.32, -0.25, 0.32);
  const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.56, 6, 10), benchDark);
  handle.position.y = 0.36;
  handle.castShadow = true;
  const spade = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), matFn("#8d8b88", { variant: "clay" }));
  spade.scale.set(0.88, 1.12, 0.34);
  spade.position.y = 0.08;
  spade.castShadow = true;
  shovelGroup.add(handle, spade);
  const trowelHandle = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.28, 6, 10), benchMat);
  trowelHandle.rotation.z = Math.PI * 0.5;
  trowelHandle.position.set(0.32, 0.08, 0.36);
  const trowelBlade = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), matFn("#8d8b88", { variant: "clay" }));
  trowelBlade.scale.set(1.25, 0.42, 0.85);
  trowelBlade.position.set(0.56, 0.08, 0.36);
  yardProps.add(stump, shovelGroup, trowelHandle, trowelBlade);
  yardGroup.add(yardProps);

  makeSquishable(yardGroup, playPop, "Crafted clay tools in Squish Yard!", "squishYard", 0.95);
  registerReveal(yardGroup, "prop");

  // ---- 10. BOUNCE FIELD (7 chunky hand-sculpted mounds with prominent studded orange hero dome!) ----
  const moundDefs = [
    [-0.58, -0.35, 0.56, PALETTE.sunOrange, true],
    [0.38, -0.24, 0.44, PALETTE.stretch, false],
    [0.02, 0.48, 0.54, PALETTE.sunOrange, true],
    [-0.86, 0.42, 0.34, PALETTE.stretch, false],
    [0.74, 0.42, 0.32, PALETTE.stretch, false],
    [0.94, -0.04, 0.38, PALETTE.stretch, false],
    [-0.14, 0.02, 0.28, PALETTE.sunOrange, false],
  ];
  moundDefs.forEach(([ox, oz, r, col, bumpy], idx) => {
    const mx = LOCATIONS.bounceField.x + ox;
    const mz = LOCATIONS.bounceField.z + oz;
    const mg = new THREE.Group();
    mg.position.set(mx, groundAt(mx, mz) - 0.02, mz);
    mg.add(makeContactShadow(r * 1.15, r * 1.08, 0.65));
    const mGeo = new THREE.SphereGeometry(r, 28, 20, 0, TAU, 0, Math.PI * 0.56);
    mGeo.scale(1.12, 0.88, 1.05);
    sculptClayGeo(mGeo, { amp: 0.052, freq: 6.2, seed: idx + 80 });
    applyBoxUVs(mGeo, 1.6);
    const mMat = matFn(col, { variant: "clay", normalScale: 0.68, roughness: 0.88 });
    const mound = new THREE.Mesh(mGeo, mMat);
    mound.castShadow = true;
    mound.receiveShadow = true;
    mg.add(mound);
    if (bumpy) {
      // Chunky raised hand-pinched clay knobs sitting prominently ON TOP of the orange bounce domes!
      const studMat = matFn("#e6781e", { variant: "clay", normalScale: 0.52 });
      const studCoords = [
        [0, 0.84, 0],
        [0.44, 0.68, 0.32],
        [-0.46, 0.65, 0.3],
        [0.42, 0.66, -0.34],
        [-0.4, 0.68, -0.34],
        [0.02, 0.64, 0.56],
        [0.02, 0.64, -0.54],
      ];
      for (const [nx, ny, nz] of studCoords) {
        const nub = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 10), studMat);
        nub.scale.set(1.05, 0.78, 1.05);
        nub.position.set(nx * r * 1.1, ny * r * 0.86, nz * r * 1.02);
        nub.castShadow = true;
        nub.receiveShadow = true;
        mg.add(nub);
      }
    }
    worldGroup.add(mg);
    makeSquishable(mg, playBoing, "Boing on Bounce Field!", "bounceField", r + 0.45);
    registerReveal(mg, "prop");
  });

  // Helper for hand-pinched rounded-bevel clay cushion pads (zero sharp CAD cylinder edges!)
  const makeClayCushionGeo = (rx, rz, h, seed, { uneven = 0.015, rippleAmp = 0 } = {}) => {
    const g = new THREE.SphereGeometry(1, 56, 28);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const ux = p.getX(i);
      const uy = p.getY(i);
      const uz = p.getZ(i);
      const ang = Math.atan2(uz, ux);
      const rad2 = Math.hypot(ux, uz);
      const edgeWob = 1 + uneven * Math.sin(ang * 5 + seed) + uneven * 0.65 * Math.cos(ang * 9 - seed);
      let yFlat = Math.sign(uy) * Math.pow(Math.abs(uy), 0.34) * (h * 0.5);
      // Optional sculpted concentric clay ripples or hand-flattened dimples on top face
      if (uy > 0.15 && rippleAmp > 0) {
        yFlat += Math.sin(rad2 * Math.PI * 5.5) * rippleAmp * (1 - rad2 * 0.35);
      }
      p.setXYZ(i, ux * rx * edgeWob, yFlat, uz * rz * edgeWob);
    }
    sculptClayGeo(g, { amp: 0.018, freq: 4.5, seed });
    applyBoxUVs(g, 1.0);
    return g;
  };

  // ---- 11. SMOOSH'S FLAT (Clean, plump softly round hand-pressed terra-cotta clay comfort pad — ZERO amoeba wobble!) ----
  const flatGeo = makeClayCushionGeo(1.92, 1.66, 0.18, 95, { uneven: 0.008, rippleAmp: 0.006 });
  const flatPad = new THREE.Mesh(flatGeo, matFn(PALETTE.smoosh, { variant: "clay", repeat: [1.8, 1.8], normalScale: 0.66, roughness: 0.88 }));
  flatPad.position.set(LOCATIONS.smooshFlat.x, groundAt(LOCATIONS.smooshFlat.x, LOCATIONS.smooshFlat.z) + 0.025, LOCATIONS.smooshFlat.z);
  flatPad.receiveShadow = true;
  flatPad.castShadow = true;
  worldGroup.add(flatPad);
  makeSquishable(flatPad, playSplat, "Smoosh's Flat feels cozy!", "smooshFlat", 0.5);
  registerReveal(flatPad, "prop");

  // ---- 12. THE POND (Clean, calm softly round sky-blue clay pool with subtle sculpted surface sheen!) ----
  const pondGroup = new THREE.Group();
  pondGroup.position.set(LOCATIONS.thePond.x, groundAt(LOCATIONS.thePond.x, LOCATIONS.thePond.z) + 0.045, LOCATIONS.thePond.z);
  pondGroup.add(makeContactShadow(1.52, 1.38, 0.55));
  const pondGeo = makeClayCushionGeo(1.42, 1.28, 0.19, 71, { uneven: 0.007, rippleAmp: 0.011 });
  const pondDisc = new THREE.Mesh(pondGeo, matFn(PALETTE.pondBlue, { variant: "clay", repeat: [1.6, 1.6], normalScale: 0.42, roughness: 0.54, sheen: 0.28 }));
  pondDisc.castShadow = true;
  pondDisc.receiveShadow = true;
  const rippleRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.024, 10, 32),
    matFn(PALETTE.pondRipple, { variant: "clay", roughness: 0.55 })
  );
  rippleRing.rotation.x = Math.PI * 0.5;
  rippleRing.position.y = 0.11;
  rippleRing.visible = false; // expands on poke!
  pondGroup.add(pondDisc, rippleRing);
  worldGroup.add(pondGroup);
  let rippleT = 0;
  pondGroup.userData.onPoke = () => {
    rippleT = 1.0;
    rippleRing.visible = true;
    playPlink({ pitch: 1.35 });
    onInteraction?.("Splash in The Pond!");
    const wp = new THREE.Vector3();
    pondGroup.getWorldPosition(wp);
    wp.y += 0.55;
    onSelect?.({ id: "thePond", worldPos: wp });
  };
  registerReveal(pondGroup, "prop");

  // ---- 13. WORLD DRESSING: CLAY FLOWERS, PEBBLES, GRASS TUFTS, CLOUDS (NO STRAY SHADOWS!) & SUN ----
  // Chunkier hand-sculpted clay flowers filling open quadrants & margins with lively miniature charm!
  // Curated hand-sculpted clay flowers (tasteful accents matching GOLD_REFERENCE_panorama.jpg, never toy-park clutter!)
  const flowerSpots = [
    [-6.15, 1.85], [-2.75, -2.55], [2.75, -2.55],
    [3.05, 1.82], [-2.05, 2.75], [2.35, 3.85],
    [-4.35, 5.45], [2.85, 5.55], [6.25, 4.55],
  ];
  const flCols = [PALETTE.flowerCoral, PALETTE.flowerPink, PALETTE.flowerYellow, PALETTE.flowerOrange];
  flowerSpots.forEach(([fx, fz], i) => {
    const x = S(fx);
    const z = S(fz);
    const fl = new THREE.Group();
    fl.position.set(x, groundAt(x, z), z);
    const fScale = 0.78 + ((i * 37) % 10) * 0.052;
    fl.scale.setScalar(fScale);
    fl.rotation.y = i * 0.85;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.044, 0.28, 8), stGreen);
    stem.position.y = 0.14;
    stem.castShadow = true;
    const petalMat = matFn(flCols[i % flCols.length], { variant: "clay", normalScale: 0.45 });
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU;
      const pet = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 8), petalMat);
      pet.scale.set(1, 0.5, 1);
      pet.position.set(Math.cos(a) * 0.11, 0.3, Math.sin(a) * 0.11);
      pet.castShadow = true;
      fl.add(pet);
    }
    const center = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), dotMat);
    center.position.y = 0.32;
    fl.add(stem, center);
    worldGroup.add(fl);
    makeSquishable(fl, playPop);
    registerReveal(fl, "flower");
  });

  // Chunky matte clay grass-tuft clusters across open clearings & outer margins
  // Curated subtle matte clay grass tufts
  const grassSpots = [
    [-3.15, 0.95], [-5.75, -1.25], [-1.35, 3.35], [1.45, 3.25],
    [2.75, 4.45], [5.85, 3.15], [3.35, -2.05], [-4.85, 5.85],
    [5.85, 5.15], [6.55, 2.95],
  ];
  grassSpots.forEach(([gx, gz], idx) => {
    const x = S(gx);
    const z = S(gz);
    const tuft = new THREE.Group();
    tuft.position.set(x, groundAt(x, z), z);
    for (let b = 0; b < 3; b++) {
      const blade = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.14 + (b === 1 ? 0.06 : 0), 5, 8), stGreen);
      blade.position.set((b - 1) * 0.072, 0.09, (b === 1 ? 0.02 : -0.02));
      blade.rotation.z = (b - 1) * -0.34;
      blade.castShadow = true;
      tuft.add(blade);
    }
    tuft.rotation.y = idx * 1.1;
    worldGroup.add(tuft);
    makeSquishable(tuft, playPop);
    registerReveal(tuft, "flower");
  });

  // Sculpted clay pebbles & tiny green clay tufts scattered across open quadrants
  const pebbleMat = matFn("#c8b395", { variant: "clay" });
  const pebbleSpots = [
    [-2.7, 3.1, 0.16], [-2.4, 3.3, 0.1], [2.2, 4.4, 0.18], [2.5, 4.2, 0.11],
    [3.5, -2.2, 0.15], [-3.4, -2.0, 0.17], [1.6, -2.1, 0.12], [-5.8, -1.6, 0.19],
    [5.8, 1.9, 0.16], [-1.9, 4.8, 0.14], [1.3, 3.1, 0.11],
  ];
  pebbleSpots.forEach(([px, pz, r], idx) => {
    const x = S(px);
    const z = S(pz);
    const g = new THREE.SphereGeometry(r, 14, 10);
    g.scale(1.25, 0.58, 0.95);
    sculptClayGeo(g, { amp: 0.015, freq: 9, seed: idx + 100 });
    const m = new THREE.Mesh(g, pebbleMat);
    m.position.set(x, groundAt(x, z) + r * 0.26, z);
    m.rotation.y = idx * 1.1;
    m.castShadow = true;
    m.receiveShadow = true;
    worldGroup.add(m);
    makeSquishable(m, playPop);
    registerReveal(m, "prop");
  });

  // Clean 360-degree Yarn-World tabletop aesthetic: no floating sky sun/cloud discs photobombing HUD bars!
  const clouds = [];

  // ---- 14. LIVING CHARACTERS ----
  const characters = setupCharacters({ root: worldGroup, matFn, groundAt, onInteraction });
  for (const ch of characters.objects) registerReveal(ch, "character");

  // ---- 15. HERO SQUISH BALL ON SCULPTED CLAY COASTER + SOFT CURLED RIBBON CORD ----
  const matGroup = new THREE.Group();
  matGroup.position.set(0, FLOOR_Y, 0);
  const matGeo = new THREE.CylinderGeometry(MAT_R, MAT_R + 0.08, MAT_TOP, 56, 2);
  sculptClayGeo(matGeo, { amp: 0.014, freq: 3.5, seed: 9 });
  applyBoxUVs(matGeo, 0.85);
  const matDisc = new THREE.Mesh(
    matGeo,
    matFn("#e5d0af", { variant: "clay", repeat: [1, 1], normalScale: 0.38 })
  );
  matDisc.position.y = MAT_TOP * 0.5;
  matDisc.castShadow = true;
  matDisc.receiveShadow = true;
  // Hand-rolled matte clay perimeter lip (organic lumpiness + rich clay normal map matching Squish!)
  const matRingGeo = new THREE.TorusGeometry(MAT_R + 0.01, 0.056, 14, 72);
  sculptClayGeo(matRingGeo, { amp: 0.012, freq: 5.5, seed: 7 });
  applyBoxUVs(matRingGeo, 1.4);
  const matRing = new THREE.Mesh(
    matRingGeo,
    matFn("#d3b68c", { variant: "clay", repeat: [2, 2], normalScale: 0.62, roughness: 0.88 })
  );
  matRing.rotation.x = Math.PI * 0.5;
  matRing.position.y = MAT_TOP - 0.01;
  matRing.castShadow = true;
  matRing.receiveShadow = true;
  matGroup.add(matDisc, matRing);
  root.add(matGroup);

  const heroSquish = buildSquishModel(matFn, 2.95);
  const heroBall = heroSquish.root;
  heroBall.position.set(0, FLOOR_Y + MAT_TOP, 0);
  const heroEyeBaseY = {
    L: heroSquish.eyeL.position.y,
    R: heroSquish.eyeR.position.y,
    M: heroSquish.mouthGrp.position.y,
  };
  root.add(heroBall);

  // 44 Instanced flying clay ribbons during rollout & rollback
  const streakGeo = new THREE.CapsuleGeometry(0.036, 0.36, 4, 8);
  streakGeo.rotateX(Math.PI * 0.5);
  const streakMesh = new THREE.InstancedMesh(streakGeo, matFn("#ffffff", { variant: "smooth" }), STREAK_N);
  streakMesh.frustumCulled = false;
  streakMesh.castShadow = false;
  streakMesh.raycast = () => {};
  const streakPalette = [PALETTE.squish, PALETTE.smoosh, PALETTE.plink, PALETTE.stretch, PALETTE.clayBg].map((c) => new THREE.Color(c));
  const zeroM = new THREE.Matrix4().makeScale(0, 0, 0);
  const streaks = [];
  for (let i = 0; i < STREAK_N; i++) {
    streaks.push({ on: false, out: true, t: 0, dur: 0.7, p0: new THREE.Vector3(), p1: new THREE.Vector3(), p2: new THREE.Vector3() });
    streakMesh.setMatrixAt(i, zeroM);
    streakMesh.setColorAt(i, streakPalette[i % streakPalette.length]);
  }
  root.add(streakMesh);

  const sPos = new THREE.Vector3();
  const sTan = new THREE.Vector3();
  const sQuat = new THREE.Quaternion();
  const sMat = new THREE.Matrix4();
  const sRot = new THREE.Matrix4();
  const sScale = new THREE.Vector3();
  const ZERO = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  const ballPos = new THREE.Vector3(0, FLOOR_Y + MAT_TOP + 1.0, 0);

  function spawnStreak(theta, rho, out = true) {
    const s = streaks.find((q) => !q.on);
    if (!s) return;
    const x = Math.cos(theta) * rho;
    const z = Math.sin(theta) * rho;
    s.on = true;
    s.t = 0;
    s.dur = 0.5 + Math.random() * 0.32;
    s.p0.set(x, groundAt(x, z) + 0.08, z);
    s.p2.set(ballPos.x, ballPos.y + 0.3, ballPos.z);
    s.p1.lerpVectors(s.p0, s.p2, 0.5);
    s.p1.y += 0.9 + 0.14 * Math.hypot(x, z);
    s.out = out;
    if (out) {
      sPos.copy(s.p0);
      s.p0.copy(s.p2);
      s.p2.copy(sPos);
    }
  }

  function stepStreaks(dt) {
    let any = false;
    for (let i = 0; i < STREAK_N; i++) {
      const s = streaks[i];
      if (!s.on) continue;
      any = true;
      s.t += dt;
      const a = s.t / s.dur;
      if (a >= 1) {
        s.on = false;
        streakMesh.setMatrixAt(i, zeroM);
        continue;
      }
      const b = 1 - a;
      sPos.set(0, 0, 0).addScaledVector(s.p0, b * b).addScaledVector(s.p1, 2 * b * a).addScaledVector(s.p2, a * a);
      sTan.set(0, 0, 0).addScaledVector(s.p0, -2 * b).addScaledVector(s.p1, 2 * (b - a)).addScaledVector(s.p2, 2 * a);
      sRot.lookAt(ZERO, sTan, UP);
      sQuat.setFromRotationMatrix(sRot);
      const fade = smooth(Math.min(a, 1 - a) * 5);
      sScale.set(fade, fade, 0.65 + 0.85 * fade);
      sMat.compose(sPos, sQuat, sScale);
      streakMesh.setMatrixAt(i, sMat);
    }
    if (any) streakMesh.instanceMatrix.needsUpdate = true;
  }

  // ---- State Machine (Squish-to-Open Clay World — no yarn pull-strings!) ----
  let state = "ball";
  let animT = 0;
  let idleTime = 0;
  let scanTheta = 0;
  let streakAcc = 0;
  let popCount = 0;
  let isPressingHero = false;

  const ROLLOUT_T = 2.6;
  const ROLLBACK_T = 2.0;
  const heroSquash = new Spring(260, 13, 1);
  const dropSpring = new Spring(110, 10, 1);
  const matSpring = new Spring(160, 13, 1);
  const ballScaleSpr = new Spring(140, 12, 1);

  const hint = {
    kind: "squish",
    point: new THREE.Vector3(0, FLOOR_Y + MAT_TOP + 2.25, 0),
    labelPoint: new THREE.Vector3(0, FLOOR_Y + MAT_TOP, 1.55),
  };
  let activeHint = hint;

  function setRevealAll(val) {
    for (let i = 0; i < NB; i++) revealArray[i] = val;
  }

  function setState(next) {
    state = next;
    onStateChange?.(next);
  }

  function clearStreaks() {
    for (let i = 0; i < STREAK_N; i++) {
      streaks[i].on = false;
      streakMesh.setMatrixAt(i, zeroM);
    }
    streakMesh.instanceMatrix.needsUpdate = true;
    streakMesh.visible = false;
  }

  function enterIdleInstant() {
    clearStreaks();
    isPressingHero = false;
    setState("idle");
    setRevealAll(99);
    groundGroup.visible = true;
    worldGroup.visible = true;
    heroBall.visible = false;
    matGroup.visible = false;
    for (const r of revealables) {
      r.obj.visible = true;
      r.obj.position.copy(r.homePos);
      r.obj.scale.copy(r.homeScale);
      r.phase = 3;
    }
  }

  function enterBallState() {
    clearStreaks();
    isPressingHero = false;
    setState("ball");
    animT = 0;
    idleTime = 0;
    setRevealAll(-99);
    groundGroup.visible = false;
    worldGroup.visible = false;
    matGroup.visible = true;
    matSpring.snap(1);
    dropSpring.snap(1);
    ballScaleSpr.snap(1);
    heroBall.visible = true;
    heroBall.scale.setScalar(1);
    heroBall.position.set(0, FLOOR_Y + MAT_TOP, 0);
    heroBall.rotation.set(0, 0.52, 0); // faces directly toward the landing camera!
    heroSquish.bodyWrap.scale.set(1, 1, 1);
    heroSquash.snap(1);
    heroSquash.target = 1;
    characters.reset();
    for (const r of revealables) {
      r.obj.position.copy(r.homePos);
      r.obj.scale.copy(r.homeScale);
      r.phase = 0;
    }
  }

  function triggerRollout() {
    if (state !== "ball") return;
    isPressingHero = false;
    streakMesh.visible = true;
    setState("rollout");
    animT = 0;
    scanTheta = 0;
    streakAcc = 0;
    popCount = 0;
    // Deep playful flat-squish compression that spreads out into Clay World!
    heroSquash.target = 0.34;
    heroSquash.value = 0.38;
    heroSquash.velocity = -4.2;
    dropSpring.target = 0;
    matSpring.target = 0;
    playSquish({ pitch: 1.02 });
    playHappyChime();
    playWhoosh({ pitch: 1.08 });
    setRevealAll(-0.4);
    groundGroup.visible = true;
    worldGroup.visible = true;
    for (const r of revealables) {
      r.obj.visible = false;
      r.phase = 0;
      r.pt = 0;
    }
    onInteraction?.("Squish! Squish! Building Clay World!");
  }

  function triggerCollapse() {
    if (state !== "idle") return;
    streakMesh.visible = true;
    setState("rollback");
    animT = 0;
    scanTheta = 0;
    streakAcc = 0;
    matGroup.visible = true;
    matSpring.snap(0);
    dropSpring.snap(0);
    ballScaleSpr.snap(0.06);
    ballScaleSpr.target = 1;
    heroBall.visible = true;
    heroBall.position.set(0, groundAt(0, 0), 0);
    playSquish({ pitch: 0.92 });
    playWhoosh({ pitch: 0.94 });
    onInteraction?.("Squishing back into Squish!");
  }

  // Pressing down on Squish OR the clay mat squishes Squish chunky-flat inside the rim with surprised rigid eyes!
  const onHeroPressStart = () => {
    if (state !== "ball") return;
    isPressingHero = true;
    heroSquash.target = 0.56;
    heroSquash.kick(-2.4);
    playSquish({ pitch: 1.06 });
    onInteraction?.("Squish…!");
  };
  const onHeroPressCancel = () => {
    if (!isPressingHero) return;
    isPressingHero = false;
    heroSquash.target = 1.0;
  };
  const onHeroPressEnd = () => {
    if (state !== "ball") return;
    isPressingHero = false;
    triggerRollout();
  };
  const onHeroHover = (on) => {
    if (state === "ball" && !isPressingHero) heroSquash.target = on ? 0.92 : 1.0;
  };

  for (const targetObj of [heroBall, matGroup]) {
    targetObj.userData.onPressStart = onHeroPressStart;
    targetObj.userData.onPressCancel = onHeroPressCancel;
    targetObj.userData.onPressEnd = onHeroPressEnd;
    targetObj.userData.onPoke = onHeroPressEnd;
    targetObj.userData.onHover = onHeroHover;
  }

  if (startOpen) enterIdleInstant();
  else enterBallState();

  function update(t, dt, animDt = dt) {
    heroSquash.update(dt);
    dropSpring.update(dt);
    matSpring.update(dt);
    ballScaleSpr.update(dt);
    plDoorSpring.update(dt);
    plDoorHinge.rotation.y = -0.22 - plDoorSpring.value;

    for (const pa of pokeAnimations) {
      if (pa.spr.settled) continue;
      const s = pa.spr.update(dt);
      const inv = 1 / Math.sqrt(Math.max(0.4, s));
      pa.obj.scale.set(pa.base.x * inv, pa.base.y * s, pa.base.z * inv);
    }

    if (hillBallAnim.active) {
      hillBallAnim.t += dt;
      const p = hillBallAnim.t / 1.4;
      if (p >= 1) {
        hillBallAnim.active = false;
        hillBall.visible = false;
      } else {
        const arc = p * 2.6;
        const bounce = Math.abs(Math.sin(p * Math.PI * 4)) * (1 - p) * 0.45;
        hillBall.position.set(
          LOCATIONS.rainbowHill.x + Math.sin(p * 4) * 0.3,
          groundAt(LOCATIONS.rainbowHill.x, LOCATIONS.rainbowHill.z) + (1 - p) * 2.4 + bounce + 0.2,
          LOCATIONS.rainbowHill.z + 0.35 + arc
        );
      }
    }

    if (rippleT > 0) {
      rippleT = Math.max(0, rippleT - dt * 1.1);
      const u = 1 - rippleT;
      rippleRing.scale.setScalar(0.5 + u * 2.0);
      if (rippleT <= 0) rippleRing.visible = false;
    }

    for (const c of clouds) {
      c.cg.position.x = c.baseX + Math.sin(t * 0.35 + c.phase) * 0.25;
      c.cg.position.y = c.baseY + Math.cos(t * 0.5 + c.phase) * 0.08;
    }

    stepStreaks(dt);

    if (state === "ball") {
      // Bounded volume-preserving clay squish: stays chunky inside coaster rim AND keeps eyes & O-mouth strictly INSIDE silhouette!
      const breath = isPressingHero ? 1 : 1 + Math.sin(t * 2.4) * 0.022;
      const sy = Math.max(0.56, heroSquash.value * breath);
      const sxz = Math.min(1.34, 1 / Math.sqrt(sy));
      heroSquish.bodyWrap.scale.set(sxz, sy, sxz);
      // Gently compress eyes/mouth WITH the clay dome (0.52 exponent -> cute slightly oval clay wafers, NEVER overhanging bottom!)
      const squishAmt = clamp01((1 - sy) / 0.44);
      const eyeScaleX = (1 + squishAmt * 0.06) / sxz;
      const eyeScaleY = 1 / Math.pow(sy, 0.52);
      heroSquish.eyeL.scale.set(eyeScaleX, eyeScaleY, 1);
      heroSquish.eyeR.scale.set(eyeScaleX, eyeScaleY, 1);
      heroSquish.eyeL.position.y = heroEyeBaseY.L + squishAmt * 0.22;
      heroSquish.eyeR.position.y = heroEyeBaseY.R + squishAmt * 0.22;
      if (heroSquish.mouthGrp) {
        heroSquish.mouthGrp.scale.set((1 + squishAmt * 0.08) / sxz, 1 / Math.pow(sy, 0.62), 1);
        heroSquish.mouthGrp.position.y = heroEyeBaseY.M + squishAmt * 0.26;
      }
      if (heroSquish.crown) {
        heroSquish.crown.scale.set(1 / Math.sqrt(sxz), Math.min(1.12, 0.88 + 0.12 / sy), 1 / Math.sqrt(sxz));
      }
      heroBall.position.set(0, FLOOR_Y + MAT_TOP, 0);
      ballPos.set(0, FLOOR_Y + MAT_TOP + 1.0, 0);

      hint.kind = "squish";
      // Hover the press-ring cleanly just ABOVE Squish's yellow 3-lobe tuft (ZERO ring/tuft clipping!)
      hint.point.set(0, FLOOR_Y + MAT_TOP + 2.38 * sy, 0);
      hint.labelPoint.set(0.86, FLOOR_Y + MAT_TOP, 1.2);
      activeHint = isPressingHero ? null : hint;
      return;
    }

    if (state === "rollout") {
      activeHint = null;
      animT += animDt;
      const p = clamp01((animT - 0.25) / ROLLOUT_T);
      const front = lerp(-0.3, H + 0.35, smooth(p));

      if (p > 0 && p < 1) {
        scanTheta += animDt * 3.1;
        for (let i = 0; i < NB; i++) {
          let d = binA[i] - scanTheta;
          d -= TAU * Math.round(d / TAU);
          d /= 0.18;
          const v = front + 0.55 * Math.exp(-d * d);
          if (v > revealArray[i]) revealArray[i] = v;
        }
        streakAcc += animDt * 22;
        while (streakAcc >= 1) {
          streakAcc -= 1;
          spawnStreak(scanTheta + (Math.random() - 0.5) * 1.4, Math.max(0.6, front + 0.4), true);
        }
      } else if (p >= 1) {
        setRevealAll(99);
      }

      const rem = Math.max(0.001, 1 - smooth(clamp01((p - 0.08) / 0.92)));
      ballScaleSpr.target = Math.cbrt(rem);
      const sc = Math.max(0.001, ballScaleSpr.value);
      heroBall.scale.setScalar(sc);
      const baseY = lerp(groundAt(0, 0), FLOOR_Y + MAT_TOP, dropSpring.value);
      heroBall.position.set(0, baseY, 0);
      heroBall.rotation.y += animDt * (1.8 + 4 * p);
      ballPos.set(0, baseY + sc * 0.9, 0);

      const sy = heroSquash.value;
      const sxz = 1 / Math.sqrt(Math.max(0.32, sy));
      heroSquish.bodyWrap.scale.set(sxz, sy, sxz);

      const ms = Math.max(0.001, matSpring.value);
      matGroup.scale.setScalar(ms);
      matGroup.visible = ms > 0.01;

      let allDone = true;
      for (const r of revealables) {
        if (r.phase === 0 && (p >= 1 || (p > 0 && front >= r.rho - 0.35))) {
          r.phase = 1;
          r.pt = 0;
          r.obj.visible = true;
          const dist = Math.hypot(r.homePos.x, r.homePos.z);
          r.dur = THREE.MathUtils.clamp(0.36 + 0.045 * dist, 0.38, 0.72);
          r.arc = 0.55 + 0.1 * dist;
          heroSquash.kick(-3.2);
          if (popCount % 2 === 0) playPop({ pitch: Math.min(1.85, 0.82 + 0.03 * popCount) });
          popCount++;
        }
        if (r.phase === 1) {
          r.pt += animDt;
          const a = clamp01(r.pt / r.dur);
          const ea = (1 - a) * (1 - a);
          const sx = Math.max(0.02, lerp(1.16, 0.02, ea));
          const sy2 = Math.max(0.02, lerp(0.6, 0.02, ea));
          r.obj.position.set(
            lerp(r.homePos.x, 0, ea),
            lerp(r.homePos.y, ballPos.y, ea) + r.arc * Math.sin(Math.PI * a),
            lerp(r.homePos.z, 0, ea)
          );
          r.obj.scale.set(r.homeScale.x * sx, r.homeScale.y * sy2, r.homeScale.z * sx);
          if (a >= 1) {
            r.phase = 2;
            r.pt = 0;
          }
        } else if (r.phase === 2) {
          r.pt += animDt;
          const sp = springOut(r.pt, 15, 0.42);
          const sx = lerp(1.16, 1, sp);
          const sy2 = lerp(0.6, 1, sp);
          r.obj.position.copy(r.homePos);
          r.obj.scale.set(r.homeScale.x * sx, r.homeScale.y * sy2, r.homeScale.z * sx);
          if (r.pt >= 0.65) {
            r.phase = 3;
            r.obj.scale.copy(r.homeScale);
          }
        }
        if (r.phase !== 3) allDone = false;
      }

      if (p >= 1 && allDone) {
        enterIdleInstant();
        playBoing({ pitch: 1.02 });
      }
      return;
    }

    if (state === "idle") {
      idleTime += animDt;
      activeHint = null;
      characters.update(t, dt, true);
      return;
    }

    if (state === "rollback") {
      activeHint = null;
      animT += animDt;
      const p = clamp01(animT / ROLLBACK_T);
      const front = (1 - smooth(p)) * (H + 0.45) - 0.35;
      for (let i = 0; i < NB; i++) revealArray[i] = front;

      if (p < 0.85) {
        scanTheta += dt * 3.2;
        streakAcc += dt * 18;
        while (streakAcc >= 1) {
          streakAcc -= 1;
          spawnStreak(scanTheta + (Math.random() - 0.5) * 1.4, Math.max(0.5, front + 0.3), false);
        }
      }
      if (p > 0.75) {
        dropSpring.target = 1;
        matSpring.target = 1;
      }

      const sc = Math.max(0.05, Math.cbrt(smooth(p)));
      heroBall.scale.setScalar(sc);
      const baseY = lerp(groundAt(0, 0), FLOOR_Y + MAT_TOP, dropSpring.value);
      heroBall.position.set(0, baseY, 0);
      heroBall.rotation.y += dt * 3.5;
      ballPos.set(0, baseY + sc * 0.9, 0);

      const ms = Math.max(0.001, matSpring.value);
      matGroup.scale.setScalar(ms);
      matGroup.visible = ms > 0.01;

      for (const r of revealables) {
        if (!r.obj.visible) continue;
        if (front < r.rho + 0.45) {
          const k = clamp01((r.rho + 0.45 - front) / 2.2);
          r.obj.position.lerpVectors(r.homePos, ballPos, smooth(k));
          r.obj.scale.setScalar(Math.max(0.01, 1 - smooth(k)));
          if (k >= 0.98) r.obj.visible = false;
        }
      }

      if (p >= 1) {
        enterBallState();
        playPop({ pitch: 0.92 });
      }
    }
  }

  return {
    root,
    groundAt,
    get hint() {
      return activeHint;
    },
    get state() {
      return state;
    },
    grabbables: [...characters.grabbables],
    figureAnchors: characters.anchors,
    pokeTargets: [heroBall, matGroup, ...revealables.map((r) => r.obj)],
    triggerRollout,
    triggerCollapse,
    reset: enterBallState,
    update,
  };
}
