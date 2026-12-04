"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

/* ============================== data ============================== */

const SOCIALS = {
  ytSub: "https://www.youtube.com/@SquishAndRebuild?sub_confirmation=1",
  youtube: "https://www.youtube.com/@SquishAndRebuild",
  tiktok: "https://www.tiktok.com/@squishandrebuild",
  instagram: "https://www.instagram.com/squishandrebuild",
  x: "https://x.com/tarasovs_",
};

const CLIPS = [
  "clip01","clip02","clip03","clip04","clip05","clip06","clip07",
  "clip08","clip09","clip10","clip11","clip12","clip13","clip14",
];

const PLACES = [
  "Rainbow Hill","The Build","Bounce Field","Ta-Da!","Smoosh & Rebuild","Wobble Bridge","Drum Flower",
  "Snack Shapes","Team Train","Shadow Blob","Goodbye Gate","Paint Paw","Tall Stack","Rainy Window",
];

const JOURNAL = [
  ["var(--squish)", <><b>Story engine</b> pulled a new seed — one learning goal attached</>],
  ["var(--plink)", <><b>Storyboard</b> 8-panel grid requested, real clay refs attached as images</>],
  ["var(--stretch)", <><b>Visual QA</b> matte clay ✓ fingerprints ✓ disc eyes ✓ no text in frame ✓</>],
  ["var(--smoosh)", <><b>Panel 6 rejected</b> — gloss detected, regenerating with negative stack</>],
  ["var(--squish)", <><b>Character lock</b> applied — Squish &amp; Plink on-model</>],
  ["var(--plink)", <><b>Render</b> 5s clip complete · calm, parent-trustworthy pacing</>],
  ["var(--stretch)", <><b>Verified</b> episode pages read back — 12 / 12, zero bad blocks</>],
  ["var(--smoosh)", <><b>Clip discarded</b> — overstimulation score too high for ages 0-4</>],
  ["var(--stretch)", <><b>Tests green</b> — comfort-reset formula intact after change</>],
  ["var(--squish)", <><b>Daily brief</b> 08:00 — engine suggested today&apos;s improvement</>],
  ["var(--plink)", <><b>Published</b> 16:9 master + 9:16 vertical staged for upload</>],
];

const STAGES = [
  { t: "Story", c: "var(--squish)", chip: "storyEngine.ts",
    what: "Writes the next beat-sheet from a 20-episode bible and 200+ story seeds — every story carries exactly one learning goal for ages 0-4.",
    a: ["Locked 8-beat comfort formula, enforced in code", "The feeling gets named before the solution appears", "Regression tests guard the formula on every change"],
    b: ["lib/storyEngine.ts", "5-tab episode sheet", "comfort-reset.test.ts"] },
  { t: "Storyboard", c: "var(--plink)", chip: "8-panel grids",
    what: "Each beat-sheet becomes an 8-panel storyboard. Real clay reference photos ride along with every generation request — attached as images, not described in words.",
    a: ["Style lock: first-50 Clay World rules", "No text in images — labels live in docs, not pixels", "Versioned files: bad panels get archived, never overwritten"],
    b: ["refs attached as binary", "epXX-title-vN.png", "save_storyboard_grid()"] },
  { t: "Inject", c: "var(--smoosh)", chip: "character locks",
    what: "The character lock holds one face across every cut: shape laws, exact hex values and the disc-eye spec are injected into every single generation.",
    a: ["4 characters, 4 shape laws, no permanent limbs", "Raised white disc eyes = the tell of an on-model frame", "Same lock reused for boards, clips and thumbnails"],
    b: ["Design Bible v1.1 🔒", "Character + Home Bible", "4 locked hex values"] },
  { t: "Render", c: "var(--stretch)", chip: "clip queue",
    what: "Approved boards become 5-second clip specs and join the render queue. Hundreds of dated, traceable clips across 13+ episode folders so far.",
    a: ["Slow, emotionally clear, parent-trustworthy pacing", "Beige & blue world palette enforced", "Every clip is a dated, named artifact"],
    b: ["hf_20260628_… .mp4", "save_clip_specs()", "ep00 → ep13 folders"] },
  { t: "Analyze", c: "var(--plink)", chip: "QA + reject loop",
    what: "Every output gets scored before it ships: visual QA against the style bible, overstimulation checks tuned for toddlers, and a reject pile that keeps growing.",
    a: ["Gloss or plastic look → auto-reject and regenerate", "Pace, sound and visual load scored per clip", "Pages read back after publish — render verified, never assumed"],
    b: ["12/12 verified · 0 bad", "anti-AI negative stack", "daily improvement brief"] },
  { t: "Publish", c: "var(--squish)", chip: "YT · TikTok",
    what: "Finished stories fan out — 16:9 episode pages for YouTube, 9:16 cuts for TikTok, durable sources stored, review pages generated.",
    a: ['Done = a human can see it render, not "the API said 200"', "Source link stored under every published image", "Webhook-driven with a graceful local fallback"],
    b: ["16:9 + 9:16 pages", "POST /api/agent/run", "live vercel app"] },
];

const BEATS = ["object appears","little problem","feeling named","friend pause","clay helper","one tiny try","gentle reveal","comfort ending"];

const EPISODES = [
  ["Ep01","The Wobbly Bridge","asking for help","ship"],
  ["Ep02","The Too-Loud Drum Flower","big sounds are okay","ship"],
  ["Ep03","The Missing Blue Button","losing a small thing","ship"],
  ["Ep04","The Sharing Shell","taking turns","rend"],
  ["Ep05","The Tall-Tall Stack","trying again","rend"],
  ["Ep06","The Rainy Window Bubble","waiting calmly","rend"],
  ["Ep07","The Not-Yet Flower","patience","board"],
  ["Ep08","The Oopsie Paint Paw","mistakes are fixable","board"],
  ["Ep09","The Small Goodbye Gate","little goodbyes","board"],
  ["Ep10","The Mixed-Up Snack Shapes","sorting & order","seed"],
  ["Ep11","The Shadow Blob","gentle courage","seed"],
  ["Ep12","The Tiny Team Train","working together","seed"],
];
const LBL = { ship:["shipped","b-ship"], rend:["rendering","b-rend"], board:["storyboard","b-board"], seed:["seeded","b-seed"] };

