"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import FloatingOverlay from "./FloatingOverlay";
import { WORLD_VIDEO_SPOTS } from "../../src/world/worldVideos.js";

const LOCATION_PILLS = [
  { key: "overview", label: "Whole World" },
  { key: "rainbowHill", label: "Rainbow Hill" },
  { key: "squishDome", label: "Squish's Dome" },
  { key: "plinkTeardrop", label: "Plink's Teardrop" },
  { key: "smooshSlab", label: "Smoosh's Slab" },
  { key: "stretchTower", label: "Stretch's Tower" },
  { key: "bounceField", label: "Bounce Field" },
  { key: "squishYard", label: "Squish Yard" },
  { key: "thePond", label: "The Pond" },
];

export default function ClayWorldExperience() {
  const hostRef = useRef(null);
  const apiRef = useRef(null);

  const [worldState, setWorldState] = useState("ball"); // ball | rollout | idle | rollback
  const [muted, setMuted] = useState(false);
  const [musicOn, setMusicOn] = useState(true);
  const [toast, setToast] = useState("Handcrafted Stop-Motion Clay World");
  const [activeLoc, setActiveLoc] = useState("overview");
  const [isStudio, setIsStudio] = useState(false);
  const [selectedSpot, setSelectedSpot] = useState(null); // { id, screenX, screenY, centered }

  useEffect(() => {
    const onEsc = (e) => {
      if (e.key === "Escape") setSelectedSpot(null);
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("studio")) setIsStudio(true);
    const el = hostRef.current;
    if (!el) return;
    let disposed = false;
    let instance = null;

    import("../../src/world/mountClayWorld.js").then(({ mountClayWorld }) => {
      if (disposed) return;
      instance = mountClayWorld(el, {
        onStateChange: (next) => {
          setWorldState(next);
          if (next !== "idle") setSelectedSpot(null);
          if (next === "ball") setToast("Handcrafted Stop-Motion Clay World");
          else if (next === "rollout") setToast("Squish! Squish! Building Clay World…");
          else if (next === "idle") setToast("Play with the clay friends · Tap a YouTube badge or house to watch!");
          else if (next === "rollback") setToast("Squishing Clay World back into Squish…");
        },
        onInteraction: (msg) => {
          if (msg) setToast(msg);
        },
        onSelect: (payload) => {
          if (!payload || !WORLD_VIDEO_SPOTS[payload.id]) {
            setSelectedSpot(null);
            return;
          }
          setSelectedSpot({
            id: payload.id,
            screenX: payload.screenX,
            screenY: payload.screenY,
            centered: !!payload.centered,
            nonce: Date.now(),
          });
        },
      });
      apiRef.current = instance;
      setMuted(instance.isMuted());
      setMusicOn(instance.isMusicEnabled());
    });

    return () => {
      disposed = true;
      if (instance) instance.dispose();
      apiRef.current = null;
    };
  }, []);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    apiRef.current?.setMuted(next);
  };

  const toggleMusic = () => {
    const next = !musicOn;
    setMusicOn(next);
    apiRef.current?.setMusicEnabled(next);
  };

  const handleToggleBall = () => {
    if (worldState === "ball") apiRef.current?.triggerRollout();
    else if (worldState === "idle") apiRef.current?.triggerCollapse();
  };

  const activeSpot = selectedSpot ? WORLD_VIDEO_SPOTS[selectedSpot.id] : null;

  const getPopupStyle = () => {
    if (!selectedSpot || typeof window === "undefined") return undefined;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (vw < 680) return undefined; // mobile uses clean centered bottom-sheet above dock
    if (selectedSpot.centered || typeof selectedSpot.screenX !== "number") {
      return { right: "22px", bottom: "94px" };
    }
    const cardW = 324;
    const cardH = 342;
    const padX = 18;
    const minTop = 114;
    const maxTop = Math.max(minTop, vh - cardH - 96);
    const left = Math.max(padX, Math.min(vw - cardW - padX, selectedSpot.screenX - cardW * 0.5));
    const preferAbove = selectedSpot.screenY - cardH - 18 >= minTop;
    const rawTop = preferAbove ? selectedSpot.screenY - cardH - 18 : selectedSpot.screenY + 24;
    const top = Math.max(minTop, Math.min(maxTop, rawTop));
    return { left: `${Math.round(left)}px`, top: `${Math.round(top)}px` };
  };

  return (
    <main className="sq-viewport">
      <style dangerouslySetInnerHTML={{ __html: EXPERIENCE_CSS }} />

      {/* 3D INTERACTIVE CLAY WORLD CANVAS */}
      <div ref={hostRef} className="sq-canvas-host" />

      {/* FLOATING TOP HUD + LOCATION BAR STACK (zero overlap on any viewport!) */}
      {!isStudio && (
      <div className="sq-top-stack">
      <header className="sq-top-hud">
        <div className="sq-hud-left">
          <div className="sq-brand-pill">
            <span className="sq-dot" />
            <span>SQUISH</span>
            <small>CLAY WORLD</small>
          </div>
          <div className="sq-toast-pill">{toast}</div>
        </div>

        <div className="sq-hud-right">
          {(worldState === "ball" || worldState === "idle") && (
            <button type="button" className="sq-hud-btn sq-hud-primary" onClick={handleToggleBall}>
              {worldState === "ball" ? "Squish to Open!" : "Squish & Rebuild (R)"}
            </button>
          )}
          <button
            type="button"
            className="sq-hud-btn"
            onClick={toggleMusic}
            title="Toggle nursery music bed"
          >
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 18V5l12-2v13" />
              <circle cx="6" cy="18" r="3" />
              <circle cx="18" cy="16" r="3" />
            </svg>
            <span>{musicOn ? "Music" : "Music Off"}</span>
          </button>
          <button
            type="button"
            className="sq-hud-btn"
            onClick={toggleMute}
            aria-label={muted ? "Unmute audio" : "Mute audio"}
            title="Mute / Unmute (M)"
          >
            {muted ? (
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M11 5 6 9H3v6h3l5 4z" />
                <path d="m22 9-6 6" />
                <path d="m16 9 6 6" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M11 5 6 9H3v6h3l5 4z" />
                <path d="M15.5 8.5a5 5 0 0 1 0 7" />
                <path d="M18.5 5.5a9 9 0 0 1 0 13" />
              </svg>
            )}
          </button>
          <Link href="/engine" className="sq-hud-btn">
            Engine Room →
          </Link>
        </div>
      </header>

      {/* LOCATION CAMERA JUMP PILLS (when world is rolled out) */}
      {worldState === "idle" && (
        <nav className="sq-loc-bar" aria-label="Clay World locations">
          {LOCATION_PILLS.map((loc) => (
            <button
              type="button"
              key={loc.key}
              className={`sq-loc-pill ${activeLoc === loc.key ? "on" : ""}`}
              onClick={() => {
                setActiveLoc(loc.key);
                apiRef.current?.focusLocation(loc.key);
              }}
            >
              {loc.label}
            </button>
          ))}
        </nav>
      )}
      </div>
      )}

      {/* INTERACTIVE HOUSE / ELEMENT YOUTUBE POP-UP CARD */}
      {!isStudio && worldState === "idle" && activeSpot && (
        <aside
          key={`${activeSpot.id}-${selectedSpot?.nonce ?? 0}`}
          className="sq-yt-popup"
          style={getPopupStyle()}
          role="dialog"
          aria-label={`${activeSpot.name} — YouTube video`}
        >
          <div className="sq-yt-media-wrap">
            <a
              className="sq-yt-media"
              href={activeSpot.youtubeUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Come and watch ${activeSpot.videoTitle} on YouTube`}
            >
              <video
                key={activeSpot.clipSrc}
                src={activeSpot.clipSrc}
                poster={activeSpot.thumb}
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
              />
              <span className="sq-yt-play-badge" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                  <polygon points="8,5 19,12 8,19" />
                </svg>
              </span>
              <span
                className="sq-yt-spot-tag"
                style={{
                  background: activeSpot.color,
                  color: activeSpot.textDark ? "#3b2f21" : "#fff",
                }}
              >
                {activeSpot.badge}
              </span>
            </a>
            <button
              type="button"
              className="sq-yt-close"
              onClick={() => setSelectedSpot(null)}
              aria-label="Close video popup"
            >
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" aria-hidden="true">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="sq-yt-body">
            <div className="sq-yt-heading-row">
              <h3>{activeSpot.name}</h3>
            </div>
            <div className="sq-yt-ep-title">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="#ff0033" aria-hidden="true">
                <path d="M23 7.1a3 3 0 0 0-2.1-2.1C19 4.5 12 4.5 12 4.5s-7 0-8.9.5A3 3 0 0 0 1 7.1C.5 9 .5 12 .5 12s0 3 .5 4.9a3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1c.5-1.9.5-4.9.5-4.9s0-3-.5-4.9zM9.8 15.2V8.8L15.6 12l-5.8 3.2z" />
              </svg>
              <span>{activeSpot.videoTitle}</span>
            </div>
            <p className="sq-yt-blurb">{activeSpot.blurb}</p>

            <a
              className="sq-yt-cta"
              href={activeSpot.youtubeUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
                <path d="M23 7.1a3 3 0 0 0-2.1-2.1C19 4.5 12 4.5 12 4.5s-7 0-8.9.5A3 3 0 0 0 1 7.1C.5 9 .5 12 .5 12s0 3 .5 4.9a3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1c.5-1.9.5-4.9.5-4.9s0-3-.5-4.9zM9.8 15.2V8.8L15.6 12l-5.8 3.2z" />
              </svg>
              <span>Come and watch</span>
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M7 17 17 7M9 7h8v8" />
              </svg>
            </a>
          </div>
        </aside>
      )}

      {/* FLOATING FOOTER OVERLAY: YOUTUBE VIDEOS, FOLLOW YOUTUBE, FOLLOW TIKTOK, BUY SQUISHIES */}
      {!isStudio && <FloatingOverlay />}
    </main>
  );
}

const EXPERIENCE_CSS = `
.sq-viewport {
  position: relative;
  width: 100vw;
  height: 100dvh;
  overflow: hidden;
  background: #f2e2ca;
  font-family: 'Nunito', system-ui, sans-serif;
  color: #4a3f33;
  user-select: none;
}
.sq-canvas-host {
  position: absolute;
  inset: 0;
  z-index: 1;
  touch-action: none;
}

/* TOP HUD + LOCATION BAR STACK */
.sq-top-stack {
  position: absolute;
  top: 14px;
  left: 16px;
  right: 16px;
  z-index: 20;
  display: flex;
  flex-direction: column;
  gap: 8px;
  pointer-events: none;
}
.sq-top-hud {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  pointer-events: none;
  flex-wrap: wrap;
}
.sq-hud-left, .sq-hud-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  pointer-events: none;
}
.sq-brand-pill, .sq-toast-pill, .sq-hud-btn {
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: rgba(255, 250, 240, 0.88);
  backdrop-filter: blur(12px);
  border: 1.5px solid rgba(74, 63, 51, 0.12);
  border-radius: 999px;
  box-shadow: 0 8px 22px rgba(74, 63, 51, 0.14);
  color: #4a3f33;
  text-decoration: none;
}
.sq-brand-pill {
  padding: 8px 16px;
  font-family: 'Fredoka', system-ui, sans-serif;
  font-weight: 700;
  font-size: 1.05rem;
}
.sq-brand-pill small {
  font-family: 'Nunito', sans-serif;
  font-size: 0.66rem;
  font-weight: 800;
  letter-spacing: 0.8px;
  background: #efe0c6;
  padding: 2px 8px;
  border-radius: 999px;
  color: #7a6c59;
}
.sq-dot {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: #f7c83e;
  box-shadow: 0 0 0 3px rgba(247, 200, 62, 0.35);
}
.sq-toast-pill {
  padding: 8px 14px;
  font-size: 0.84rem;
  font-weight: 700;
  color: #6b5c4a;
  max-width: min(520px, 90vw);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sq-hud-btn {
  padding: 8px 14px;
  font-family: 'Fredoka', system-ui, sans-serif;
  font-weight: 600;
  font-size: 0.86rem;
  cursor: pointer;
  transition: transform 0.14s ease, background 0.15s ease;
}
.sq-hud-btn:hover { transform: translateY(-2px); background: #fffaf0; }
.sq-hud-primary {
  background: #f7c83e;
  border-color: rgba(74, 63, 51, 0.18);
}
.sq-hud-primary:hover { background: #fbd152; }

/* LOCATION JUMP BAR */
.sq-loc-bar {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 6px;
  padding: 2px 4px;
  pointer-events: none;
}
@media (max-width: 720px) {
  .sq-loc-bar {
    justify-content: flex-start;
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
    pointer-events: auto;
  }
  .sq-loc-bar::-webkit-scrollbar { display: none; }
}
.sq-loc-pill {
  pointer-events: auto;
  flex: 0 0 auto;
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid rgba(74, 63, 51, 0.14);
  background: rgba(255, 250, 240, 0.78);
  backdrop-filter: blur(8px);
  color: #5d4f40;
  font-family: 'Nunito', sans-serif;
  font-weight: 800;
  font-size: 0.76rem;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(74, 63, 51, 0.1);
  transition: transform 0.14s ease, background 0.14s ease;
}
.sq-loc-pill:hover { transform: translateY(-1px); background: #fffaf0; }
.sq-loc-pill.on { background: #4a3f33; color: #fffaf0; border-color: #4a3f33; }

/* INTERACTIVE HOUSE / ELEMENT YOUTUBE POP-UP CARD */
@keyframes sqPopIn {
  0% { opacity: 0; transform: scale(0.84) translateY(14px); }
  70% { opacity: 1; transform: scale(1.03) translateY(-2px); }
  100% { opacity: 1; transform: scale(1) translateY(0); }
}
.sq-yt-popup,
.sq-yt-popup * {
  box-sizing: border-box;
}
.sq-yt-popup {
  position: absolute;
  z-index: 42;
  width: min(324px, calc(100vw - 28px));
  background: rgba(255, 250, 240, 0.96);
  backdrop-filter: blur(14px);
  border-radius: 24px;
  padding: 10px;
  border: 2px solid rgba(74, 63, 51, 0.14);
  box-shadow: 0 22px 48px rgba(48, 34, 18, 0.28), 0 4px 14px rgba(48, 34, 18, 0.12);
  animation: sqPopIn 0.28s cubic-bezier(0.22, 1.28, 0.36, 1) both;
  pointer-events: auto;
}
.sq-yt-media-wrap {
  position: relative;
  border-radius: 16px;
  overflow: hidden;
  background: #2b2219;
  aspect-ratio: 16 / 9;
}
.sq-yt-media {
  position: relative;
  display: block;
  width: 100%;
  height: 100%;
  text-decoration: none;
}
.sq-yt-media video,
.sq-yt-media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.sq-yt-play-badge {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: rgba(255, 0, 51, 0.92);
  color: #fff;
  display: grid;
  place-items: center;
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.32), 0 0 0 4px rgba(255, 255, 255, 0.28);
  transition: transform 0.16s ease, background 0.16s ease;
}
.sq-yt-media:hover .sq-yt-play-badge {
  transform: translate(-50%, -50%) scale(1.1);
  background: #ff0033;
}
.sq-yt-spot-tag {
  position: absolute;
  top: 9px;
  left: 9px;
  padding: 3px 10px;
  border-radius: 999px;
  font-family: 'Nunito', sans-serif;
  font-size: 0.68rem;
  font-weight: 800;
  letter-spacing: 0.5px;
  text-transform: uppercase;
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.22);
}
.sq-yt-close {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: 1.5px solid rgba(255, 255, 255, 0.35);
  background: rgba(42, 32, 22, 0.72);
  color: #fffaf0;
  font-size: 0.85rem;
  font-weight: 800;
  cursor: pointer;
  display: grid;
  place-items: center;
  backdrop-filter: blur(6px);
  transition: transform 0.14s ease, background 0.14s ease;
}
.sq-yt-close:hover {
  transform: scale(1.08);
  background: rgba(42, 32, 22, 0.92);
}
.sq-yt-body {
  padding: 11px 6px 4px;
}
.sq-yt-heading-row h3 {
  font-family: 'Fredoka', system-ui, sans-serif;
  font-weight: 700;
  font-size: 1.18rem;
  line-height: 1.15;
  color: #3d3124;
  margin: 0 0 4px;
}
.sq-yt-ep-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.82rem;
  font-weight: 800;
  color: #5b4c3d;
  margin-bottom: 6px;
}
.sq-yt-blurb {
  font-size: 0.82rem;
  line-height: 1.38;
  font-weight: 600;
  color: #746453;
  margin: 0 0 12px;
}
.sq-yt-cta {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  width: 100%;
  padding: 11px 16px;
  border-radius: 999px;
  background: #ff0033;
  color: #fff;
  text-decoration: none;
  font-family: 'Fredoka', system-ui, sans-serif;
  font-weight: 700;
  font-size: 1.02rem;
  letter-spacing: 0.2px;
  box-shadow: 0 8px 20px rgba(255, 0, 51, 0.3), inset 0 -2px 0 rgba(0, 0, 0, 0.14);
  transition: transform 0.15s ease, box-shadow 0.15s ease, background 0.15s ease;
}
.sq-yt-cta:hover {
  transform: translateY(-2px);
  background: #e4002e;
  box-shadow: 0 12px 24px rgba(255, 0, 51, 0.36), inset 0 -2px 0 rgba(0, 0, 0, 0.14);
}
.sq-yt-cta:active {
  transform: translateY(0) scale(0.98);
}
.sq-yt-arrow {
  font-size: 0.95rem;
  opacity: 0.92;
}
@media (max-width: 679px) {
  .sq-yt-popup {
    left: 50% !important;
    right: auto !important;
    top: auto !important;
    bottom: 106px !important;
    transform: translateX(-50%);
    animation: none;
  }
}

/* FLOATING FOOTER OVERLAY */
.sq-footer-wrap {
  position: absolute;
  left: 16px;
  right: 16px;
  bottom: 16px;
  z-index: 30;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  pointer-events: none;
}
.sq-dock {
  pointer-events: auto;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  flex-wrap: wrap;
  padding: 10px 14px;
  border-radius: 999px;
  background: rgba(255, 250, 240, 0.9);
  backdrop-filter: blur(14px);
  border: 1.5px solid rgba(74, 63, 51, 0.14);
  box-shadow: 0 18px 40px rgba(74, 63, 51, 0.22);
}
.sq-dock-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 18px;
  border-radius: 999px;
  border: none;
  font-family: 'Fredoka', system-ui, sans-serif;
  font-weight: 600;
  font-size: 0.94rem;
  cursor: pointer;
  text-decoration: none;
  color: #4a3f33;
  background: #efe0c6;
  transition: transform 0.15s ease, box-shadow 0.15s ease, background 0.15s ease;
  box-shadow: 0 4px 12px rgba(74, 63, 51, 0.1);
}
.sq-dock-btn:hover { transform: translateY(-2px); box-shadow: 0 8px 18px rgba(74, 63, 51, 0.18); }
.sq-btn-videos.active { background: #4a3f33; color: #fffaf0; }
.sq-btn-yt { background: #ff0033; color: #fff; }
.sq-btn-tt { background: #1e1b18; color: #fff; }
.sq-btn-buy { background: #f7c83e; color: #4a3f33; }
.sq-count {
  display: inline-block;
  margin-left: 6px;
  padding: 1px 7px;
  border-radius: 999px;
  background: rgba(74, 63, 51, 0.14);
  font-size: 0.74rem;
}
.sq-btn-videos.active .sq-count { background: rgba(255, 250, 240, 0.22); }
.sq-clay-dot {
  width: 13px;
  height: 13px;
  border-radius: 50%;
  background: #df6b53;
  box-shadow: inset -2px -2px 4px rgba(0, 0, 0, 0.2);
}

/* EXPANDABLE VIDEO STRIP */
.sq-strip-panel {
  pointer-events: auto;
  width: min(1040px, calc(100vw - 24px));
  background: rgba(255, 250, 240, 0.94);
  backdrop-filter: blur(14px);
  border-radius: 26px;
  padding: 14px 16px 16px;
  border: 1.5px solid rgba(74, 63, 51, 0.14);
  box-shadow: 0 22px 48px rgba(74, 63, 51, 0.25);
}
.sq-strip-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}
.sq-strip-eyebrow {
  font-family: 'Fredoka', sans-serif;
  font-weight: 700;
  font-size: 1rem;
  margin-right: 10px;
}
.sq-strip-sub {
  font-size: 0.82rem;
  font-weight: 700;
  color: #7a6c59;
}
.sq-icon-close {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: none;
  background: #efe0c6;
  color: #4a3f33;
  font-weight: 800;
  cursor: pointer;
  display: grid;
  place-items: center;
}
.sq-strip-scroll {
  display: flex;
  gap: 12px;
  overflow-x: auto;
  padding-bottom: 6px;
}
.sq-vcard {
  flex: 0 0 186px;
  background: #fffcf5;
  border: 1.5px solid rgba(74, 63, 51, 0.1);
  border-radius: 18px;
  overflow: hidden;
  text-align: left;
  cursor: pointer;
  padding: 0;
  box-shadow: 0 6px 16px rgba(74, 63, 51, 0.1);
  transition: transform 0.16s ease;
}
.sq-vcard:hover { transform: translateY(-4px); }
.sq-vthumb {
  position: relative;
  aspect-ratio: 16 / 10;
  background: #2c241d;
  overflow: hidden;
}
.sq-vthumb video, .sq-vthumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.sq-yt-fallback {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #fff;
  background: linear-gradient(135deg, #ff0033, #df6b53);
  font-family: 'Fredoka', sans-serif;
}
.sq-yt-fallback span { font-size: 1.6rem; }
.sq-vbadge {
  position: absolute;
  top: 8px;
  left: 8px;
  padding: 2px 8px;
  border-radius: 999px;
  color: #fff;
  font-weight: 800;
  font-size: 0.68rem;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.25);
}
.sq-vmeta { padding: 8px 10px 10px; }
.sq-vtitle {
  font-family: 'Fredoka', sans-serif;
  font-weight: 600;
  font-size: 0.86rem;
  color: #4a3f33;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sq-vtag { font-size: 0.74rem; font-weight: 700; color: #7a6c59; }

/* MODALS */
.sq-modal-bg {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: rgba(45, 36, 28, 0.56);
  backdrop-filter: blur(6px);
  display: grid;
  place-items: center;
  padding: 18px;
}
.sq-modal {
  width: min(860px, 100%);
  max-height: 90dvh;
  overflow-y: auto;
  background: #fffaf0;
  border-radius: 28px;
  padding: 22px;
  box-shadow: 0 28px 64px rgba(34, 26, 18, 0.35);
  border: 2px solid rgba(74, 63, 51, 0.12);
}
.sq-modal-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}
.sq-modal-top h3 { font-family: 'Fredoka', sans-serif; font-size: 1.45rem; margin-top: 6px; }
.sq-pill-tag {
  display: inline-block;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 800;
  color: #fff;
  letter-spacing: 0.6px;
}
.sq-theater-nav { display: flex; align-items: center; gap: 8px; }
.sq-mini-btn {
  padding: 6px 12px;
  border-radius: 999px;
  border: none;
  background: #efe0c6;
  color: #4a3f33;
  font-weight: 800;
  font-size: 0.8rem;
  cursor: pointer;
}
.sq-player-frame {
  position: relative;
  aspect-ratio: 16 / 9;
  border-radius: 18px;
  overflow: hidden;
  background: #000;
}
.sq-player-frame iframe, .sq-player-frame video {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border: 0;
}
.sq-modal-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-top: 14px;
  flex-wrap: wrap;
}
.sq-modal-foot p { color: #7a6c59; font-weight: 600; font-size: 0.92rem; max-width: 480px; }
.sq-foot-actions { display: flex; gap: 8px; flex-wrap: wrap; }

/* SHOP MODAL */
.sq-shop-grid {
  display: grid;
  grid-template-columns: 1.15fr 1fr;
  gap: 18px;
}
@media (max-width: 720px) {
  .sq-shop-grid { grid-template-columns: 1fr; }
  .sq-toast-pill { display: none; }
  .sq-dock { border-radius: 24px; padding: 10px; gap: 8px; }
  .sq-dock-btn { padding: 9px 13px; font-size: 0.84rem; }
}
.sq-shop-list { display: flex; flex-direction: column; gap: 10px; }
.sq-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 18px;
  border: 2px solid rgba(74, 63, 51, 0.1);
  background: #f8f0df;
  text-align: left;
  cursor: pointer;
  transition: transform 0.12s ease, border-color 0.12s ease;
}
.sq-item.picked {
  border-color: #4a3f33;
  background: #fffcf6;
  transform: translateX(3px);
}
.sq-item-swatch {
  width: 38px;
  height: 38px;
  flex: 0 0 38px;
  box-shadow: inset -4px -5px 8px rgba(0, 0, 0, 0.18), inset 3px 4px 6px rgba(255, 255, 255, 0.35);
}
.sq-sh-round { border-radius: 50%; }
.sq-sh-disc { border-radius: 50%; transform: scaleY(0.62); }
.sq-sh-drop { border-radius: 60% 60% 50% 50% / 75% 75% 40% 40%; }
.sq-sh-coil { border-radius: 42% 58% 48% 52% / 55% 45% 55% 45%; }
.sq-sh-pack { border-radius: 12px; }
.sq-item-info { flex: 1; min-width: 0; }
.sq-item-row { display: flex; justify-content: space-between; gap: 8px; font-family: 'Fredoka', sans-serif; color: #4a3f33; }
.sq-price { font-weight: 700; color: #df6b53; }
.sq-item-sub { font-size: 0.78rem; font-weight: 700; color: #7a6c59; }
.sq-best {
  position: absolute;
  top: -8px;
  right: 12px;
  background: #608c3e;
  color: #fff;
  font-size: 0.65rem;
  font-weight: 800;
  padding: 2px 8px;
  border-radius: 999px;
}
.sq-shop-checkout {
  background: #f4ead6;
  border-radius: 22px;
  padding: 18px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 14px;
}
.sq-picked-preview { text-align: center; }
.sq-big-swatch {
  width: 78px;
  height: 78px;
  margin: 0 auto 10px;
  box-shadow: inset -8px -10px 16px rgba(0, 0, 0, 0.16), inset 6px 8px 14px rgba(255, 255, 255, 0.38);
}
.sq-picked-preview h4 { font-family: 'Fredoka', sans-serif; font-size: 1.2rem; }
.sq-big-price { font-family: 'Fredoka', sans-serif; font-weight: 700; font-size: 1.35rem; color: #df6b53; margin: 2px 0 8px; }
.sq-picked-preview p { font-size: 0.88rem; color: #6b5c4a; font-weight: 600; }
.sq-order-form { display: flex; flex-direction: column; gap: 8px; }
.sq-order-form label { font-weight: 800; font-size: 0.78rem; text-transform: uppercase; letter-spacing: 0.8px; color: #7a6c59; }
.sq-order-form input {
  padding: 10px 14px;
  border-radius: 12px;
  border: 1.5px solid rgba(74, 63, 51, 0.16);
  background: #fffcf6;
  font-family: 'Nunito', sans-serif;
  font-size: 0.92rem;
  color: #4a3f33;
}
.sq-submit-btn {
  margin-top: 4px;
  padding: 12px 16px;
  border-radius: 999px;
  border: none;
  background: #f7c83e;
  color: #4a3f33;
  font-family: 'Fredoka', sans-serif;
  font-weight: 700;
  font-size: 0.96rem;
  cursor: pointer;
  box-shadow: 0 6px 16px rgba(74, 63, 51, 0.14);
}
.sq-submit-btn:disabled { opacity: 0.65; cursor: wait; }
.sq-order-ok {
  background: #e5f2dc;
  border: 1.5px solid #608c3e;
  color: #2f4d1a;
  padding: 12px 14px;
  border-radius: 14px;
  font-size: 0.88rem;
}
.sq-order-err { color: #b83724; font-weight: 700; font-size: 0.82rem; }
`;
