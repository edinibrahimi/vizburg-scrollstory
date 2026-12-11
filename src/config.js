// ─────────────────────────────────────────────────────────────
//  Vizburg landing — central configuration
// ─────────────────────────────────────────────────────────────

/** Castle geometry (world units). The castle is centred on x=0, z=CASTLE.z */
export const CASTLE = {
  z: -730,
  wall: 72,          // half-extent of the curtain wall
  island: 82,        // moat begins (Chebyshev distance from centre)
  moatOuter: 112,    // moat ends
  waterY: -3,
  moatBed: -8,
};

/** Great hall = a dark cinema. +z is the entrance, the big screen is on the far wall. */
export const HALL = {
  outer: 28,         // keep outer radius
  inner: 26,         // hall radius
  height: 46,
  doorHalfAngle: 0.125,
  screen: { w: 22, y: 9.8, z: -22.2 },          // big display (centre), castle-local
  seatRows: [{ r: 9.4, rise: 0 }, { r: 12.8, rise: 0.9 }],  // radius around the screen, platform height
  seatArc: [0.2, 1.38],                          // seat angles (rad) either side of the centre aisle
  aisle: 2.5,                                    // half-width of the centre aisle
  cam: { y: 5.4, z: -2.8, zNarrow: 13 },         // viewer position (castle-local)
};

/** Clicking a frame opens the modal and starts the full video (with sound) straight away. */
export const AUTOPLAY_ON_OPEN = true;

/** Scroll timeline (0 → 1). Everything in the rig is driven from these. */
export const PHASE = {
  intro:  [0.00, 0.08],   // fly from behind the train into the first seat
  ride:   [0.08, 0.54],   // coaster ride
  flight: [0.54, 0.76],   // leave the cart → bridge → gate → courtyard → hall
  orbit:  [0.76, 1.00],   // glide frame to frame
};

/** Total scroll distance */
export const SCROLL_VH = 1500;

// ─────────────────────────────────────────────────────────────
//  PROJECTS  (5–8 works)
//
//  client      brand name — shown big (plaque, HUD, modal title)
//  title       the project / product line
//  kind        format, e.g. "3D Product animation"
//  video       { type: 'vimeo' | 'youtube' | 'mp4', src }  — src is the Vimeo id
//              (for an unlisted Vimeo video use src: '123456789?h=abcdef1234')
//  preview     OPTIONAL short silent loop (3–4 s mp4) that plays inside the 3D frame
//              while it is hovered. Drop the file in /public/previews/ — see README.
//              Missing files fall back to the poster, then to a wireframe sculpture.
//  poster      static thumbnail (16:9 jpg/webp) in /public/thumbs/ — what the frame shows
//              until hovered. If missing, the first frame of `preview` is used.
//  shape       wireframe sculpture fallback:
//              torusKnot | icosa | torus | diamond | capsule | sphere | dodeca | cone
// ─────────────────────────────────────────────────────────────
/** public/ files must resolve relative to the page so the site also works in a sub-folder (GitHub Pages). */
const asset = (u) => new URL(u.replace(/^\//, ''), document.baseURI).href;

const _projects = [
  {
    id: 'besi',
    client: 'Besi',
    title: '9800 TC Next',
    kind: '3D Product animation',
    description: '3D product animation for the Besi 9800 TC Next.',
    video: { type: 'vimeo', src: '1076314087' },
    preview: '/previews/besi.mp4',
    poster: '/thumbs/besi.jpg',
    shape: 'dodeca',
  },
  {
    id: 'technagon',
    client: 'Technagon',
    title: 'in 90 Sekunden',
    kind: '3D Film',
    description: '“in 90 Sekunden” — a 3D film for Technagon.',
    video: { type: 'vimeo', src: '708280734' },
    preview: '/previews/technagon.mp4',
    poster: '/thumbs/technagon.jpg',
    shape: 'torusKnot',
  },
  {
    id: 'gallus-one',
    client: 'Gallus One',
    title: 'Gallus One',
    kind: '3D Product animation',
    description: '3D product animation for Gallus One.',
    video: { type: 'vimeo', src: '951872227' },
    preview: '/previews/gallus-one.mp4',
    poster: '/thumbs/gallus-one.jpg',
    shape: 'torus',
  },
  {
    id: 'stabl',
    client: 'STABL',
    title: 'Unlocking the full potential of battery storage',
    kind: '3D Film',
    description: '“Unlocking the full potential of battery storage” — a 3D film for STABL.',
    video: { type: 'vimeo', src: '1085799883' },
    preview: '/previews/stabl.mp4',
    poster: '/thumbs/stabl.jpg',
    shape: 'capsule',
  },
  {
    id: 'qatm',
    client: 'QATM',
    title: 'Qness 60',
    kind: '3D Product animation',
    description: '3D product animation of the Qness 60 for QATM.',
    video: { type: 'vimeo', src: '1039944787' },
    preview: '/previews/qatm.mp4',
    poster: '/thumbs/qatm.jpg',
    shape: 'icosa',
  },
  {
    id: 'molto-luce',
    client: 'Molto Luce',
    title: 'Lens 2',
    kind: '3D Product animation',
    description: '3D product animation of the Lens 2 for Molto Luce.',
    video: { type: 'vimeo', src: '921107737' },
    preview: '/previews/molto-luce.mp4',
    poster: '/thumbs/molto-luce.jpg',
    shape: 'sphere',
  },
];
export const projects = _projects.map((p) => ({ ...p, poster: p.poster && asset(p.poster), preview: p.preview && asset(p.preview) }));


/** Narrative captions that fade in/out along the scroll. [from, to] in 0–1 */
export const chapters = [
  { at: [0.0, 0.065], kicker: 'Vizburg · 3D Animation Studio', title: 'Step inside<br/>our world.', text: 'Scroll to take a seat.', pos: 'hero' },
  { at: [0.085, 0.15], kicker: '01 — Board', title: 'Hold tight.', text: 'Keep scrolling to ride.', pos: 'left' },
  { at: [0.16, 0.225], kicker: '02 — Ascend', title: 'The climb.', text: 'Every great project starts slowly.', pos: 'left' },
  { at: [0.232, 0.262], kicker: '', title: 'Don’t blink.', text: '', pos: 'center' },
  { at: [0.33, 0.40], kicker: '03 — Speed', title: 'Faster.', text: '', pos: 'left' },
  { at: [0.44, 0.525], kicker: '04 — Arrival', title: 'Our castle<br/>awaits.', text: '', pos: 'right' },
  { at: [0.575, 0.65], kicker: '05 — The moat', title: 'Cross the bridge.', text: 'Water, simulated in real time.', pos: 'left' },
  { at: [0.67, 0.735], kicker: '06 — Inside', title: 'Take a seat.<br/>Showtime.', text: '', pos: 'right' },
];