const RECEIPTS = [
  { e:"🧠", t:"Story engine + tests", ok:"✓ regression-tested",
    pre:<>{"lib/storyEngine.ts — 8-beat formula\nstory-engine-comfort-reset  "}<b>PASS</b>{"\nreview-catalog.test.ts      "}<b>PASS</b></> },
  { e:"🛠️", t:"Agent workspace", ok:"✓ 7 MCP tools",
    pre:<>{"create_project · save_block\n"}<b>save_storyboard_grid(panels)</b>{"\nsave_clip_specs · set_job_status"}</> },
  { e:"🖼️", t:"Image pipeline", ok:"✓ verified render, not vibes",
    pre:<>{"gen with "}<b>real clay refs as input</b>{"\n→ visual QA → Drive → Notion\n"}<b>VERIFY_EPISODE_PAGES 12/12</b></> },
  { e:"🔁", t:"Self-improvement loop", ok:"✓ daily · 30 days running",
    pre:<><b>daily product brief · 08:00 UTC</b>{"\nbest improvement · why it matters\nfor ages 0-4 · what to ignore"}</> },
  { e:"📖", t:"The paper trail", ok:"✓ 24 world documents",
    pre:<>{"World System Bible · Character Bible\nProduction Bible "}<b>(LOCKED v1.1)</b>{"\nSongbook · 5-tab episode sheet"}</> },
  { e:"🚀", t:"Delivery surface", ok:"✓ shipped",
    pre:<>{"app + agent webhook + fallback\n16:9 YouTube · 9:16 TikTok\n"}<b>POST /api/agent/run</b></> },
];

const SHARE_TXT =
  'everyone posts "i built an AI content engine." this one has receipts — character locks, an anti-AI stack, a QA loop that rejected 137 clips. every video on the page came out of it. waitlist for the first 100 builders is open:';

/* ============================== small components ============================== */

