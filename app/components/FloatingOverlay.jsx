"use client";

import { useState } from "react";
import { SOCIALS, YOUTUBE_VIDEOS, CLAY_CLIPS } from "../../src/world/worldVideos.js";

const ALL_VIDEOS = [
  ...YOUTUBE_VIDEOS,
  ...CLAY_CLIPS.map((c) => ({
    ...c,
    kind: "clip",
    blurb: "Matte, hand-pinched clay story clip from the SQUISH Engine.",
  })),
];

const SQUISHIES_CATALOG = [
  {
    id: "squish-toy",
    name: "Squish Stress-Ball",
    subtitle: "Sunny Yellow Sphere · Joy & Curiosity",
    price: "$18",
    color: "#f7c83e",
    shape: "round",
    desc: "Slow-rise tactile matte-clay feel with raised eyes, 3-petal crown & calming squish bounce.",
  },
  {
    id: "smoosh-toy",
    name: "Smoosh Comfort Pad",
    subtitle: "Terra-Cotta Disc · Comfort & Safety",
    price: "$18",
    color: "#df6b53",
    shape: "disc",
    desc: "Flat, pocket-sized sensory clay pad with Smoosh's signature handprint dimple.",
  },
  {
    id: "plink-toy",
    name: "Plink Bouncy Teardrop",
    subtitle: "Cobalt Blue · Play & Surprise",
    price: "$16",
    color: "#3f7fd6",
    shape: "drop",
    desc: "Asymmetric-eyed mischievous teardrop squishy that pops right back up.",
  },
  {
    id: "stretch-toy",
    name: "Stretch Coil Noodle",
    subtitle: "Leaf Green · Thinking & Exploring",
    price: "$20",
    color: "#608c3e",
    shape: "coil",
    desc: "Bendable, twistable green clay-textured noodle buddy for fidgeting and building.",
  },
  {
    id: "herd-pack",
    name: "The Complete Herd 4-Pack",
    subtitle: "All 4 Characters + Rainbow Hill Mat",
    price: "$58",
    color: "linear-gradient(135deg,#f7c83e 0%,#df6b53 34%,#3f7fd6 67%,#608c3e 100%)",
    shape: "pack",
    badge: "BEST VALUE",
    desc: "Squish, Smoosh, Plink & Stretch together so kids can squish and rebuild every episode.",
  },
];

const SHOP_URL = process.env.NEXT_PUBLIC_SHOP_URL || "";

