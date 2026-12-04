// Pointer interaction: squishing hero Squish, grabbing characters/cords, poking objects & hover feedback.
import * as THREE from "three";
import { unlockAudio } from "./sound.js";

const CLICK_SLOP = 10;
const GRAB_LIFT = 0.32;
const MARCH_STEP = 0.08;
const MARCH_FAR = 60;

function pokeable(obj) {
  for (let o = obj; o; o = o.parent) {
    if (typeof o.userData?.onPoke === "function") return o;
  }
  return null;
}

export function setupPoke({ dom, camera, controls, targets, grabbables = [], groundAt, onPoke, onMiss }) {
  const raycaster = new THREE.Raycaster();
  raycaster.firstHitOnly = true;
  const ndc = new THREE.Vector2();
  const hand = new THREE.Vector3();
  const probe = new THREE.Vector3();
  let down = null;
  let hovered = null;
  let pending = null;
  let pressedOwner = null;
  let grip = null;

  // Prevent mobile/touch browsers from turning squish/drag gestures into page scroll!
  dom.style.touchAction = "none";

  function aim(e) {
    const r = dom.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
  }

  function pickPoke() {
    const hits = raycaster.intersectObjects(targets, false);
    for (const hit of hits) {
      if (!hit.object.visible) continue;
      // Ensure every ancestor is visible too (so hidden heroBall / hidden world never steals hits!)
      let vis = true;
      for (let o = hit.object; o; o = o.parent) {
        if (!o.visible) {
          vis = false;
          break;
        }
      }
      if (!vis) continue;
      const owner = pokeable(hit.object);
      if (owner) return { hit, owner };
      break;
    }
    return null;
  }

  function pickGrab() {
    let best = null;
    for (const g of grabbables) {
      const p = g.pick(raycaster.ray, camera);
      if (p && (!best || p.distance < best.distance)) best = { distance: p.distance, g, pick: p };
    }
    return best;
  }

  function handPoint() {
    const { origin, direction } = raycaster.ray;
    let prev = 0;
    for (let s = MARCH_STEP; s < MARCH_FAR; s += MARCH_STEP) {
      probe.copy(origin).addScaledVector(direction, s);
      if (probe.y > groundAt(probe.x, probe.z)) {
        prev = s;
        continue;
      }
      let lo = prev;
      let hi = s;
      for (let k = 0; k < 8; k++) {
        const mid = (lo + hi) / 2;
        probe.copy(origin).addScaledVector(direction, mid);
        if (probe.y > groundAt(probe.x, probe.z)) lo = mid;
        else hi = mid;
      }
      return hand.copy(origin).addScaledVector(direction, hi).setY(probe.y + GRAB_LIFT);
    }
    if (Math.abs(direction.y) > 1e-4) {
      const s = (hand.y - origin.y) / direction.y;
      if (s > 0) return hand.copy(origin).addScaledVector(direction, s);
    }
    return hand;
  }

  function setHover(next, cursor) {
    if (next !== hovered) {
      hovered?.userData?.onHover?.(false);
      next?.userData?.onHover?.(true);
      hovered = next;
    }
    dom.style.cursor = cursor;
  }

  const releaseCaptureSafe = (pointerId) => {
    try {
      if (dom.hasPointerCapture?.(pointerId)) dom.releasePointerCapture(pointerId);
    } catch {
      // ignore
    }
  };

  const onPointerDown = (e) => {
    unlockAudio();
    down = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
    aim(e);

    // 1. Check press-to-squish interactive targets first (e.g. Hero Squish on landing mat!)
    const pokeHit = pickPoke();
    if (pokeHit && typeof pokeHit.owner.userData?.onPressStart === "function") {
      pressedOwner = pokeHit.owner;
      pressedOwner.userData.onPressStart(pokeHit.hit);
      e.stopImmediatePropagation();
      try {
        dom.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      dom.style.cursor = "grabbing";
      return;
    }

    // 2. Check grabbable characters / objects
    pending = pickGrab();
    if (!pending) return;
    e.stopImmediatePropagation();
    try {
      dom.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const onPointerMove = (e) => {
    aim(e);
    if (pressedOwner) return;

    if (pending && down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > CLICK_SLOP) {
      const handle = pending.g.grab(pending.pick?.index);
      pending = null;
      if (handle) {
        grip = { handle, autoRotate: controls.autoRotate };
        controls.autoRotate = false;
        setHover(null, "grabbing");
      }
    }
    if (grip) {
      grip.handle.move(handPoint());
      return;
    }
    if (down || e.pointerType !== "mouse") return;
    const grabbable = pickGrab();
    const owner = pickPoke()?.owner ?? null;
    setHover(owner, grabbable ? "grab" : owner ? "pointer" : "");
  };

  const onPointerCancel = (e) => {
    if (e) releaseCaptureSafe(e.pointerId);
    if (pressedOwner) {
      pressedOwner.userData?.onPressCancel?.();
      pressedOwner = null;
    }
    pending = null;
    if (grip) {
      grip.handle.release();
      controls.autoRotate = grip.autoRotate;
      grip = null;
    }
    down = null;
    dom.style.cursor = "";
  };

  const onPointerUp = (e) => {
    releaseCaptureSafe(e.pointerId);
    if (pressedOwner) {
      const owner = pressedOwner;
      pressedOwner = null;
      down = null;
      dom.style.cursor = "pointer";
      owner.userData?.onPressEnd?.();
      return;
    }
    if (grip) {
      grip.handle.release();
      controls.autoRotate = grip.autoRotate;
      grip = null;
      down = null;
      dom.style.cursor = "grab";
      return;
    }
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    down = null;
    pending = null;
    if (moved > CLICK_SLOP) return;
    aim(e);
    const p = pickPoke();
    if (!p) {
      onMiss?.();
      return;
    }
    p.owner.userData.onPoke(p.hit);
    onPoke?.(p.hit);
  };

  const onPointerLeave = () => {
    if (!grip && !pressedOwner) setHover(null, "");
  };

  dom.addEventListener("pointerdown", onPointerDown, { capture: true });
  dom.addEventListener("pointermove", onPointerMove);
  dom.addEventListener("pointercancel", onPointerCancel);
  dom.addEventListener("pointerup", onPointerUp);
  dom.addEventListener("pointerleave", onPointerLeave);

  return () => {
    dom.removeEventListener("pointerdown", onPointerDown, { capture: true });
    dom.removeEventListener("pointermove", onPointerMove);
    dom.removeEventListener("pointercancel", onPointerCancel);
    dom.removeEventListener("pointerup", onPointerUp);
    dom.removeEventListener("pointerleave", onPointerLeave);
  };
}
