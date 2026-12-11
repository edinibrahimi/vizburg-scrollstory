import * as THREE from 'three';
import { HALL } from '../config.js';

const FONT = 'Satoshi, "Manrope Variable", Manrope, system-ui, sans-serif';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/** Dark placeholder used until a thumbnail has loaded (or if the file is missing). */
function placeholder(p, i) {
  const c = document.createElement('canvas');
  c.width = 1280; c.height = 720;
  const draw = () => {
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 1280, 720);
    g.addColorStop(0, '#10131c'); g.addColorStop(1, '#05060a');
    x.fillStyle = g; x.fillRect(0, 0, 1280, 720);
    x.strokeStyle = 'rgba(255,255,255,.07)'; x.lineWidth = 1;
    for (let k = 0; k <= 16; k++) { x.beginPath(); x.moveTo(k * 80, 0); x.lineTo(k * 80, 720); x.stroke(); }
    for (let k = 0; k <= 9; k++) { x.beginPath(); x.moveTo(0, k * 80); x.lineTo(1280, k * 80); x.stroke(); }
    x.fillStyle = 'rgba(255,255,255,.1)';
    x.font = `900 420px ${FONT}`; x.textBaseline = 'alphabetic';
    x.fillText(String(i + 1).padStart(2, '0'), 60, 600);
  };
  draw();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (document.fonts?.ready) document.fonts.ready.then(() => { draw(); t.needsUpdate = true; });
  return t;
}

/** Text + gradients drawn over the picture (client title, project line, meta) — like a title card. */
function makeInfo() {
  const c = document.createElement('canvas');
  c.width = 2048; c.height = 1152;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const draw = (p, i, total) => {
    const x = c.getContext('2d');
    x.clearRect(0, 0, c.width, c.height);
    // legibility gradients
    let g = x.createLinearGradient(0, 0, 0, 520);
    g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, c.width, 520);
    g = x.createLinearGradient(0, 760, 0, 1152);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.7)');
    x.fillStyle = g; x.fillRect(0, 760, c.width, 392);
    x.fillStyle = '#fff'; x.textBaseline = 'alphabetic';
    // big client name
    let size = 230;
    x.font = `700 ${size}px ${FONT}`;
    while (x.measureText(p.client).width > 1500 && size > 90) { size -= 8; x.font = `700 ${size}px ${FONT}`; }
    x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 30;
    x.fillText(p.client, 96, 96 + size * 0.82);
    x.shadowBlur = 0;
    // project line
    x.font = `500 74px ${FONT}`;
    x.globalAlpha = 0.92;
    const sub = p.title === p.client ? p.kind : p.title;
    const words = sub.split(' '); let line = '', y = 96 + size * 0.82 + 104;
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (x.measureText(t).width > 1400 && line) { x.fillText(line, 100, y); line = w; y += 86; } else line = t;
    }
    x.fillText(line, 100, y);
    x.globalAlpha = 1;
    // bottom meta
    const row = (k, v, px, py) => {
      x.font = `500 40px ${FONT}`; x.globalAlpha = 0.7; x.fillText(k, px, py);
      x.font = `700 44px ${FONT}`; x.globalAlpha = 1; x.fillText(v, px + 210, py);
    };
    row('Client', p.client, 100, 1052);
    row('Format', p.kind, 1180, 1052);
    x.globalAlpha = 1;
    tex.needsUpdate = true;
  };
  return { tex, draw };
}

function makePlay() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = 'rgba(255,255,255,.88)';
  x.beginPath(); x.arc(128, 128, 120, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#0a0a0a';
  x.beginPath(); x.moveTo(104, 78); x.lineTo(104, 178); x.lineTo(188, 128); x.closePath(); x.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }';
const FRAG = `
uniform sampler2D tA; uniform sampler2D tB; uniform float m; uniform float dir; varying vec2 vUv;
void main(){
  float e = m * m * (3.0 - 2.0 * m);
  vec2 ua = vec2(clamp(vUv.x + dir * e * 0.18, 0.0, 1.0), vUv.y);
  vec2 ub = vec2(clamp(vUv.x - dir * (1.0 - e) * 0.18, 0.0, 1.0), vUv.y);
  vec4 col = mix(texture2D(tA, ua), texture2D(tB, ub), e);
  gl_FragColor = vec4(col.rgb, 1.0);
  #include <colorspace_fragment>
}`;