export default function FloatingOverlay() {
  const [stripOpen, setStripOpen] = useState(false);
  const [activeVideo, setActiveVideo] = useState(null);
  const [shopOpen, setShopOpen] = useState(false);
  const [selectedSquishy, setSelectedSquishy] = useState(SQUISHIES_CATALOG[4]);
  const [form, setForm] = useState({ name: "", email: "" });
  const [orderStatus, setOrderStatus] = useState("idle"); // idle | sending | sent | error

  const activeIdx = activeVideo ? ALL_VIDEOS.findIndex((v) => v.id === activeVideo.id) : -1;

  const stepVideo = (delta) => {
    if (activeIdx < 0) return;
    const next = ALL_VIDEOS[(activeIdx + delta + ALL_VIDEOS.length) % ALL_VIDEOS.length];
    setActiveVideo(next);
  };

  const submitReservation = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) return;
    setOrderStatus("sending");
    try {
      const r = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          item: `${selectedSquishy.name} (${selectedSquishy.price})`,
          source: "squishies-shop",
        }),
      });
      setOrderStatus(r.ok ? "sent" : "error");
    } catch {
      setOrderStatus("error");
    }
  };

  return (
    <>
      {/* FLOATING FOOTER OVERLAY */}
      <div className="sq-footer-wrap">
        {/* EXPANDABLE VIDEO STRIP */}
        {stripOpen && (
          <div className="sq-strip-panel" role="region" aria-label="YouTube Videos and Clay Clips">
            <div className="sq-strip-head">
              <div>
                <span className="sq-strip-eyebrow">YouTube Episodes &amp; Clay Clips</span>
                <span className="sq-strip-sub">Click any video to watch without leaving the Clay World</span>
              </div>
              <button type="button" className="sq-icon-close" onClick={() => setStripOpen(false)} aria-label="Close video strip">
                ✕
              </button>
            </div>
            <div className="sq-strip-scroll">
              {ALL_VIDEOS.map((vid) => (
                <button
                  type="button"
                  key={vid.id}
                  className="sq-vcard"
                  onClick={() => setActiveVideo(vid)}
                >
                  <div className="sq-vthumb">
                    {vid.kind === "clip" ? (
                      <video src={vid.src} muted loop autoPlay playsInline preload="metadata" />
                    ) : vid.thumb ? (
                      <img src={vid.thumb} alt={vid.title} />
                    ) : (
                      <div className="sq-yt-fallback">
                        <svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor" aria-hidden="true">
                          <polygon points="8,5 19,12 8,19" />
                        </svg>
                        <small>YouTube Feed</small>
                      </div>
                    )}
                    <span className="sq-vbadge" style={{ background: vid.color }}>
                      {vid.kind === "youtube" ? "YT" : "CLIP"}
                    </span>
                  </div>
                  <div className="sq-vmeta">
                    <div className="sq-vtitle">{vid.title}</div>
                    <div className="sq-vtag">{vid.tag}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* MAIN FLOATING FOOTER DOCK */}
        <footer className="sq-dock" aria-label="Floating world footer">
          <button
            type="button"
            className={`sq-dock-btn sq-btn-videos ${stripOpen ? "active" : ""}`}
            onClick={() => setStripOpen((v) => !v)}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="2" y="4" width="20" height="16" rx="3" />
              <polygon points="10,9 16,12 10,15" fill="currentColor" stroke="none" />
            </svg>
            <span>
              YouTube Videos
              <small className="sq-count">{ALL_VIDEOS.length}</small>
            </span>
          </button>

          <a
            className="sq-dock-btn sq-btn-yt"
            href={SOCIALS.ytSub}
            target="_blank"
            rel="noopener noreferrer"
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
              <path d="M23 7.1a3 3 0 0 0-2.1-2.1C19 4.5 12 4.5 12 4.5s-7 0-8.9.5A3 3 0 0 0 1 7.1C.5 9 .5 12 .5 12s0 3 .5 4.9a3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1c.5-1.9.5-4.9.5-4.9s0-3-.5-4.9zM9.8 15.2V8.8L15.6 12l-5.8 3.2z" />
            </svg>
            <span>Follow on YouTube</span>
          </a>

          <a
            className="sq-dock-btn sq-btn-tt"
            href={SOCIALS.tiktok}
            target="_blank"
            rel="noopener noreferrer"
          >
            <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true">
              <path d="M16.6 5.8A4.4 4.4 0 0 1 15.5 3h-3.1v12.4a2.6 2.6 0 1 1-1.8-2.5V9.7a5.7 5.7 0 1 0 4.9 5.7V9.1a7.4 7.4 0 0 0 4.3 1.4V7.4a4.4 4.4 0 0 1-3.2-1.6z" />
            </svg>
            <span>Follow on TikTok</span>
          </a>

          <button
            type="button"
            className="sq-dock-btn sq-btn-buy"
            onClick={() => {
              if (SHOP_URL) {
                window.open(SHOP_URL, "_blank", "noopener,noreferrer");
              } else {
                setShopOpen(true);
                setOrderStatus("idle");
              }
            }}
          >
            <span className="sq-clay-dot" />
            <span>Buy the Squishies</span>
          </button>
        </footer>
      </div>

      {/* VIDEO THEATER MODAL */}
      {activeVideo && (
        <div className="sq-modal-bg" onClick={() => setActiveVideo(null)}>
          <div className="sq-modal sq-theater" onClick={(e) => e.stopPropagation()}>
            <div className="sq-modal-top">
              <div>
                <span className="sq-pill-tag" style={{ background: activeVideo.color }}>
                  {activeVideo.tag}
                </span>
                <h3>{activeVideo.title}</h3>
              </div>
              <div className="sq-theater-nav">
                <button type="button" className="sq-mini-btn" onClick={() => stepVideo(-1)} aria-label="Previous video">
                  ← Prev
                </button>
                <button type="button" className="sq-mini-btn" onClick={() => stepVideo(1)} aria-label="Next video">
                  Next →
                </button>
                <button type="button" className="sq-icon-close" onClick={() => setActiveVideo(null)} aria-label="Close player">
                  ✕
                </button>
              </div>
            </div>

            <div className="sq-player-frame">
              {activeVideo.kind === "youtube" ? (
                <iframe
                  key={activeVideo.id}
                  src={activeVideo.embedUrl}
                  title={activeVideo.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
              ) : (
                <video key={activeVideo.id} src={activeVideo.src} controls autoPlay loop playsInline />
              )}
            </div>

            <div className="sq-modal-foot">
              <p>{activeVideo.blurb}</p>
              <div className="sq-foot-actions">
                <a className="sq-dock-btn sq-btn-yt" href={SOCIALS.ytSub} target="_blank" rel="noopener noreferrer">
                  <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true">
                    <polygon points="8,5 19,12 8,19" />
                  </svg>
                  <span>Subscribe on YouTube</span>
                </a>
                <a className="sq-dock-btn sq-btn-tt" href={SOCIALS.tiktok} target="_blank" rel="noopener noreferrer">
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true">
                    <path d="M16.6 5.8A4.4 4.4 0 0 1 15.5 3h-3.1v12.4a2.6 2.6 0 1 1-1.8-2.5V9.7a5.7 5.7 0 1 0 4.9 5.7V9.1a7.4 7.4 0 0 0 4.3 1.4V7.4a4.4 4.4 0 0 1-3.2-1.6z" />
                  </svg>
                  <span>TikTok</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BUY THE SQUISHIES SHOP MODAL */}
      {shopOpen && (
        <div className="sq-modal-bg" onClick={() => setShopOpen(false)}>
          <div className="sq-modal sq-shop" onClick={(e) => e.stopPropagation()}>
            <div className="sq-modal-top">
              <div>
                <span className="sq-pill-tag" style={{ background: "#f7c83e", color: "#4a3f33" }}>
                  OFFICIAL SQUISHIES DROP
                </span>
                <h3>Bring the Clay World home</h3>
              </div>
              <button type="button" className="sq-icon-close" onClick={() => setShopOpen(false)} aria-label="Close shop">
                ✕
              </button>
            </div>

            <div className="sq-shop-grid">
              <div className="sq-shop-list">
                {SQUISHIES_CATALOG.map((item) => {
                  const picked = selectedSquishy.id === item.id;
                  return (
                    <button
                      type="button"
                      key={item.id}
                      className={`sq-item ${picked ? "picked" : ""}`}
                      onClick={() => {
                        setSelectedSquishy(item);
                        setOrderStatus("idle");
                      }}
                    >
                      <span
                        className={`sq-item-swatch sq-sh-${item.shape}`}
                        style={{ background: item.color }}
                      />
                      <div className="sq-item-info">
                        <div className="sq-item-row">
                          <strong>{item.name}</strong>
                          <span className="sq-price">{item.price}</span>
                        </div>
                        <div className="sq-item-sub">{item.subtitle}</div>
                      </div>
                      {item.badge && <span className="sq-best">{item.badge}</span>}
                    </button>
                  );
                })}
              </div>

              <div className="sq-shop-checkout">
                <div className="sq-picked-preview">
                  <div
                    className={`sq-big-swatch sq-sh-${selectedSquishy.shape}`}
                    style={{ background: selectedSquishy.color }}
                  />
                  <h4>{selectedSquishy.name}</h4>
                  <div className="sq-big-price">{selectedSquishy.price}</div>
                  <p>{selectedSquishy.desc}</p>
                </div>

                {orderStatus === "sent" ? (
                  <div className="sq-order-ok">
                    <strong>Squishy reserved!</strong>
                    <p>
                      We logged your reservation for <b>{selectedSquishy.name}</b> and will email checkout details to{" "}
                      <b>{form.email}</b> as soon as the batch ships.
                    </p>
                  </div>
                ) : (
                  <form className="sq-order-form" onSubmit={submitReservation}>
                    <label>Reserve from Batch #1</label>
                    <input
                      type="text"
                      required
                      placeholder="Your name"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                    />
                    <input
                      type="email"
                      required
                      placeholder="you@domain.com"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                    />
                    <button type="submit" className="sq-submit-btn" disabled={orderStatus === "sending"}>
                      {orderStatus === "sending" ? "Reserving…" : `Reserve ${selectedSquishy.name} · ${selectedSquishy.price}`}
                    </button>
                    {orderStatus === "error" && (
                      <div className="sq-order-err">Could not send right now — please try again.</div>
                    )}
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
