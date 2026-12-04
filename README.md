# SQUISH — Interactive Stop-Motion Clay World

An interactive 3D stop-motion clay diorama built with **Next.js 15**, **React 19**, **Three.js**, and **three-mesh-bvh**. Visitors press to squish Squish open into a handcrafted miniature clay tabletop world where they can play with the four clay friends (**Squish**, **Smoosh**, **Plink**, and **Stretch**), click houses and landmarks, and tap floating YouTube badges above each character to jump straight to episodes on YouTube.

---

## Routes & Inspection Modes

| Route / Query | What it does |
| --- | --- |
| `/` | Interactive 3D Clay World: press-to-squish landing gate → playable diorama, floating figure YouTube badges, clickable house/landmark **"Come and watch"** YouTube pop-ups, video strip, and squishies reservation modal |
| `/engine` | SQUISH Engine Room showcase, character lock overview, and waitlist |
| `POST /api/waitlist` | Accepts `{ name, email, item?, source? }` and forwards reservations via FormSubmit or Resend |
| `/?studio=squish` | Deterministic turntable studio render of **Squish** (supports `&angle=front\|34\|side`) |
| `/?studio=smoosh` | Deterministic turntable studio render of **Smoosh** (`&angle=front\|34\|side`) |
| `/?studio=plink` | Deterministic turntable studio render of **Plink** (`&angle=front\|34\|side`) |
| `/?studio=stretch` | Deterministic turntable studio render of **Stretch** (`&angle=front\|34\|side`) |
| `/?studio=world` | Clean HUD-free panorama render of the full open Clay World diorama |
| `/?still=1` / `/?dof=0` | Disables auto-rotate (`still=1`) or depth-of-field bokeh pass (`dof=0`) for deterministic captures |

---

## Quick Start (Run or Deploy This Repo)

### Prerequisites
- Node.js 20+ (tested on Node 22) and `npm`

### 1. Clone and run locally

```bash
git clone https://github.com/goodfuckingadvice/squish-and-rebuild.git
cd squish-and-rebuild
npm install
npm run dev
# → http://localhost:3000
```

For a production build:

```bash
npm run build
npm run start
```

### 2. Deploy to Vercel