export function buildFrames(projects) {
  const N = projects.length;
  const S = HALL.screen;
  const W = S.w, H = S.w * 9 / 16;
  const group = new THREE.Group();
  const loader = new THREE.TextureLoader();
  const entries = [];

  const setSRGB = (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.minFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.anisotropy = 8;
  };

  projects.forEach((p, i) => {
    const e = { tex: placeholder(p, i), poster: false, video: null, vtex: null, loaded: false, load: () => {} };
    if (p.poster) {
      loader.load(p.poster, (t) => { setSRGB(t); e.tex = t; e.poster = true; if (e.onTex) e.onTex(); }, undefined, () => {});
    }
    if (p.preview) {
      const v = document.createElement('video');
      v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto';
      v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
      v.crossOrigin = 'anonymous';
      e.video = v;
      e.load = () => {
        if (e.loaded) return;
        e.loaded = true;
        v.addEventListener('loadeddata', () => {
          const vt = new THREE.VideoTexture(v);
          setSRGB(vt);
          v.addEventListener('seeked', () => { vt.needsUpdate = true; });
          e.vtex = vt;
          if (!e.poster) { e.tex = vt; if (e.onTex) e.onTex(); }  // no thumbnail file → first frame of the loop
          v.currentTime = 0.05; vt.needsUpdate = true;
        }, { once: true });
        v.addEventListener('error', () => { e.video = null; }, { once: true });
        v.src = p.preview; v.load();
      };
    }
    entries.push(e);
  });

  // ── screen surface (slides/crossfades between projects) ──
  const mat = new THREE.ShaderMaterial({
    uniforms: { tA: { value: entries[0].tex }, tB: { value: entries[0].tex }, m: { value: 1 }, dir: { value: 1 } },
    vertexShader: VERT, fragmentShader: FRAG, toneMapped: false,
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(W, H), mat);
  screen.position.set(0, S.y, S.z + 0.02);
  group.add(screen);

  // ── hover preview video, on top of the still ──
  const vidMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, toneMapped: false, fog: false });
  const vid = new THREE.Mesh(new THREE.PlaneGeometry(W, H), vidMat);
  vid.position.set(0, S.y, S.z + 0.04); vid.visible = false;
  group.add(vid);

  // ── title card + play button ──
  const info = makeInfo();
  const infoMat = new THREE.MeshBasicMaterial({ map: info.tex, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, fog: false });
  const infoMesh = new THREE.Mesh(new THREE.PlaneGeometry(W, H), infoMat);
  infoMesh.position.set(0, S.y, S.z + 0.06);
  group.add(infoMesh);

  const playMat = new THREE.MeshBasicMaterial({ map: makePlay(), transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false, fog: false });
  const play = new THREE.Mesh(new THREE.PlaneGeometry(H * 0.2, H * 0.2), playMat);
  play.position.set(0, S.y - 0.2, S.z + 0.08);
  group.add(play);

  // soft light spill on the seats/floor in front of the screen (a few fading lines)
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(W + 14, 14),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.05, depthWrite: false, fog: false }),
  );
  glow.rotation.x = -Math.PI / 2; glow.position.set(0, 0.12, S.z + 8);
  group.add(glow);

  // ── state machine ──
  const st = { cur: 0, shown: 0, target: 0, m: 1, hover: 0, hoverT: 0, vis: 0, infoA: 0, infoPending: true, dir: 1 };
  entries.forEach((e, i) => { e.onTex = () => { if (i === st.shown || i === st.target) { mat.uniforms.tA.value = entries[st.shown].tex; mat.uniforms.tB.value = entries[st.target].tex; } }; });

  const setActive = (i) => {
    i = clamp(i, 0, N - 1);
    if (i === st.target) return;
    // finish any running transition instantly, then start the next
    st.shown = st.m < 1 ? st.target : st.target;
    st.dir = i > st.shown ? 1 : -1;
    mat.uniforms.tA.value = entries[st.shown].tex;
    mat.uniforms.tB.value = entries[i].tex;
    mat.uniforms.dir.value = st.dir;
    st.target = i; st.m = 0; st.infoPending = true;
    // stop the old preview
    const ov = entries[st.shown].video; if (ov && !ov.paused) { ov.pause(); ov.currentTime = 0.05; }
  };

  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData;
  const canHover = window.matchMedia?.('(hover: hover)').matches ?? true;

  group.userData.screen = screen;
  group.userData.cards = [screen, play];
  group.userData.current = () => st.target;
  group.userData.setHover = (h) => { st.hoverT = h >= 0 ? 1 : 0; };
  group.userData.loadPreviews = () => entries.forEach((e) => e.load());
  group.userData.update = (t, dt, active) => {
    setActive(active < 0 ? 0 : active);
    // slide transition
    if (st.m < 1) {
      st.m = Math.min(1, st.m + dt / 0.75);
      mat.uniforms.m.value = st.m;
      if (st.m >= 1) { st.shown = st.target; mat.uniforms.tA.value = mat.uniforms.tB.value = entries[st.target].tex; mat.uniforms.m.value = 1; }
    }
    const e = entries[st.target];
    // title card: fade out → redraw → fade in
    if (st.infoPending) {
      st.infoA += (0 - st.infoA) * Math.min(1, dt * 14);
      if (st.infoA < 0.04) { info.draw(projects[st.target], st.target, N); st.infoPending = false; }
    } else st.infoA += ((st.hover > 0.5 && canHover ? 0.45 : 1) - st.infoA) * Math.min(1, dt * 5);
    infoMat.opacity = st.infoA;
    // hover preview (touch screens: just play the current one)
    st.hover += (st.hoverT - st.hover) * Math.min(1, dt * 8);
    const v = e.video;
    const want = !calm && (canHover ? st.hoverT > 0.5 : true) && st.m >= 1 && v && v.readyState >= 2 && e.vtex;
    st.vis += ((want ? 1 : 0) - st.vis) * Math.min(1, dt * 7);
    if (want) { if (vidMat.map !== e.vtex) vidMat.map = e.vtex, vidMat.needsUpdate = true; if (v.paused) v.play().catch(() => {}); }
    else if (st.vis < 0.03 && v && !v.paused) { v.pause(); v.currentTime = 0.05; }
    vidMat.opacity = st.vis; vid.visible = st.vis > 0.01;
    // play button
    const ps = 1 + st.hover * 0.16 + Math.sin(t * 2.2) * 0.015;
    play.scale.setScalar(ps);
    playMat.opacity = (1 - st.vis * 0.0) * clamp(st.infoA * 1.4) * (0.82 + st.hover * 0.18);
  };
  group.userData.debug = () => ({ ...st, previews: entries.map((e) => !!e.vtex) });
  group.userData.worldPosition = (i, out = new THREE.Vector3()) => out.set(0, S.y, S.z).add(group.position);
  return group;
}