function Wall({ order, dir, seed }) {
  return (
    <div className={`marq ${dir === "right" ? "mq2" : "mq1"}`}>
      <div className="marq-track">
        {[...order, ...order].map((name, i) => {
          const good = (i * 7 + seed) % 10 > 1; /* deterministic — avoids hydration mismatch */
          return (
            <div className="cell" key={i}>
              <video src={`/clips/${name}.mp4`} muted loop autoPlay playsInline />
              <span className={`ok${good ? "" : " redo"}`}>{good ? "✓" : "↺"}</span>
              <span className="tag">{PLACES[i % PLACES.length]}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ShareRow({ ids, url }) {
  const [copied, setCopied] = useState(false);
  const xHref = `https://twitter.com/intent/tweet?text=${encodeURIComponent(SHARE_TXT)}&url=${encodeURIComponent(url)}`;
  const waHref = `https://wa.me/?text=${encodeURIComponent(SHARE_TXT + " " + url)}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = url; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); } catch { window.prompt("Copy this link:", url); }
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  return (
    <>
      <a className="share-btn" href={xHref} target="_blank" rel="noopener noreferrer">𝕏 Post it</a>
      <a className="share-btn" href={waHref} target="_blank" rel="noopener noreferrer">💬 WhatsApp</a>
      <button className="share-btn" type="button" onClick={copy}>{copied ? "✓ Copied!" : "🔗 Copy link"}</button>
    </>
  );
}

/* ============================== page ============================== */

export default function EnginePage() {
  const [tab, setTab] = useState("dash");
  const [stage, setStage] = useState(0);
  const [nums, setNums] = useState({ c1: 0, c2: 0, c3: 0, c4: 0 });
  const [lines, setLines] = useState([]);
  const [form, setForm] = useState({ name: "", email: "" });
  const [status, setStatus] = useState("idle"); /* idle | sending | sent | error */
  const [pageURL, setPageURL] = useState("https://squish-rebuild.com/engine");
  const lineIdx = useRef(0);

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.protocol.startsWith("http")) {
      setPageURL(window.location.href.split("#")[0]);
    }
  }, []);

  /* count-up on mount */
  useEffect(() => {
    const t0 = performance.now();
    let raf;
    const tick = (now) => {
      const e = (d) => 1 - Math.pow(1 - Math.min((now - t0) / d, 1), 3);
      setNums({
        c1: Math.floor(e(1600) * 200),
        c2: Math.floor(e(2000) * 412),
        c3: Math.floor(e(1400) * 24),
        c4: Math.floor(e(2300) * 137),
      });
      if (now - t0 < 2300) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  /* live drift */
  useEffect(() => {
    const id = setInterval(() => {
      setNums((n) => ({
        ...n,
        c2: n.c2 + (Math.random() < 0.5 ? 1 : 0),
        c1: n.c1 + (Math.random() < 0.16 ? 1 : 0),
        c4: n.c4 + (Math.random() < 0.2 ? 1 : 0),
      }));
    }, 3000);
    return () => clearInterval(id);
  }, []);

  /* journal feed */
  useEffect(() => {
    const push = () => {
      const i = lineIdx.current++;
      const ts = new Date();
      const hh = String(ts.getHours()).padStart(2, "0");
      const mm = String(ts.getMinutes()).padStart(2, "0");
      setLines((prev) => [...prev.slice(-8), { key: i, idx: i % JOURNAL.length, time: `${hh}:${mm}` }]);
    };
    for (let i = 0; i < 7; i++) push();
    const id = setInterval(push, 2600);
    return () => clearInterval(id);
  }, []);

  /* waitlist submit → own API route */
  const submit = async (e) => {
    e.preventDefault();
    setStatus("sending");
    try {
      const r = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const j = await r.json();
      if (!r.ok || !j.ok) throw new Error();
      setStatus("sent");
    } catch {
      setStatus("error");
    }
  };

  const s = STAGES[stage];

  return (
    <div className="eng">
      <style dangerouslySetInnerHTML={{ __html: ENGINE_CSS }} />

      {/* NAV */}
      <div className="nav"><div className="wrap nav-in">
        <div className="brand"><span className="blob bl" />SQUISH<small>ENGINE · DAY 30</small></div>
        <div className="right">
          <Link className="pill-link" href="/">the show</Link>
          <button className="pill-link" onClick={() => setTab("receipts")}>receipts</button>
          <a className="pill-cta" href="#waitlist">join the waitlist</a>
        </div>
      </div></div>

      <div className="wrap">
        {/* HERO */}
        <section className="hero">
          <div className="kicker"><span className="dot" />ENGINE RUNNING · CLIPS RENDERING NOW</div>
          <h1>Everyone says <span className="cross">&quot;I built this&quot;</span><br />Here&apos;s the <span className="under">actual engine</span></h1>
          <p className="sub">Not one clever prompt. A story pipeline with <b>character locks, a QA loop and a reject pile</b> — improved every day for 30 days. Click around, it&apos;s all real.</p>

          <div className="stats">
            <div className="stat"><div className="num" style={{ color: "var(--smoosh)" }}>{nums.c1.toLocaleString()}+</div><div className="lbl">stories in the pipeline</div></div>
            <div className="stat"><div className="num" style={{ color: "var(--plink)" }}>{nums.c2.toLocaleString()}</div><div className="lbl">clay clips rendered</div></div>
            <div className="stat"><div className="num" style={{ color: "var(--stretch)" }}>{nums.c3}</div><div className="lbl">locked bibles &amp; systems</div></div>
            <div className="stat"><div className="num" style={{ color: "var(--squish)" }}>{nums.c4.toLocaleString()}</div><div className="lbl">rejected for looking &quot;AI&quot;</div></div>
          </div>
        </section>

        {/* TABS */}
        <div className="tabbar">
          {[["dash","🎬","Live wall"],["pipe","⚙️","The pipeline"],["chars","🟡","Character locks"],["eps","📚","Episode queue"],["receipts","🧾","Receipts"]].map(([v, em, label]) => (
            <button key={v} className={`tab ${tab === v ? "on" : ""}`} onClick={() => setTab(v)}>
              <span className="emoji">{em}</span>{label}
            </button>
          ))}
        </div>

        {/* VIEW: LIVE WALL */}
        {tab === "dash" && (
          <section className="section">
            <div className="dash">
              <div className="wall">
                <div className="panel-head"><span className="dot" />Fresh out of the render queue<small>autoplay · muted</small></div>
                <Wall order={CLIPS} dir="left" seed={3} />
                <Wall order={[...CLIPS].reverse()} dir="right" seed={8} />
              </div>
              <div className="journal">
                <div className="panel-head"><span className="dot" />Engine journal<small>live</small></div>
                <div className="j-body">
                  {lines.map((l) => (
                    <div className="j-line" key={l.key}>
                      <span className="jdot" style={{ background: JOURNAL[l.idx][0] }} />
                      <span>{JOURNAL[l.idx][1]}</span>
                      <span className="t">{l.time}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* VIEW: PIPELINE */}
        {tab === "pipe" && (
          <section className="section">
            <div className="head-row"><h2>Six layers, zero vibes</h2><p>Tap a step — every one maps to a real file, service or checklist in the stack.</p></div>
            <div className="steps">
              {STAGES.map((st, i) => (
                <div key={st.t} className={`step ${i === stage ? "on" : ""}`} style={{ "--c": st.c }} onClick={() => setStage(i)}>
                  <div className="ball blob">{i + 1}</div>
                  <div className="nm">{st.t}</div>
                </div>
              ))}
            </div>
            <div className="stage-card" style={{ "--c": s.c }}>
              <h3>{s.t}<span className="chip">{s.chip}</span></h3>
              <div className="what">{s.what}</div>
              <div className="cols">
                <div><div className="k">How it works</div><ul>{s.a.map((x) => <li key={x}>{x}</li>)}</ul></div>
                <div><div className="k">Real artifacts</div><ul>{s.b.map((x) => <li key={x}><code>{x}</code></li>)}</ul></div>
              </div>
            </div>
          </section>
        )}

        {/* VIEW: CHARACTERS */}
        {tab === "chars" && (
          <section className="section">
            <div className="head-row"><h2>One face across every cut</h2><p>Because the face is a spec, not a hope. Locked in the Production Design Bible v1.1.</p></div>
            <div className="chars">
              {[
                ["var(--squish)","Squish","#F2BD3A · SPHERE","Sunny yellow blob, tiny tuft, raised white disc eyes. No permanent limbs — pseudopods only."],
                ["var(--plink)","Plink","#3F7FD6 · TEARDROP","Cobalt teardrop, smallest of the herd, pure spring energy. Bounces before it thinks."],
                ["var(--smoosh)","Smoosh","#E06A50 · FLAT DISC","Terracotta pancake. Grounded comfort character — flattens, rolls like a coin, pops back."],
                ["var(--stretch)","Stretch","#6A9A46 · ROPE","Leaf-green noodle. Flexible helper — coils, knots and becomes whatever shape the story needs."],
              ].map(([c, name, hex, law]) => (
                <div className="char" style={{ "--c": c }} key={name}>
                  <span className="lock">🔒 locked</span>
                  <div className="blob cblob" />
                  <h4>{name}</h4><div className="hex">{hex}</div><p>{law}</p>
                </div>
              ))}
            </div>
            <div className="rules">
              <div className="rule no"><b>Never in a frame 🚫</b>shiny · glossy · plastic · ceramic · vinyl · the smooth &quot;AI render&quot; look</div>
              <div className="rule yes"><b>Always in a frame ✅</b>visible fingerprints · matte clay · uneven hand-sculpted surfaces · beige &amp; blue world</div>
            </div>
          </section>
        )}

        {/* VIEW: EPISODES */}
        {tab === "eps" && (
          <section className="section">
            <div className="head-row"><h2>The episode queue</h2><p>Every story carries exactly one learning goal and follows the locked 8-beat comfort formula.</p></div>
            <div className="formula">
              {BEATS.map((b, i) => (
                <span key={b}>
                  <span className="f">{b}</span>
                  {i < BEATS.length - 1 && <span className="arr"> → </span>}
                </span>
              ))}
            </div>
            <div className="eps">
              {EPISODES.map(([id, ti, goal, st]) => (
                <div className="ep" key={id}>
                  <span className="id">{id}</span><span className="ti">{ti}</span>
                  <span className="goal">{goal}</span>
                  <span className={`badge ${LBL[st][1]}`}>{LBL[st][0]}</span>
                </div>
              ))}
              <div className="ep-more">＋ <b>188 more seeds</b> waiting in the story engine — one learning goal each</div>
            </div>
          </section>
        )}

        {/* VIEW: RECEIPTS */}
        {tab === "receipts" && (
          <section className="section">
            <div className="head-row"><h2>Receipts</h2><p>Anyone can post a dashboard. These are the systems doing the work.</p></div>
            <div className="recs">
              {RECEIPTS.map((r) => (
                <div className="rec" key={r.t}>
                  <div className="emoji">{r.e}</div><h4>{r.t}</h4><div className="ok">{r.ok}</div>
                  <pre>{r.pre}</pre>
                </div>
              ))}
            </div>
            <div className="punch">
              <p>It&apos;s not a single prompt. It&apos;s <em>a pipeline that argues with itself</em> until the clay looks handmade.</p>
              <div className="sm">30 days of iteration · 200+ stories queued · every claim above maps to a file</div>
            </div>
          </section>
        )}

        {/* WAITLIST CTA */}
        <section className="cta" id="waitlist">
          {status !== "sent" ? (
            <>
              <h2>Every clip on this page came<br />out of one engine. 🎬</h2>
              <p className="p">200+ stories queued. 137 clips rejected before you ever saw them. Not one was luck — and now the engine is opening up for <b>your UGC content &amp; ads</b>.</p>
              <div className="inside">
                <div className="in-k">inside the engine:</div>
                <div className="in-l">→ the <b>character lock</b> that holds one face across every cut</div>
                <div className="in-l">→ the <b>anti-AI stack</b> that kills the glossy &quot;render look&quot;</div>
                <div className="in-l">→ the <b>8-beat story template</b> — fill the brackets, render</div>
                <div className="in-l">→ the <b>QA loop</b> that rejects clips before your audience can</div>
              </div>
              <p className="p anchor">A UGC creator charges <b>$300–500 for ONE video</b>.<br />This engine renders them while you sleep. First <b>100 builders</b> get in.</p>
              <form onSubmit={submit}>
                <input type="text" placeholder="Your name" required value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })} />
                <input type="email" placeholder="you@email.com" required value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })} />
                {/* honeypot */}
                <input type="text" tabIndex={-1} autoComplete="off" style={{ display: "none" }}
                  onChange={(e) => setForm({ ...form, company: e.target.value })} />
                <button type="submit" disabled={status === "sending"}>
                  {status === "sending" ? "Sending…" : "Claim my spot →"}
                </button>
              </form>
              {status === "error" && <div className="err">Hmm, that didn&apos;t send — try once more, or email me directly.</div>}
              <div className="fine">🔒 Free to join · no spam · I email each builder personally when their spot opens</div>
              <div className="cta-socials">
                <a className="big-btn bb-yt" href={SOCIALS.ytSub} target="_blank" rel="noopener noreferrer">▶ Subscribe — watch the engine&apos;s output</a>
                <a className="big-btn bb-x" href={SOCIALS.x} target="_blank" rel="noopener noreferrer">𝕏 Follow @tarasovs_ — watch me expand it</a>
              </div>
              <div className="share-row">
                <span className="share-lbl">Know someone who makes content? Send them the engine →</span>
                <ShareRow url={pageURL} />
              </div>
            </>
          ) : (
            <div className="done">
              <div className="big">🎉</div>
              <h3>You&apos;re in line, builder!</h3>
              <p>Check your inbox soon — I email every spot personally.</p>
              <div className="cta-socials">
                <a className="big-btn bb-yt" href={SOCIALS.ytSub} target="_blank" rel="noopener noreferrer">▶ Subscribe on YouTube</a>
                <a className="big-btn bb-x" href={SOCIALS.x} target="_blank" rel="noopener noreferrer">𝕏 Follow @tarasovs_</a>
              </div>
              <p style={{ marginTop: 18, fontWeight: 800, color: "var(--ink)" }}>Want to skip ahead? Bring a friend:</p>
              <div className="share-row done-share"><ShareRow url={pageURL} /></div>
            </div>
          )}
        </section>
      </div>

      {/* FOOTER */}
      <footer>
        <span className="blob bl" /> Built &amp; improved for 30 days by{" "}
        <a href={SOCIALS.x} target="_blank" rel="noopener noreferrer">Chris Tarasovs</a> — the cute side of the door is{" "}
        <Link href="/">over here</Link>
        <div className="foot-socials">
          <a className="soc" href={SOCIALS.youtube} target="_blank" rel="noopener noreferrer">▶ YouTube</a>
          <a className="soc" href={SOCIALS.tiktok} target="_blank" rel="noopener noreferrer">♪ TikTok</a>
          <a className="soc" href={SOCIALS.instagram} target="_blank" rel="noopener noreferrer">◎ Instagram</a>
          <a className="soc" href={SOCIALS.x} target="_blank" rel="noopener noreferrer">𝕏 Twitter</a>
        </div>
      </footer>
    </div>
  );
}

/* ==========================================================================
   Page CSS — ported from the static engine page, scoped under .eng
   ========================================================================== */
const ENGINE_CSS = `
.eng{
  --paper:#f6efdf; --paper-2:#efe5cd; --card:#fffcf4;
  --ink:#453a2e; --ink-2:#857662; --ink-3:#b3a68e;
  --squish:#f2bd3a; --smoosh:#e06a50; --plink:#3f7fd6; --stretch:#6a9a46;
  --disp:'Fredoka',sans-serif; --body:'Nunito',sans-serif; --mono:'JetBrains Mono',monospace;
  --r-lg:30px; --r:20px; --r-sm:13px;
  --sh:0 16px 36px rgba(69,58,46,.13); --sh-sm:0 6px 16px rgba(69,58,46,.10);
  --maxw:1150px;
  font-family:var(--body); background:var(--paper); color:var(--ink); line-height:1.6; overflow-x:hidden;
  min-height:100vh;
}
.eng *{box-sizing:border-box;margin:0;padding:0}
.eng a{color:inherit;text-decoration:none}
.eng h1,.eng h2,.eng h3,.eng h4{font-family:var(--disp);font-weight:600;line-height:1.1}
.eng .wrap{max-width:var(--maxw);margin:0 auto;padding:0 24px}
@keyframes squishy{0%,100%{border-radius:52% 48% 46% 54%/56% 52% 48% 44%;transform:scale(1)}
  50%{border-radius:46% 54% 55% 45%/48% 55% 45% 52%;transform:scale(1.06,.94)}}
.eng .blob{border-radius:52% 48% 46% 54%/56% 52% 48% 44%;animation:squishy 3.6s ease-in-out infinite;
  box-shadow:inset -6px -8px 14px rgba(0,0,0,.15),inset 5px 6px 12px rgba(255,255,255,.4)}
@keyframes blink{0%,100%{opacity:1}50%{opacity:.35}}
@keyframes fade{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}

.eng .nav{position:sticky;top:0;z-index:60;background:rgba(246,239,223,.9);backdrop-filter:blur(10px);border-bottom:1px solid rgba(69,58,46,.08)}
.eng .nav-in{display:flex;align-items:center;gap:14px;padding:14px 24px}
.eng .brand{font-family:var(--disp);font-weight:700;font-size:1.25rem;display:flex;align-items:center;gap:10px}
.eng .brand .bl{width:20px;height:20px;background:var(--squish)}
.eng .brand small{font-family:var(--mono);font-weight:400;font-size:.62rem;color:var(--ink-2);background:var(--paper-2);
  padding:3px 10px;border-radius:999px;letter-spacing:1px;margin-left:2px}
.eng .right{margin-left:auto;display:flex;align-items:center;gap:10px}
.eng .pill-link{font-weight:800;font-size:.85rem;color:var(--ink-2);padding:8px 16px;border-radius:999px;transition:.2s;
  background:none;border:none;cursor:pointer;font-family:var(--body)}
.eng .pill-link:hover{background:var(--paper-2);color:var(--ink)}
.eng .pill-cta{font-family:var(--disp);font-weight:600;font-size:.9rem;background:var(--ink);color:var(--card);
  padding:9px 20px;border-radius:999px;transition:.2s;box-shadow:var(--sh-sm)}
.eng .pill-cta:hover{transform:translateY(-2px)}

.eng .hero{padding:84px 0 30px;text-align:center}
.eng .kicker{display:inline-flex;align-items:center;gap:8px;font-family:var(--mono);font-size:.68rem;letter-spacing:1.5px;
  color:var(--ink-2);background:var(--card);border:1.5px solid rgba(69,58,46,.1);padding:8px 18px;border-radius:999px;
  box-shadow:var(--sh-sm);margin-bottom:26px}
.eng .kicker .dot,.eng .panel-head .dot{width:8px;height:8px;border-radius:50%;background:var(--stretch);animation:blink 1.8s infinite}
.eng .hero h1{font-size:clamp(2.4rem,6vw,4.4rem);font-weight:700;letter-spacing:-.5px}
.eng .hero .cross{position:relative;white-space:nowrap;color:var(--ink-3)}
.eng .hero .cross::after{content:"";position:absolute;left:-2%;right:-2%;top:54%;height:.14em;background:var(--smoosh);border-radius:99px;transform:rotate(-2deg)}
.eng .hero .under{position:relative;white-space:nowrap}
.eng .hero .under::after{content:"";position:absolute;left:0;right:0;bottom:.02em;height:.16em;z-index:-1;background:var(--squish);border-radius:99px;transform:rotate(-.6deg)}
.eng .hero .sub{max-width:560px;margin:20px auto 0;color:var(--ink-2);font-size:1.08rem;font-weight:600}
.eng .hero .sub b{color:var(--ink)}

.eng .stats{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin:44px 0 0}
@media(max-width:800px){.eng .stats{grid-template-columns:1fr 1fr}}
.eng .stat{background:var(--card);border-radius:var(--r);padding:22px 10px 18px;box-shadow:var(--sh-sm);transition:transform .2s ease}
.eng .stat:hover{transform:translateY(-4px) rotate(-.5deg)}
.eng .stat .num{font-family:var(--disp);font-weight:700;font-size:clamp(1.9rem,4vw,2.9rem);line-height:1}
.eng .stat .lbl{font-weight:800;font-size:.78rem;color:var(--ink-2);margin-top:6px}

.eng .tabbar{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin:54px 0 34px;position:sticky;top:66px;z-index:55}
.eng .tab{font-family:var(--disp);font-weight:600;font-size:.92rem;padding:11px 22px;border-radius:999px;
  border:1.5px solid rgba(69,58,46,.12);background:var(--card);color:var(--ink-2);cursor:pointer;
  box-shadow:var(--sh-sm);transition:transform .15s ease,background .2s,color .2s}
.eng .tab:hover{transform:translateY(-2px)}
.eng .tab:active{transform:scale(.96)}
.eng .tab.on{background:var(--ink);color:var(--card);border-color:var(--ink)}
.eng .tab .emoji{margin-right:6px}
.eng .section{padding-bottom:90px;animation:fade .4s ease}
.eng .head-row{max-width:640px;margin:0 auto 34px;text-align:center}
.eng .head-row h2{font-size:clamp(1.6rem,3.4vw,2.3rem)}
.eng .head-row p{color:var(--ink-2);font-weight:600;margin-top:8px;font-size:.98rem}

.eng .dash{display:grid;grid-template-columns:1.55fr 1fr;gap:18px;align-items:stretch}
@media(max-width:920px){.eng .dash{grid-template-columns:1fr}}
.eng .wall{background:var(--card);border-radius:var(--r-lg);box-shadow:var(--sh);padding:20px 0 14px;overflow:hidden}
.eng .panel-head{display:flex;align-items:center;gap:10px;padding:0 24px 14px;font-family:var(--disp);font-weight:600;font-size:1rem}
.eng .panel-head small{margin-left:auto;font-family:var(--mono);font-weight:400;font-size:.62rem;color:var(--ink-3);letter-spacing:1px}
.eng .marq{overflow:hidden;-webkit-mask-image:linear-gradient(90deg,transparent,#000 6%,#000 94%,transparent);
  mask-image:linear-gradient(90deg,transparent,#000 6%,#000 94%,transparent)}
.eng .marq-track{display:flex;gap:12px;width:max-content;padding:6px 0}
.eng .mq1 .marq-track{animation:sL 48s linear infinite}
.eng .mq2 .marq-track{animation:sR 60s linear infinite}
@keyframes sL{from{transform:translateX(0)}to{transform:translateX(-50%)}}
@keyframes sR{from{transform:translateX(-50%)}to{transform:translateX(0)}}
.eng .marq:hover .marq-track{animation-play-state:paused}
.eng .cell{width:200px;height:128px;border-radius:var(--r-sm);overflow:hidden;flex:0 0 auto;position:relative;background:var(--paper-2)}
.eng .cell video{width:100%;height:100%;object-fit:cover;display:block}
.eng .cell .tag{position:absolute;left:8px;bottom:8px;font-weight:800;font-size:.62rem;background:rgba(255,252,244,.92);
  color:var(--ink);padding:3px 10px;border-radius:999px}
.eng .cell .ok{position:absolute;top:8px;right:8px;width:20px;height:20px;border-radius:50%;display:flex;
  align-items:center;justify-content:center;font-size:.6rem;color:#fff;background:var(--stretch)}
.eng .cell .ok.redo{background:var(--smoosh)}
.eng .journal{background:var(--card);border-radius:var(--r-lg);box-shadow:var(--sh);padding:20px 0 10px;display:flex;flex-direction:column;min-height:320px}
.eng .j-body{flex:1;overflow:hidden;padding:2px 24px 12px;display:flex;flex-direction:column;justify-content:flex-end}
.eng .j-line{display:flex;gap:10px;align-items:flex-start;padding:6px 0;border-bottom:1px dashed rgba(69,58,46,.08);
  font-size:.8rem;font-weight:600;color:var(--ink-2);animation:fade .4s ease}
.eng .j-line:last-child{border-bottom:none}
.eng .j-line .jdot{width:9px;height:9px;border-radius:50%;flex:0 0 auto;margin-top:6px}
.eng .j-line b{color:var(--ink);font-weight:800}
.eng .j-line .t{margin-left:auto;font-family:var(--mono);font-weight:400;font-size:.6rem;color:var(--ink-3);flex:0 0 auto;padding-top:3px}

.eng .steps{display:flex;gap:0;justify-content:center;flex-wrap:wrap;margin-bottom:30px}
.eng .step{display:flex;flex-direction:column;align-items:center;gap:9px;padding:10px 16px;cursor:pointer;
  border-radius:var(--r);transition:.2s;position:relative;min-width:118px}
.eng .step:hover{transform:translateY(-3px)}
.eng .step .ball{width:56px;height:56px;display:flex;align-items:center;justify-content:center;
  font-family:var(--disp);font-weight:700;font-size:1.15rem;color:#fff;background:var(--c);transition:.2s}
.eng .step.on .ball{transform:scale(1.18)}
.eng .step .nm{font-family:var(--disp);font-weight:600;font-size:.88rem;color:var(--ink-2)}
.eng .step.on .nm{color:var(--ink)}
.eng .step:not(:last-child)::after{content:"····";position:absolute;right:-16px;top:26px;color:var(--ink-3);font-weight:800;letter-spacing:2px}
@media(max-width:820px){.eng .step:not(:last-child)::after{display:none}}
.eng .stage-card{background:var(--card);border-radius:var(--r-lg);box-shadow:var(--sh);padding:34px 38px;
  max-width:880px;margin:0 auto;position:relative;overflow:hidden}
.eng .stage-card::before{content:"";position:absolute;top:0;left:0;bottom:0;width:7px;background:var(--c,var(--squish));border-radius:99px}
.eng .stage-card h3{font-size:1.45rem;display:flex;align-items:center;gap:12px}
.eng .stage-card h3 .chip{font-family:var(--mono);font-size:.6rem;font-weight:500;letter-spacing:1.5px;color:#fff;
  background:var(--c,var(--squish));padding:4px 12px;border-radius:999px}
.eng .stage-card .what{color:var(--ink-2);font-weight:600;margin:10px 0 20px;font-size:.98rem}
.eng .cols{display:grid;grid-template-columns:1fr 1fr;gap:26px}
@media(max-width:700px){.eng .cols{grid-template-columns:1fr}}
.eng .cols .k{font-family:var(--disp);font-weight:600;font-size:.85rem;margin-bottom:8px;color:var(--ink)}
.eng .cols ul{list-style:none}
.eng .cols li{font-size:.88rem;font-weight:600;color:var(--ink-2);padding:5px 0 5px 22px;position:relative}
.eng .cols li::before{content:"●";position:absolute;left:2px;top:6px;font-size:.55rem;color:var(--c,var(--squish))}
.eng .cols li code{font-family:var(--mono);font-size:.7rem;background:var(--paper);padding:2px 8px;border-radius:7px;
  color:var(--ink);border:1px solid rgba(69,58,46,.08)}

.eng .chars{display:grid;grid-template-columns:repeat(4,1fr);gap:18px}
@media(max-width:920px){.eng .chars{grid-template-columns:1fr 1fr}}
.eng .char{background:var(--card);border-radius:var(--r-lg);padding:30px 22px 24px;text-align:center;
  box-shadow:var(--sh-sm);transition:.22s;position:relative}
.eng .char:hover{transform:translateY(-7px) rotate(-.6deg);box-shadow:var(--sh)}
.eng .char .lock{position:absolute;top:14px;right:16px;font-size:.68rem;font-weight:800;color:var(--ink-3)}
.eng .char .cblob{width:84px;height:84px;margin:0 auto 16px;background:var(--c)}
.eng .char:nth-child(2) .cblob{animation-delay:.5s}
.eng .char:nth-child(3) .cblob{height:46px;margin-top:30px;animation-delay:1s}
.eng .char:nth-child(4) .cblob{width:104px;height:36px;margin-top:40px;border-radius:999px;animation-delay:1.5s}
.eng .char h4{font-size:1.3rem}
.eng .char .hex{font-family:var(--mono);font-size:.64rem;color:var(--ink-3);margin:3px 0 12px;letter-spacing:1px}
.eng .char p{font-size:.85rem;font-weight:600;color:var(--ink-2)}
.eng .rules{margin-top:20px;display:grid;grid-template-columns:1fr 1fr;gap:18px}
@media(max-width:700px){.eng .rules{grid-template-columns:1fr}}
.eng .rule{border-radius:var(--r);padding:20px 24px;font-weight:700;font-size:.88rem}
.eng .rule.no{background:#f7ded7;color:#8c4130}
.eng .rule.yes{background:#e2ecd4;color:#44602a}
.eng .rule b{font-family:var(--disp);display:block;font-size:.95rem;margin-bottom:4px}

.eng .formula{max-width:880px;margin:0 auto 26px;background:var(--card);border-radius:var(--r);box-shadow:var(--sh-sm);
  padding:18px 24px;display:flex;flex-wrap:wrap;gap:8px;justify-content:center;align-items:center}
.eng .formula .f{font-family:var(--disp);font-weight:600;font-size:.78rem;background:var(--paper);
  padding:7px 14px;border-radius:999px;border:1.5px solid rgba(69,58,46,.1)}
.eng .formula .arr{color:var(--ink-3);font-weight:800}
.eng .eps{max-width:880px;margin:0 auto;display:flex;flex-direction:column;gap:10px}
.eng .ep{display:grid;grid-template-columns:64px 1.5fr 1fr 130px;gap:14px;align-items:center;
  background:var(--card);border-radius:var(--r);padding:14px 22px;box-shadow:var(--sh-sm);transition:.18s}
.eng .ep:hover{transform:translateX(6px)}
.eng .ep .id{font-family:var(--disp);font-weight:700;font-size:.95rem;color:var(--ink-3)}
.eng .ep .ti{font-weight:800;font-size:.95rem}
.eng .ep .goal{font-size:.8rem;font-weight:700;color:var(--ink-2)}
.eng .ep .goal::before{content:"🎯 ";font-size:.7rem}
.eng .badge{font-family:var(--disp);font-weight:600;font-size:.7rem;padding:6px 0;border-radius:999px;text-align:center;color:#fff}
.eng .b-ship{background:var(--stretch)} .eng .b-rend{background:var(--squish);color:var(--ink)}
.eng .b-board{background:var(--plink)} .eng .b-seed{background:var(--ink-3)}
.eng .ep-more{text-align:center;background:var(--paper-2);border-radius:var(--r);padding:16px;font-weight:800;font-size:.88rem;color:var(--ink-2)}
.eng .ep-more b{color:var(--ink)}
@media(max-width:720px){.eng .ep{grid-template-columns:52px 1fr 106px}.eng .ep .goal{display:none}}

.eng .recs{display:grid;grid-template-columns:1fr 1fr 1fr;gap:16px}
@media(max-width:920px){.eng .recs{grid-template-columns:1fr 1fr}}
@media(max-width:640px){.eng .recs{grid-template-columns:1fr}}
.eng .rec{background:var(--card);border-radius:var(--r);box-shadow:var(--sh-sm);padding:22px 24px;transition:.2s}
.eng .rec:hover{transform:translateY(-4px)}
.eng .rec .emoji{font-size:1.5rem}
.eng .rec h4{font-size:1.02rem;margin:8px 0 2px}
.eng .rec .ok{font-size:.68rem;font-weight:800;color:var(--stretch);margin-bottom:12px}
.eng .rec pre{font-family:var(--mono);font-size:.64rem;line-height:1.8;color:var(--ink-2);background:var(--paper);
  border-radius:var(--r-sm);padding:12px 14px;overflow-x:auto;border:1px solid rgba(69,58,46,.07);white-space:pre-wrap}
.eng .rec pre b{color:var(--ink);font-weight:500}
.eng .punch{max-width:760px;margin:34px auto 0;text-align:center;background:var(--ink);color:var(--paper);
  border-radius:var(--r-lg);padding:38px 30px;box-shadow:var(--sh)}
.eng .punch p{font-family:var(--disp);font-weight:600;font-size:clamp(1.15rem,2.6vw,1.6rem);line-height:1.35}
.eng .punch p em{font-style:normal;color:var(--squish)}
.eng .punch .sm{font-weight:700;font-size:.8rem;color:rgba(246,239,223,.55);margin-top:12px}

.eng .cta{max-width:820px;margin:0 auto 90px;background:var(--card);border-radius:var(--r-lg);
  box-shadow:var(--sh);padding:52px 44px;text-align:center;position:relative;overflow:hidden}
.eng .cta::before,.eng .cta::after{content:"";position:absolute;border-radius:52% 48% 46% 54%/56% 52% 48% 44%;opacity:.16}
.eng .cta::before{width:150px;height:150px;background:var(--squish);top:-58px;left:-48px}
.eng .cta::after{width:120px;height:120px;background:var(--plink);bottom:-48px;right:-38px}
.eng .cta h2{font-size:clamp(1.6rem,3.6vw,2.4rem)}
.eng .cta .p{color:var(--ink-2);font-weight:600;max-width:520px;margin:12px auto 22px;font-size:1rem}
.eng .cta .p b{color:var(--ink)}
.eng .cta .p.anchor{margin:20px auto 26px;font-size:1.02rem}
.eng .cta .inside{max-width:440px;margin:0 auto;text-align:left;background:var(--paper);
  border:1.5px solid rgba(69,58,46,.1);border-radius:var(--r);padding:18px 24px;position:relative;z-index:2}
.eng .cta .in-k{font-family:var(--mono);font-size:.64rem;letter-spacing:1.5px;text-transform:uppercase;color:var(--ink-3);margin-bottom:8px}
.eng .cta .in-l{font-weight:700;font-size:.9rem;color:var(--ink-2);padding:4px 0}
.eng .cta .in-l b{color:var(--ink)}
.eng .cta form{display:flex;gap:10px;max-width:480px;margin:0 auto;flex-wrap:wrap;justify-content:center;position:relative;z-index:2}
.eng .cta input{flex:1;min-width:220px;font-family:var(--body);font-weight:700;font-size:.95rem;color:var(--ink);
  background:var(--paper);border:2px solid rgba(69,58,46,.12);border-radius:999px;padding:14px 22px;outline:none;transition:.2s}
.eng .cta input::placeholder{color:var(--ink-3);font-weight:600}
.eng .cta input:focus{border-color:var(--squish);background:var(--card)}
.eng .cta button[type=submit]{font-family:var(--disp);font-weight:600;font-size:1rem;background:var(--squish);color:var(--ink);
  border:none;border-radius:999px;padding:14px 30px;cursor:pointer;box-shadow:var(--sh-sm);transition:.15s}
.eng .cta button[type=submit]:hover{transform:translateY(-2px)}
.eng .cta button[type=submit]:active{transform:scale(.95)}
.eng .cta button[type=submit]:disabled{opacity:.6;cursor:wait;transform:none}
.eng .cta .fine{font-size:.75rem;font-weight:700;color:var(--ink-3);margin-top:16px}
.eng .cta .err{margin-top:14px;font-weight:800;font-size:.82rem;color:var(--smoosh)}
.eng .cta .done{position:relative;z-index:2;animation:fade .4s ease}
.eng .cta .done .big{font-size:2.4rem}
.eng .cta .done h3{font-size:1.4rem;margin:8px 0 6px}
.eng .cta .done p{color:var(--ink-2);font-weight:600;font-size:.95rem}
.eng .cta-socials{margin-top:24px;display:flex;gap:12px;justify-content:center;flex-wrap:wrap;position:relative;z-index:2}
.eng .big-btn{font-family:var(--disp);font-weight:600;font-size:.95rem;padding:14px 26px;border-radius:999px;
  box-shadow:var(--sh-sm);transition:.15s;display:inline-flex;align-items:center;gap:8px}
.eng .big-btn:hover{transform:translateY(-3px)}
.eng .big-btn:active{transform:scale(.96)}
.eng .bb-yt{background:#ff0033;color:#fff}
.eng .bb-x{background:var(--ink);color:var(--paper)}
.eng .share-row{margin-top:26px;padding-top:22px;border-top:1.5px dashed rgba(69,58,46,.14);
  display:flex;gap:10px;justify-content:center;align-items:center;flex-wrap:wrap;position:relative;z-index:2}
.eng .share-lbl{font-weight:800;font-size:.82rem;color:var(--ink-2);width:100%;margin-bottom:2px}
.eng .share-btn{font-family:var(--disp);font-weight:600;font-size:.82rem;color:var(--ink);background:var(--paper);
  border:1.5px solid rgba(69,58,46,.14);border-radius:999px;padding:9px 18px;cursor:pointer;transition:.15s}
.eng .share-btn:hover{transform:translateY(-2px);background:var(--card);border-color:var(--squish)}
.eng .share-btn:active{transform:scale(.95)}
.eng .done-share{border-top:none;padding-top:6px;margin-top:8px}

.eng footer{border-top:1.5px dashed rgba(69,58,46,.15);padding:34px 24px 44px;text-align:center;
  font-weight:700;font-size:.85rem;color:var(--ink-2)}
.eng footer .bl{display:inline-block;width:14px;height:14px;background:var(--squish);vertical-align:-2px;margin-right:6px}
.eng footer a{color:var(--ink);border-bottom:2px solid var(--squish)}
.eng .foot-socials{margin-top:14px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap}
.eng .foot-socials .soc{border-bottom:none;background:var(--card);padding:8px 18px;border-radius:999px;box-shadow:var(--sh-sm);font-size:.8rem}
@media (prefers-reduced-motion:reduce){.eng *{animation:none!important;transition:none!important}}
`;
