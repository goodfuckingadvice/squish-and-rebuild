// Floating pressing-hand + concentric squish-ripple guide projected over Hero Squish.
// Clicking/tapping the hand badge itself ALSO squishes Squish cleanly!
import * as THREE from "three";

const LOOP = 1.65;
const RING_LOOP = 1.35;
// Warm handcrafted downward-pressing hand cue hovering cleanly ABOVE Squish's crest tuft!
const SQUISH_HAND_SVG =
  '<svg viewBox="0 0 64 64" width="66" height="66" style="position:absolute;left:-33px;top:-66px;overflow:visible;filter:drop-shadow(0 8px 14px rgba(74,63,51,.22))">' +
  '<g transform="rotate(180 32 32)">' +
  '<path d="M22 16v16a3.4 3.4 0 0 0 6.8 0V12.5a3.4 3.4 0 0 1 6.8 0V32a3.4 3.4 0 0 0 6.8 0V17.5a3.4 3.4 0 0 1 6.8 0v15.5c0 9.4-7.2 17.5-16.8 17.5h-3.2c-7.5 0-13.5-4.7-15.6-12l-3.4-10.5a3.4 3.4 0 0 1 6.4-2.2l2.8 5.9V16a3.4 3.4 0 0 1 6.8 0Z" fill="#fffaf0" stroke="#755c44" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>' +
  '<path d="M23 34h18" stroke="#e5c896" stroke-width="2.4" stroke-linecap="round" opacity="0.72"/>' +
  '</g>' +
  '<path d="M32 54v6M23 52l-4 5M41 52l4 5" stroke="#f09c2b" stroke-width="3" stroke-linecap="round"/>' +
  '</svg>';

const easeOut = (u) => 1 - (1 - u) * (1 - u);

export function setupGuide({ camera, dom, container, onSquishTap }) {
  const make = (css, html = "", tag = "div") => {
    const el = document.createElement(tag);
    el.style.cssText = css;
    el.innerHTML = html;
    return el;
  };

  const root = make("position:absolute;inset:0;z-index:12;pointer-events:none;opacity:0;transition:opacity .25s ease");

  // Soft golden squish-impact ring centered right on Squish's crown
  const ring = make(
    "position:absolute;left:0;top:0;width:54px;height:28px;box-sizing:border-box;border-radius:50%;border:2.5px solid rgba(255,250,240,.92);box-shadow:0 2px 14px rgba(74,63,51,.22);will-change:transform,opacity;pointer-events:none"
  );

  // Friendly pressing hand hovering above Squish and bobbing down in a squish-press motion
  const hand = make(
    "position:absolute;left:0;top:0;width:0;height:0;will-change:transform,opacity;pointer-events:none",
    SQUISH_HAND_SVG
  );

  // Interactive pill label positioned cleanly below Squish on the clay mat
  const label = make(
    "position:absolute;left:0;top:0;padding:9px 18px;border-radius:999px;background:rgba(255,250,240,.96);color:#4a3f33;font:700 14px/1.25 'Fredoka',system-ui,sans-serif;white-space:nowrap;box-shadow:0 10px 24px rgba(74,63,51,.2);border:2px solid #f2c94c;cursor:pointer;pointer-events:auto;touch-action:manipulation;transition:transform .14s ease,background .14s ease",
    "Tap or press to SQUISH!",
    "button"
  );
  label.type = "button";
  label.setAttribute("aria-label", "Tap or press to SQUISH!");
  label.addEventListener("pointerdown", (e) => {
    e.stopPropagation();
  });
  label.addEventListener("click", (e) => {
    e.stopPropagation();
    onSquishTap?.();
  });

  root.append(ring, hand, label);
  container.appendChild(root);

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  let time = 0;
  let shown = false;

  const pCrown = { x: 0, y: 0 };
  const pBase = { x: 0, y: 0 };

  function project(p, rect, out) {
    a.copy(p).project(camera);
    out.x = (a.x * 0.5 + 0.5) * rect.width;
    out.y = (0.5 - a.y * 0.5) * rect.height;
    return a.z > -1 && a.z < 1 && out.x >= 0 && out.x <= rect.width && out.y >= 0 && out.y <= rect.height;
  }

  function show(on) {
    if (on === shown) return;
    shown = on;
    root.style.opacity = on ? "1" : "0";
    label.style.pointerEvents = on ? "auto" : "none";
  }

  return {
    update(hint, dt) {
      if (!hint) return show(false);
      camera.updateMatrixWorld();
      const rect = dom.getBoundingClientRect();
      if (!project(hint.point, rect, pCrown)) return show(false);
      show(true);
      time += dt;

      // Project a second anchor just below Squish's feet for the callout button
      b.copy(hint.labelPoint || hint.point);
      project(b, rect, pBase);

      const still = reduced.matches;
      const r = (time % RING_LOOP) / RING_LOOP;
      const rs = still ? 1 : 0.72 + 0.75 * easeOut(r);
      ring.style.opacity = still ? "0.95" : String(Math.min(1, r * 6) * (1 - r));
      ring.style.transform = `translate(${pCrown.x - 27}px,${pCrown.y - 14}px) scale(${rs})`;

      // Press-down squish motion: hand hovers above crown -> presses down firmly -> rebounds up!
      const t = (time % LOOP) / LOOP;
      let pressY = 0;
      let tiltDeg = -8;
      let scaleY = 1;
      if (!still) {
        if (t < 0.35) {
          // Pressing down onto Squish!
          const u = easeOut(t / 0.35);
          pressY = -28 + u * 28;
          tiltDeg = -10 + u * 8;
          scaleY = 1 - u * 0.12;
        } else if (t < 0.55) {
          // Hold squish!
          pressY = 2;
          tiltDeg = -2;
          scaleY = 0.88;
        } else {
          // Lift back up
          const u = easeOut((t - 0.55) / 0.45);
          pressY = 2 - u * 30;
          tiltDeg = -2 - u * 8;
          scaleY = 0.88 + u * 0.12;
        }
      } else {
        pressY = -12;
      }
      hand.style.opacity = "1";
      hand.style.transform = `translate(${pCrown.x}px,${pCrown.y - 4 + pressY}px) rotate(${tiltDeg * 0.4}deg) scaleY(${scaleY})`;

      label.style.transform = `translate(${pBase.x}px,${pBase.y + 18}px) translate(-50%,-50%)`;
    },
    dispose() {
      root.remove();
    },
  };
}
