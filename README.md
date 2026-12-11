# Vizburg — scroll-driven 3D wireframe landing page

Three.js + GSAP (ScrollTrigger) + Lenis. One fixed WebGL canvas; the page scroll drives a single camera film:

1. **Intro** – the camera starts behind the coaster train, flies over it and drops into the first seat
2. **The ride** – lift hill → big drop → hills → banked sweep → brake run, first-person
3. **Castle** – camera leaves the cart, crosses the bridge over the (real-time, reflective) moat, passes the gate and the courtyard
4. **Great hall** – 5–8 framed projects hang around a round hall; scroll glides frame to frame, click a frame to open the player

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # static site in /dist  (deploy anywhere: Vercel, Netlify, Cloudflare Pages, S3…)
npm run preview
```

Debug helpers: `?p=0.62` jumps to a scroll position (no smooth scroll), `&debug` exposes `window.__vz`.

## Edit your content — `src/config.js`

* **`projects`** — the six works (works with 5–8). Each has `client`, `title`, `kind`, `description`,
  `video: { type: 'vimeo', src: '<id>' }`, optional `preview` loop, optional `poster`, and a `shape` fallback.
  The hall, frames, HUD and scroll length adapt to the number of projects automatically.
  Unlisted Vimeo video? Use `src: '123456789?h=abcdef1234'`.
* **`chapters`** — the big captions that fade in along the ride (`at: [from, to]` in 0–1 scroll progress).
* **`PHASE`** — where each act starts/ends on the 0–1 timeline. The real scroll length is `#scroll { height: 1500vh }` in `src/style.css`.

## Frames: static thumbnail → hover preview → full video

* **At rest** each frame shows a static **thumbnail** (`public/thumbs/<id>.jpg`, 16:9, ~1600×900).
* **On hover** (desktop) a silent 3–4 s **preview loop** (`public/previews/<id>.mp4`) fades in and plays inside the frame; it stops and rewinds when you move away. On touch screens the frame in view plays instead. Data-saver / *reduced motion* → stills only.
* **On click** a full-width theatre player opens over a blurred, darkened copy of the thumbnail and the full **Vimeo** video starts straight away, with sound (it's a user click, so browsers allow it). Close button top right, Esc also closes.

ids: `besi`, `technagon`, `gallus-one`, `stabl`, `qatm`, `molto-luce`. Every file is optional — a missing thumbnail falls back to the loop's first frame, a missing loop to the wireframe sculpture.

Make the files from your full videos (needs ffmpeg):

```bash
scripts/make-thumb.sh   full-video.mp4 besi 14        # still at 14 s  -> public/thumbs/besi.jpg
scripts/make-preview.sh full-video.mp4 besi 12 3.5     # 3.5 s from 12 s -> public/previews/besi.mp4
```

Loops are silent 16:9 H.264, ~960×540, ≤ ~500 KB. Pick a calm moment; similar first/last frames make a seamless loop.
They load only once the visitor nears the castle. Keep them in `public/` (same origin): a video used as a WebGL texture needs CORS headers, which most CDNs, HubSpot included, don't send.

In Vimeo → Settings → Privacy → *Where can this be embedded?* allow your site's domain, otherwise the player is blocked.

## Brand

* Logo: `public/vizburg-logo.svg` (black version, used in the header/loader/favicon). The original white file is kept as `public/vizburg-logo-white.svg`.
* Font: **Satoshi** from Fontshare (linked in `index.html`), with bundled **Manrope** as a fallback. To self-host Satoshi, download it from fontshare.com and add `@font-face` rules in `src/style.css`.
* Colours: pure black ink on white paper (`INK` / `PAPER` in `src/scene/wire.js`, CSS variables in `src/style.css`).

## How it is built

```
src/
  main.js              Lenis + GSAP ticker/ScrollTrigger, captions, HUD, picking, modal wiring
  config.js            projects, chapters, castle/hall dimensions, timeline
  rig/camera-rig.js    scroll progress → camera (intro path, ride mapping, castle flight, hall orbit)
  scene/
    wire.js            "paper + ink" materials and a batched wireframe Builder
    terrain.js         analytic heightfield (moat carved into it) drawn as grid lines
    coaster.js         track (banking, truss, supports), stations, train
    castle.js          walls, towers, keep, great hall, courtyard, bridge, road
    water.js           Reflector + custom shader: Gerstner waves, reflection, wire contours
    frames.js          the project frames (wire sculpture / poster, plaque, hover)
    props.js           floating wire sculptures + pine trees
  ui/modal.js          project/video modal (mp4, YouTube, Vimeo), focus trap, Esc to close
```

Hidden-line look: every solid is a white fill (with polygon offset) plus black edge lines, so wires in front hide wires behind, like the reference image.

## Performance notes

* All big structures are merged into a few draw calls; the moat reflection is rendered at 0.6× resolution and **only when the camera is near the castle**.
* Pixel ratio is capped at 2. If you need more headroom on weak GPUs, lower it in `src/scene/world.js` and reduce `textureWidth/Height` in `src/scene/water.js`.

## Deploy / Lovable
- Build: `npm run build` → `dist/` (static, relative paths, host anywhere).
- Dev server uses port 8080 (Lovable-compatible).
- Lovable sync: create a Lovable project, connect it to GitHub (Settings → GitHub), clone the repo, replace its contents with this project, push. Lovable pulls the changes.
