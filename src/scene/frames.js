import * as THREE from 'three';
import { HALL } from '../config.js';
import { frameAngle } from './castle.js';
import { shapeGeometry } from './props.js';
import { INK, fillMat, fillMatDS } from './wire.js';

function makePlaque(index, title, total, kind) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 160;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const draw = () => {
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = '#0a0a0a';
    ctx.textBaseline = 'middle';
    ctx.font = '500 34px Satoshi, "Manrope Variable", Manrope, system-ui, sans-serif';
    ctx.fillText(String(index + 1).padStart(2, '0') + ' / ' + String(total).padStart(2, '0') + '   ' + (kind || '').toUpperCase(), 36, 52);
    ctx.font = '700 66px Satoshi, "Manrope Variable", Manrope, system-ui, sans-serif';
    ctx.fillText(title.toUpperCase(), 36, 112);
    ctx.fillStyle = '#0a0a0a';
    ctx.fillRect(0, 0, 1024, 3);
    tex.needsUpdate = true;
  };
  draw();
  if (document.fonts?.ready) document.fonts.ready.then(draw);
  return tex;
}

export function buildFrames(projects) {
  const N = projects.length;
  const group = new THREE.Group();
  group.position.set(0, 0, 0); // castle-local; parent handles offset
  const entries = [];
  const loader = new THREE.TextureLoader();
  const W = HALL.frameW, H = HALL.frameH;
  const BORDER = 0.75;

  // picture-frame outline geometry (shared)
  const shape = new THREE.Shape();
  const ow = W / 2 + BORDER, oh = H / 2 + BORDER;
  shape.moveTo(-ow, -oh); shape.lineTo(ow, -oh); shape.lineTo(ow, oh); shape.lineTo(-ow, oh); shape.lineTo(-ow, -oh);
  const hole = new THREE.Path();
  hole.moveTo(-W / 2, -H / 2); hole.lineTo(-W / 2, H / 2); hole.lineTo(W / 2, H / 2); hole.lineTo(W / 2, -H / 2); hole.lineTo(-W / 2, -H / 2);
  shape.holes.push(hole);
  const frameGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.6, bevelEnabled: false });
  const frameEdges = new THREE.EdgesGeometry(frameGeo, 20);
  const gridGeo = (() => {
    const pts = [];
    const cols = 16, rows = 9;
    for (let i = 0; i <= cols; i++) pts.push(-W / 2 + (W * i) / cols, -H / 2, 0, -W / 2 + (W * i) / cols, H / 2, 0);
    for (let j = 0; j <= rows; j++) pts.push(-W / 2, -H / 2 + (H * j) / rows, 0, W / 2, -H / 2 + (H * j) / rows, 0);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    return g;
  })();

  projects.forEach((p, i) => {
    const holder = new THREE.Group();
    const ang = frameAngle(i, N);
    const r = HALL.inner - 1.7;
    holder.position.set(r * Math.sin(ang), HALL.frameY, r * Math.cos(ang));
    holder.lookAt(0, HALL.frameY, 0);

    const lm = new THREE.LineBasicMaterial({ color: INK });
    const inner = new THREE.Group();
    holder.add(inner);

    // frame
    const frame = new THREE.Group();
    frame.add(new THREE.Mesh(frameGeo, fillMat));
    frame.add(new THREE.LineSegments(frameEdges, lm));
    frame.position.z = -0.2;
    // inner bevel line
    const rect = (w, h, z) => new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-w / 2, -h / 2, z), new THREE.Vector3(w / 2, -h / 2, z),
        new THREE.Vector3(w / 2, h / 2, z), new THREE.Vector3(-w / 2, h / 2, z),
      ]), lm);
    inner.add(frame, rect(W + 0.7, H + 0.7, 0.45));

    // canvas of the artwork — white card (also the hit target)
    const card = new THREE.Mesh(
      new THREE.PlaneGeometry(W, H),
      new THREE.MeshBasicMaterial({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }),
    );
    card.position.z = 0.02;
    card.userData.projectIndex = i;
    inner.add(card);

    const grid = new THREE.LineSegments(gridGeo, new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.14 }));
    grid.position.z = 0.04;
    inner.add(grid);

    // sculpture in front of the card
    const sculpt = new THREE.Group();
    const geo = shapeGeometry(p.shape);
    sculpt.add(new THREE.Mesh(geo, fillMatDS));
    sculpt.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 1), lm));
    sculpt.scale.setScalar(H * 0.3);
    sculpt.position.z = 1.6;
    inner.add(sculpt);
    // floor line under the sculpture
    const ring = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(Array.from({ length: 49 }, (_, k) => new THREE.Vector3(Math.cos((k / 48) * 6.2832) * H * 0.34, -H * 0.38, Math.sin((k / 48) * 6.2832) * 1.6 + 1.6))),
      lm);
    inner.add(ring);

    // ── artwork: preview loop → poster → wire sculpture ──
    card.material.fog = false;
    const entry = { holder, inner, sculpt, card, lm, hover: 0, target: 0, tex: null, video: null, loaded: false, load: () => {} };
    const setMap = (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.minFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      card.material.map = tex;
      card.material.color.set(0xffffff);
      card.material.needsUpdate = true;
      sculpt.visible = false; ring.visible = false; grid.visible = false;
      entry.tex = tex;
    };
    if (p.poster) {
      loader.load(p.poster, (tex) => { if (!entry.tex) setMap(tex); }, undefined, () => {
        // thumbnail file missing → use the loop's first frame instead
        entry.posterFailed = true;
        if (entry.vtex && entry.videoCard) { inner.remove(entry.videoCard); entry.videoCard = null; setMap(entry.vtex); }
      });
    }
    if (p.preview) {
      const v = document.createElement('video');
      v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto';
      v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
      v.crossOrigin = 'anonymous';
      entry.video = v;
      entry.vis = 0;
      entry.load = () => {
        if (entry.loaded) return;
        entry.loaded = true;
        v.addEventListener('loadeddata', () => {
          const vtex = new THREE.VideoTexture(v);
          vtex.colorSpace = THREE.SRGBColorSpace;
          vtex.minFilter = THREE.LinearFilter;
          vtex.generateMipmaps = false;
          v.addEventListener('seeked', () => { vtex.needsUpdate = true; });
          entry.vtex = vtex;
          if (p.poster && !entry.posterFailed) {
            // static thumbnail stays underneath; the video fades in on top while hovered
            const vc = new THREE.Mesh(
              new THREE.PlaneGeometry(W, H),
              new THREE.MeshBasicMaterial({ map: vtex, transparent: true, opacity: 0, fog: false, depthWrite: false }),
            );
            vc.position.z = 0.035;
            vc.visible = false;
            inner.add(vc);
            entry.videoCard = vc;
          } else {
            setMap(vtex); // no poster file: the loop's first frame is the thumbnail
          }
          v.currentTime = 0.05;
          vtex.needsUpdate = true;
        }, { once: true });
        v.addEventListener('error', () => { entry.video = null; }, { once: true }); // file missing → keep the fallback
        v.src = p.preview;
        v.load();
      };
    }

    // plaque
    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(W * 0.62, (W * 0.62) * (160 / 1024)),
      new THREE.MeshBasicMaterial({ map: makePlaque(i, p.client, N, p.kind) }),
    );
    plaque.position.set(-W / 2 + (W * 0.62) / 2 - 0.2, -H / 2 - BORDER - 1.25, 0);
    holder.add(plaque);
    const plaqueEdge = new THREE.LineSegments(
      new THREE.EdgesGeometry(plaque.geometry), lm);
    plaqueEdge.position.copy(plaque.position);
    holder.add(plaqueEdge);

    // hanging chains
    for (const s of [-1, 1]) {
      const geoC = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(s * (W / 2 + BORDER - 0.4), H / 2 + BORDER, 0.1),
        new THREE.Vector3(s * 2.2, H / 2 + BORDER + 9, 0.1),
      ]);
      holder.add(new THREE.Line(geoC, lm));
    }

    group.add(holder);
    entries.push(entry);
  });

  const cards = entries.map((e) => e.card);

  group.userData.cards = cards;
  group.userData.setHover = (idx) => entries.forEach((e, i) => { e.target = i === idx ? 1 : 0; });
  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData;
  const canHover = window.matchMedia?.('(hover: hover)').matches ?? true;
  group.userData.loadPreviews = () => entries.forEach((e) => e.load());
  group.userData.update = (t, dt, active) => {
    entries.forEach((e, i) => {
      e.hover += (e.target - e.hover) * Math.min(1, dt * 9);
      const act = i === active ? 1 : 0;
      e.sculpt.rotation.y += dt * (0.35 + e.hover * 1.6);
      e.sculpt.rotation.x = Math.sin(t * 0.6 + i) * 0.25;
      e.sculpt.position.z = 1.6 + e.hover * 0.8 + act * 0.2;
      e.inner.scale.setScalar(1 + e.hover * 0.035);
      e.holder.position.y = HALL.frameY + Math.sin(t * 0.8 + i * 1.7) * 0.12;
      const v = e.video;
      if (v) {
        // static thumbnail → muted preview only while hovered (touch screens: the frame in view)
        const want = !calm && (canHover ? e.target > 0.5 : i === active) && v.readyState >= 2;
        e.vis += ((want ? 1 : 0) - e.vis) * Math.min(1, dt * 8);
        if (want && v.paused) v.play().catch(() => {});
        else if (!want && e.vis < 0.03 && !v.paused) { v.pause(); v.currentTime = 0.05; }
        if (e.videoCard) {
          e.videoCard.material.opacity = e.vis;
          e.videoCard.visible = e.vis > 0.01;
        }
      }
    });
  };
  group.userData.debug = () => entries.map((e) => ({ paused: e.video ? e.video.paused : null, vis: +e.vis?.toFixed?.(2), overlay: !!e.videoCard }));
  group.userData.worldPosition = (i, out = new THREE.Vector3()) => entries[i].holder.getWorldPosition(out);
  return group;
}