1. Import `goodfuckingadvice/squish-and-rebuild` at [vercel.com/new](https://vercel.com/new) (Next.js is auto-detected, zero extra config needed).
2. Optional environment variables:
   - `RESEND_API_KEY` — switches `POST /api/waitlist` from FormSubmit to Resend.
   - `WAITLIST_EMAIL` — overrides the waitlist destination address.
   - `NEXT_PUBLIC_SHOP_URL` — redirects **"Buy the Squishies"** to an external storefront instead of the built-in reservation modal.

---

## Project Structure

```text
app/
  layout.jsx                          # Fonts (Fredoka, Nunito, JetBrains Mono) & metadata
  page.jsx                            # Entry page rendering ClayWorldExperience
  components/
    ClayWorldExperience.jsx           # Canvas host, top HUD, location bar, "Come and watch" YouTube pop-ups
    FloatingOverlay.jsx               # Bottom dock, expandable YouTube/clip strip, theater & shop modals
  engine/page.jsx                     # Engine Room & waitlist page
  api/waitlist/route.js               # Waitlist/reservation handler

src/world/
  mountClayWorld.js                   # WebGLRenderer, lighting, OrbitControls, EffectComposer/DoF, studio modes
  clayWorld.js                        # Sculpted clay island, GLSL reveal shader, houses, landmarks & state machine
  characters.js                       # Procedural stop-motion Squish, Smoosh, Plink & Stretch + wandering/drag AI
  clayMaterial.js                     # Procedural 1024px Plasticine thumbprint normal/bump maps + Smoosh handprint
  studioFloor.js                      # Seamless matte craft tabletop backdrop
  layout.js                           # Locked palette, board dimensions, landmark & character clearing coordinates
  poke.js                             # BVH-accelerated raycasting, press-to-squish, grab/drag & click-miss handling
  guide.js                            # 60fps screen-projected pressing hand + "Tap or press to SQUISH!" gate cue
  figurePins.js                       # 60fps screen-projected YouTube play badges floating above each clay figure
  worldVideos.js                      # Single-source mapping of every house, landmark & figure to its YouTube URL
  sound.js                            # Web-Audio C-major marimba/kalimba playroom music loop + SFX playback
  spring.js                           # Damped spring physics for squash, stretch, bounce & door animations
  dof.js                              # Depth-of-field tilt-shift bokeh post-processing pass
  rope.js                             # Reusable Verlet clay-rope helper

public/
  clips/                              # Looping stop-motion preview clips (hero.mp4, clip01.mp4–clip14.mp4)
  sfx/                                # Trimmed single-hit clay SFX (0.08s–0.70s MP3s)
```

---

## How to Replicate This From Scratch (Step-by-Step)

If you want to build a similar handcrafted, stop-motion interactive 3D world for another IP or cast of characters, follow the exact pipeline used to build and refine this project:

### Step 1 — Lock your visual bible & palette before writing 3D code
- Prepare locked turnaround reference sheets (**front, 3/4, and side/edge-on**) for every character plus a **single gold panorama** for the full diorama.
- Define a strict **60 / 30 / 10 matte color hierarchy** in one layout module (`src/world/layout.js`):
  - **60%** warm clay/kraft tabletop neutrals (`#ead7b8`, `#d9c099`, `#92623d` clay roads)
  - **30%** saturated matte character primaries (`Squish`, `Smoosh`, `Plink`, `Stretch`)
  - **10%** high-chroma accents (Rainbow Hill, flowers, pond)
- Keep all coordinates parameterized around clearings so characters never spawn on top of roads, stepping stones, or flowers (`CHARACTER_HOMES` and `LOCATIONS` in `src/world/layout.js`).

### Step 2 — Build a tactile stop-motion Plasticine material system (no shiny CG plastic)
- In `src/world/clayMaterial.js`, synthesize `1024×1024` procedural normal/bump textures on an offscreen `<canvas>`:
  - Keep **~70% of the surface smooth, gently uneven waxy-matte clay** (`roughness ~0.85–0.92`, subtle `sheen`, zero glossy clearcoat).
  - Stamp **discrete, non-overlapping oval thumbprints** with anti-aliased ridge pitch and micro-pores/specks — avoid overlapping noise stripes or dense crosshatch grids that cause moiré or 3D-printer contour lines.
  - Give **eyes and pupils dead-matte clay shading** (`roughness ~0.91`, flattened clay discs) so characters never look like shiny glass beads.
  - For curved or tubular characters (`Squish`, `Plink`, `Stretch`), keep **continuous spherical or cylindrical UVs** rather than overriding with box-projected UVs (which introduce stair-step seam lines across cheeks).
  - For hero specialty textures like Smoosh's 5-finger handprint (`getSmooshHandprintMaterial`), author a dedicated pixel-aligned `1024×1024` height/color map with soft concave finger dishes and subtle fingertip-only whorls rather than periodic ridges.

### Step 3 — Sculpt procedural 3D characters, houses & the diorama tabletop
- Build characters (`src/world/characters.js`) from sculpted spheres, custom variable-radius clay tubes (`buildVariableClayTube` with tangent-smooth end domes), and gently displaced geometries (`sculptClayGeo`), paired with soft ground contact-shadow decals (`makeContactShadow`) so everything feels physically grounded on the clay board.
- Build the diorama island (`src/world/clayWorld.js`) as a cushioned clay slab with hand-rolled perimeter piping, flattened clay ribbon roads (`buildRibbonGeo`), and a seamless warm matte craft tabletop (`src/world/studioFloor.js`) — avoid checkerboard floors that distract from the miniature clay craft.
- Use a custom GLSL `onBeforeCompile` radial reveal (`uReveal` + `customDepthMaterial`) so the world organically spreads out from Squish during rollout and pulls back into Squish on rebuild, accompanied by instanced clay-ribbon streaks and spring-physics pop-ins (`src/world/spring.js`).
- Light the scene (`src/world/mountClayWorld.js`) with a warm golden-hour key `DirectionalLight` with soft shadows, a gentle fill, a `RoomEnvironment` PMREM at low intensity (`0.3`), `NeutralToneMapping`, and subtle tilt-shift `DofPass` bokeh (`src/world/dof.js`).

### Step 4 — Make the opening gesture match the product's physical verb
- Instead of an abstract landing button or fragile pull-cord, make the landing interaction a direct **press-to-squish** gesture (`src/world/clayWorld.js`, `src/world/guide.js`, `src/world/poke.js`):
  - Project a downward-pressing hand cue + ripple ring right above the character's crown and an interactive **`Tap or press to SQUISH!`** pill below it (`guide.js`).
  - Set `touch-action: none` on the WebGL canvas so mobile presses never trigger page scroll.
  - During the press, bound vertical compression (`sy >= 0.56`) and apply coupled eye/mouth scale + Y-lift compensation so facial features stay cleanly inside the squished silhouette with zero clipping.
  - On release (or tap), fire the squish SFX + sparkle chime and trigger the world rollout.

### Step 5 — Craft warm, kid-friendly audio & crisp single-hit SFX
- Audit every audio asset before shipping — never leave raw multi-take SFX compilations or dark/ambient tracks in `public/`.
- Trim every clay SFX in `public/sfx/` to a single crisp `0.08s–0.70s` hit (e.g. via `ffmpeg` `silenceremove` + `atrim` + short `afade`).
- Synthesize a cheerful, low-volume **Web-Audio C-major wooden-marimba / kalimba playroom loop** in `src/world/sound.js` (unlocked cleanly on the first user pointer gesture) with independent **Music** and **Mute (`M`)** controls in the HUD.

### Step 6 — Separate pure character play from YouTube discovery
- Keep clicking, squishing, and dragging the 3D clay figures (`src/world/characters.js`) **100% pure play** so pop-ups never interrupt kids or visitors playing with the characters.
- Mount a lightweight 60fps DOM projection layer (`src/world/figurePins.js`) that floats a color-coded YouTube play badge (`[▶ Squish]`, `[▶ Smoosh]`, `[▶ Plink]`, `[▶ Stretch]`) directly above each figure's head (hiding automatically while a figure is dragged or off-screen).
- Make every house and landmark (`Squish's Dome`, `Plink's Teardrop`, `Smoosh's Slab`, `Stretch's Coil Tower`, `Rainbow Hill`, `Wiggly Forest`, `Squish Yard`, `Bounce Field`, `Smoosh's Flat`, `The Pond`, `Meeting Circle`) clickable so clicking any part of a house (door, windows, welcome mat, coils, stepping stones) bounces the 3D mesh and opens a warm **"Come and watch"** YouTube pop-up card (`ClayWorldExperience.jsx`).
- Keep **all YouTube URLs, episode titles, blurbs, thumbnails, and preview clips in one file** (`src/world/worldVideos.js`) shared by both the 3D pop-ups and the bottom video drawer (`FloatingOverlay.jsx`).
- Keep HUD/layout responsive on mobile (`390×844`+): stack the top bar and horizontally scrollable location pills in a flex column so they never overlap, apply `box-sizing: border-box` inside pop-up cards, and use inline SVGs for UI icons (`×`, play, external arrow) instead of platform-dependent Unicode glyphs.

### Step 7 — Verify visually with deterministic studio turnarounds & E2E tests
- Build `?studio=<character>&angle=front|34|side` and `?studio=world&still=1` modes directly into `mountClayWorld.js` so every character and the full diorama can be rendered reproducibly from identical camera angles.
- Run headless Playwright with SwiftShader WebGL (`--use-gl=angle --use-angle=swiftshader --enable-webgl --ignore-gpu-blocklist`) to:
  1. Capture front, 3/4, and side turnarounds and compare them side-by-side against the locked character sheets across iterative craft rounds.
  2. Test both **desktop (`1440×900`)** and **mobile touch (`390×844`, `has_touch=True`)** end-to-end: press-to-squish rollout, direct 3D figure clicks (verifying pure play with no pop-up), floating YouTube badge clicks (verifying exact YouTube `href` + `"Come and watch"` CTA), direct 3D house clicks, dismissal via `×` / `Escape` / empty-ground click, and **zero console, page, or HTTP ≥ 400 errors**.

---

## Where to Customize Content

- **YouTube episodes & per-house/character links:** edit `WORLD_VIDEO_SPOTS`, `YOUTUBE_VIDEOS`, and `SOCIALS` in `src/world/worldVideos.js`.
- **Looping preview clips:** replace or add MP4 files in `public/clips/` (keep individual files well under GitHub's 100 MB limit).
- **Sound effects & music tempo/melody:** edit `src/world/sound.js` and `public/sfx/*.mp3`.
- **Board layout & character palette:** edit `PALETTE`, `LOCATIONS`, and `CHARACTER_HOMES` in `src/world/layout.js`.
- **Engine Room stats & waitlist copy:** edit `app/engine/page.jsx` and `app/api/waitlist/route.js`.
