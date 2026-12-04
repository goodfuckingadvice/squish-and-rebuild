// Mounts the interactive Three.js Clay World (with soft studio fill lighting & automatic close-up -> diorama zoom).
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { computeBoundsTree, acceleratedRaycast } from "three-mesh-bvh";

import { buildClayWorld } from "./clayWorld.js";
import { buildStudioFloor } from "./studioFloor.js";
import { clayMaterial } from "./clayMaterial.js";
import { buildSquishModel, buildSmooshModel, buildPlinkModel, buildStretchModel } from "./characters.js";
import { DofPass, makeDepthTarget } from "./dof.js";
import { setupPoke } from "./poke.js";
import { setupGuide } from "./guide.js";
import { setupFigurePins } from "./figurePins.js";
import { prefetchAudio, unlockAudio, setMuted, isMuted, setMusicEnabled, isMusicEnabled } from "./sound.js";
import { LOCATIONS, H, S } from "./layout.js";

THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

export function mountClayWorld(container, { onStateChange, onInteraction, onSelect } = {}) {
  prefetchAudio();

  const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : new URLSearchParams();
  const studio = params.get("studio"); // squish | smoosh | plink | stretch | world
  const still = params.get("still") === "1" || !!studio;
  const useDof = params.get("dof") !== "0" && !studio;

  const w = Math.max(1, container.clientWidth);
  const h = Math.max(1, container.clientHeight);

  const renderer = new THREE.WebGLRenderer({ antialias: !!studio, powerPreference: "high-performance", preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.domElement.style.display = "block";
  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";
  renderer.domElement.style.touchAction = "none";
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const warmBg = studio && studio !== "world" ? "#efe4d2" : "#f2e2ca";
  scene.background = new THREE.Color(warmBg);
  scene.fog = new THREE.Fog(warmBg, studio && studio !== "world" ? 12 : S(24), studio && studio !== "world" ? 30 : 64);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.3;

  // Rich warm golden-hour studio lightbox key + crisp stop-motion shadow depth (less flat ambient wash!)
  const isCharStudio = studio && studio !== "world";
  const sun = new THREE.DirectionalLight("#ffe4be", isCharStudio ? 3.0 : 3.45);
  sun.position.set(isCharStudio ? 4.4 : 10.5, isCharStudio ? 5.4 : 7.8, isCharStudio ? 4.8 : 6.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sSpan = isCharStudio ? 3.2 : 13;
  sun.shadow.camera.left = -sSpan;
  sun.shadow.camera.right = sSpan;
  sun.shadow.camera.top = sSpan;
  sun.shadow.camera.bottom = -sSpan;
  sun.shadow.camera.far = 42;
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);

  const fill = new THREE.DirectionalLight("#fff2e0", 0.42);
  fill.position.set(-6, 4.2, 4);
  scene.add(fill);
  scene.add(new THREE.HemisphereLight("#fff1dc", "#7a5e44", 0.54));

  // ---- Studio Single-Character Inspection Mode (?studio=squish|smoosh|plink|stretch) ----
  if (studio && ["squish", "smoosh", "plink", "stretch"].includes(studio)) {
    const matFn = (color, opts = {}) => clayMaterial({ color, ...opts });
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(14, 48),
      matFn("#ebe0cc", { variant: "studio", repeat: [6, 6], normalScale: 0.14, roughness: 0.94 })
    );
    floor.rotation.x = -Math.PI * 0.5;
    floor.receiveShadow = true;
    scene.add(floor);

    const builders = {
      squish: () => buildSquishModel(matFn, 1.55),
      smoosh: () => buildSmooshModel(matFn, 1.5),
      plink: () => buildPlinkModel(matFn, 1.5),
      stretch: () => buildStretchModel(matFn, 1.38),
    };
    const model = builders[studio]();
    scene.add(model.root);

    const box = new THREE.Box3().setFromObject(model.root);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z);

    const angleParam = params.get("angle") || "front";
    const dist = maxDim * 3.05;
    const camera = new THREE.PerspectiveCamera(28, w / h, 0.1, 60);
    if (angleParam === "34") {
      camera.position.set(dist * 0.56, center.y + maxDim * 0.16, dist * 0.82);
    } else if (angleParam === "side") {
      camera.position.set(dist * 0.98, center.y + maxDim * 0.1, dist * 0.18);
    } else {
      camera.position.set(0, center.y + maxDim * 0.14, dist);
    }
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(center);
    controls.enableDamping = true;
    controls.update();

    onStateChange?.("idle");
    let alive = true;
    renderer.setAnimationLoop(() => {
      if (!alive) return;
      controls.update();
      renderer.render(scene, camera);
    });
    const ro = new ResizeObserver(() => {
      const cw = Math.max(1, container.clientWidth);
      const ch = Math.max(1, container.clientHeight);
      camera.aspect = cw / ch;
      camera.updateProjectionMatrix();
      renderer.setSize(cw, ch);
    });
    ro.observe(container);
    return {
      triggerRollout() {},
      triggerCollapse() {},
      focusLocation() {},
      setMuted() {},
      isMuted,
      setMusicEnabled() {},
      isMusicEnabled,
      dispose() {
        alive = false;
        renderer.setAnimationLoop(null);
        ro.disconnect();
        controls.dispose();
        pmrem.dispose();
        envTex.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      },
    };
  }

  // ---- Full Clay World Diorama ----
  const studioFloor = buildStudioFloor({ y: -0.78, clearR: H + 1.0 });
  scene.add(studioFloor);

  // Camera framing presets: intimate close-up for hero ball -> sweeping miniature panorama for rolled-out world!
  const ballCamPos = new THREE.Vector3(S(4.6), S(3.35), S(6.4));
  const ballTarget = new THREE.Vector3(0, 0.12, 0.1);
  const worldCamPos = studio === "world" ? new THREE.Vector3(0, S(8.8), S(16.9)) : new THREE.Vector3(S(14.6), S(13.2), S(20.8));
  const worldTarget = studio === "world" ? new THREE.Vector3(0, 0.15, 0.6) : new THREE.Vector3(0, 0.0, 2.35);

  const camera = new THREE.PerspectiveCamera(28, w / h, 0.1, 110);
  camera.position.copy(studio === "world" ? worldCamPos : ballCamPos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(studio === "world" ? worldTarget : ballTarget);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.autoRotate = !still;
  controls.autoRotateSpeed = 0.35;
  controls.maxPolarAngle = Math.PI * 0.47;
  controls.minDistance = 4.2;
  controls.maxDistance = S(29);

  let camFlight = null;
  function flyTo(pos, tgt, dur = 1.2) {
    camFlight = {
      fromPos: camera.position.clone(),
      fromTgt: controls.target.clone(),
      toPos: pos,
      toTgt: tgt,
      p: 0,
      dur,
    };
  }

  const projectVec = new THREE.Vector3();
  const emitSelect = (payload) => {
    if (!payload) {
      onSelect?.(null);
      return;
    }
    if (payload.worldPos) {
      projectVec.copy(payload.worldPos).project(camera);
      const cw = Math.max(1, container.clientWidth);
      const ch = Math.max(1, container.clientHeight);
      const screenX = (projectVec.x * 0.5 + 0.5) * cw;
      const screenY = (-projectVec.y * 0.5 + 0.5) * ch;
      onSelect?.({ id: payload.id, screenX, screenY });
      return;
    }
    onSelect?.(payload);
  };

  let initialized = false;
  const world = buildClayWorld(scene, {
    onStateChange: (next) => {
      onStateChange?.(next);
      if (next !== "idle") onSelect?.(null);
      if (!initialized) return;
      if (next === "rollout") flyTo(worldCamPos.clone(), worldTarget.clone(), 1.8);
      else if (next === "ball") flyTo(ballCamPos.clone(), ballTarget.clone(), 1.4);
    },
    onInteraction,
    onSelect: emitSelect,
    startOpen: studio === "world",
  });
  initialized = true;

  const pr = renderer.getPixelRatio();
  const composer = new EffectComposer(renderer, makeDepthTarget(w * pr, h * pr));
  composer.addPass(new RenderPass(scene, camera));
  const bokeh = new DofPass(camera, { focus: 12, aperture: 0.0005, maxblur: 0.0028, focusRange: 0.28 });
  bokeh.enabled = useDof;
  composer.addPass(bokeh);
  composer.addPass(new OutputPass());

  try {
    renderer.setRenderTarget(composer.readBuffer);
    renderer.compileAsync(scene, camera);
    renderer.setRenderTarget(null);
  } catch {
    renderer.setRenderTarget(null);
  }

  const focusTargets = [];
  scene.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh) return;
    if (!o.geometry.boundsTree) o.geometry.computeBoundsTree();
    focusTargets.push(o);
  });

  const raycaster = new THREE.Raycaster();
  raycaster.firstHitOnly = true;
  const screenCenter = new THREE.Vector2(0, 0);
  let focusDist = camera.position.distanceTo(controls.target);

  const timer = new THREE.Timer();
  const focusLock = { point: new THREE.Vector3(), until: -1 };

  const cleanupPoke = setupPoke({
    dom: renderer.domElement,
    camera,
    controls,
    targets: focusTargets,
    grabbables: world.grabbables,
    groundAt: world.groundAt,
    onPoke: (hit) => {
      focusLock.point.copy(hit.point);
      focusLock.until = timer.getElapsed() + 3.5;
    },
    onMiss: () => {
      onSelect?.(null);
    },
  });

  const guide = setupGuide({
    camera,
    dom: renderer.domElement,
    container,
    onSquishTap: () => {
      unlockAudio();
      world.triggerRollout();
    },
  });

  const figurePins = !studio
    ? setupFigurePins({
        camera,
        dom: renderer.domElement,
        container,
        anchors: world.figureAnchors,
        onSelectFigure: (payload) => {
          onSelect?.(payload);
        },
      })
    : null;

  const resize = () => {
    const cw = Math.max(1, container.clientWidth);
    const ch = Math.max(1, container.clientHeight);
    camera.aspect = cw / ch;
    camera.updateProjectionMatrix();
    renderer.setSize(cw, ch);
    composer.setSize(cw, ch);
  };
  const ro = new ResizeObserver(resize);
  ro.observe(container);

  const onControlsStart = () => {
    camFlight = null;
    controls.autoRotate = false;
  };
  controls.addEventListener("start", onControlsStart);

  const onKeyDown = (e) => {
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
    if (e.key === "r" || e.key === "R") {
      unlockAudio();
      if (world.state === "ball") world.triggerRollout();
      else if (world.state === "idle") world.triggerCollapse();
    }
    if (e.key === "m" || e.key === "M") {
      unlockAudio();
      setMuted(!isMuted());
    }
  };
  window.addEventListener("keydown", onKeyDown);

  let rafActive = true;
  renderer.setAnimationLoop(() => {
    if (!rafActive) return;
    timer.update();
    const rawDt = timer.getDelta();
    const dt = Math.min(rawDt, 0.05);
    const animDt = Math.min(rawDt, 0.25);
    const t = timer.getElapsed();

    if (camFlight) {
      camFlight.p = Math.min(1, camFlight.p + animDt / camFlight.dur);
      const e = camFlight.p * camFlight.p * (3 - 2 * camFlight.p);
      camera.position.lerpVectors(camFlight.fromPos, camFlight.toPos, e);
      controls.target.lerpVectors(camFlight.fromTgt, camFlight.toTgt, e);
      if (camFlight.p >= 1) camFlight = null;
    }

    controls.update(dt);

    if (useDof && t < focusLock.until) {
      focusDist = camera.position.distanceTo(focusLock.point);
    } else if (useDof) {
      raycaster.setFromCamera(screenCenter, camera);
      const hit = raycaster.intersectObjects(focusTargets, false)[0];
      if (hit) focusDist = hit.distance;
    }
    bokeh.uniforms.focus.value += (focusDist - bokeh.uniforms.focus.value) * Math.min(1, dt * 6);

    world.update(t, dt, animDt);
    guide.update(world.hint, dt);
    figurePins?.update(world.state === "idle", dt);
    composer.render(dt);
  });

  function focusLocation(key) {
    unlockAudio();
    if (world.state === "ball") world.triggerRollout();
    if (key === "overview") {
      onSelect?.(null);
      flyTo(worldCamPos.clone(), worldTarget.clone(), 1.1);
      return;
    }
    const loc = LOCATIONS[key];
    if (!loc) return;
    const tgt = new THREE.Vector3(loc.x, 0.7, loc.z);
    const pos = new THREE.Vector3(loc.x + 2.8, 3.8, loc.z + 5.6);
    flyTo(pos, tgt, 1.1);
    onInteraction?.(`Visiting ${loc.label}`);
    onSelect?.({ id: key, centered: true });
  }

  return {
    triggerRollout: () => {
      unlockAudio();
      world.triggerRollout();
    },
    triggerCollapse: () => {
      unlockAudio();
      world.triggerCollapse();
    },
    focusLocation,
    setMuted: (v) => {
      unlockAudio();
      setMuted(v);
    },
    isMuted,
    setMusicEnabled: (v) => {
      unlockAudio();
      setMusicEnabled(v);
    },
    isMusicEnabled,
    dispose() {
      rafActive = false;
      renderer.setAnimationLoop(null);
      window.removeEventListener("keydown", onKeyDown);
      controls.removeEventListener("start", onControlsStart);
      ro.disconnect();
      cleanupPoke();
      guide.dispose();
      figurePins?.dispose();
      controls.dispose();
      composer.dispose();
      pmrem.dispose();
      envTex.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
