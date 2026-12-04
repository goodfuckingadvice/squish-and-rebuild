// Floating YouTube play badges projected cleanly above each living clay figure.
// Keeps clicking/dragging the 3D figures 100% pure play while the badge right above each figure opens its YouTube popup!
import * as THREE from "three";
import { playPop, unlockAudio } from "./sound.js";

const YT_ICON_SVG =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="#ff0033" aria-hidden="true" style="display:block;flex:0 0 auto">' +
  '<path d="M23 7.1a3 3 0 0 0-2.1-2.1C19 4.5 12 4.5 12 4.5s-7 0-8.9.5A3 3 0 0 0 1 7.1C.5 9 .5 12 .5 12s0 3 .5 4.9a3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1c.5-1.9.5-4.9.5-4.9s0-3-.5-4.9z"/>' +
  '<polygon points="9.8,8.7 15.8,12 9.8,15.3" fill="#ffffff"/>' +
  "</svg>";

export function setupFigurePins({ camera, dom, container, anchors = [], onSelectFigure }) {
  const root = document.createElement("div");
  root.className = "sq-fig-pins";
  root.style.cssText = "position:absolute;inset:0;z-index:14;pointer-events:none;overflow:hidden;";
  container.appendChild(root);

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const wp = new THREE.Vector3();
  let time = 0;

  const items = anchors.map((anchor, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "sq-fig-pin";
    btn.dataset.figureId = anchor.id;
    btn.setAttribute("aria-label", `Watch ${anchor.name} on YouTube`);
    btn.title = `Watch ${anchor.name} on YouTube`;
    btn.style.cssText = [
      "position:absolute",
      "left:0",
      "top:0",
      "display:inline-flex",
      "align-items:center",
      "gap:5px",
      "padding:4px 9px 4px 6px",
      "border-radius:999px",
      "background:rgba(255,250,240,0.96)",
      `border:2px solid ${anchor.color}`,
      "box-shadow:0 6px 16px rgba(56,42,26,0.22),0 1px 0 rgba(255,255,255,0.9) inset",
      "color:#3d3124",
      "font:700 11px/1 'Fredoka',system-ui,sans-serif",
      "letter-spacing:0.15px",
      "white-space:nowrap",
      "cursor:pointer",
      "pointer-events:none",
      "opacity:0",
      "touch-action:manipulation",
      "will-change:transform,opacity",
      "transition:opacity 0.2s ease,box-shadow 0.16s ease,background 0.16s ease",
    ].join(";");

    const inner = document.createElement("span");
    inner.style.cssText = "display:inline-flex;align-items:center;gap:5px;pointer-events:none;";
    inner.innerHTML = `${YT_ICON_SVG}<span>${anchor.name}</span>`;

    // Cute tiny downward clay pointer stem connecting badge to the figure's head
    const tail = document.createElement("span");
    tail.style.cssText = [
      "position:absolute",
      "left:50%",
      "bottom:-6px",
      "width:8px",
      "height:8px",
      "margin-left:-4px",
      "background:rgba(255,250,240,0.96)",
      `border-right:2px solid ${anchor.color}`,
      `border-bottom:2px solid ${anchor.color}`,
      "transform:rotate(45deg)",
      "border-bottom-right-radius:2px",
      "pointer-events:none",
    ].join(";");

    btn.append(inner, tail);

    let hovered = false;
    btn.addEventListener("pointerenter", () => {
      hovered = true;
      btn.style.background = "#ffffff";
      btn.style.boxShadow = "0 10px 22px rgba(255,0,51,0.26), 0 4px 12px rgba(56,42,26,0.18)";
    });
    btn.addEventListener("pointerleave", () => {
      hovered = false;
      btn.style.background = "rgba(255,250,240,0.96)";
      btn.style.boxShadow = "0 6px 16px rgba(56,42,26,0.22),0 1px 0 rgba(255,255,255,0.9) inset";
    });
    btn.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
    });
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      unlockAudio();
      playPop({ pitch: 1.15 });
      const rect = dom.getBoundingClientRect();
      const bRect = btn.getBoundingClientRect();
      const screenX = bRect.left - rect.left + bRect.width * 0.5;
      const screenY = bRect.top - rect.top + bRect.height * 0.5;
      onSelectFigure?.({ id: anchor.id, screenX, screenY });
    });

    root.appendChild(btn);
    return {
      anchor,
      btn,
      phase: idx * 1.45,
      shown: false,
      isHovered: () => hovered,
    };
  });

  function setItemVisible(item, on) {
    if (item.shown === on) return;
    item.shown = on;
    item.btn.style.opacity = on ? "1" : "0";
    item.btn.style.pointerEvents = on ? "auto" : "none";
  }

  return {
    update(worldReady, dt) {
      if (!worldReady) {
        for (const item of items) setItemVisible(item, false);
        return;
      }
      time += dt;
      camera.updateMatrixWorld();
      const rect = dom.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      const still = reduced.matches;

      for (const item of items) {
        const { anchor, btn, phase } = item;
        if (!anchor.obj.visible || anchor.isHeld?.()) {
          setItemVisible(item, false);
          continue;
        }
        anchor.obj.getWorldPosition(wp);
        wp.y += anchor.pinY;
        wp.project(camera);

        const sx = (wp.x * 0.5 + 0.5) * w;
        const sy = (0.5 - wp.y * 0.5) * h;
        const minY = w < 680 ? 154 : 112;
        const maxY = h - (w < 680 ? 104 : 84);
        // Hide if behind camera or out of safe central play frame (never collide with top HUD or bottom dock)
        const inView = wp.z > -1 && wp.z < 1 && sx > 32 && sx < w - 32 && sy > minY && sy < maxY;
        if (!inView) {
          setItemVisible(item, false);
          continue;
        }

        setItemVisible(item, true);
        const bob = still ? 0 : Math.sin(time * 2.6 + phase) * 3.0;
        const sc = item.isHovered() ? 1.12 : 1.0;
        btn.style.transform = `translate(${Math.round(sx)}px, ${Math.round(sy - 8 + bob)}px) translate(-50%, -100%) scale(${sc})`;
      }
    },
    dispose() {
      root.remove();
    },
  };
}
