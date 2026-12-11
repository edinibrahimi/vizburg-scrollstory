import '@fontsource-variable/manrope';
import './style.css';
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

import { PHASE, HALL, CASTLE, projects, chapters } from './config.js';
import { createWorld } from './scene/world.js';
import { createRig } from './rig/camera-rig.js';
import { createModal } from './ui/modal.js';

gsap.registerPlugin(ScrollTrigger);

const $ = (id) => document.getElementById(id);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const params = new URLSearchParams(location.search);
const debugP = params.get('p');

const state = { p: debugP ? parseFloat(debugP) : 0 };

function webglOk() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}

function boot() {
  if (!webglOk()) {
    $('loader').innerHTML = '<p style="max-width:32ch;text-align:center;line-height:1.5">WebGL isn’t available in this browser, so the 3D world can’t load. Try a recent version of Chrome, Safari, Edge or Firefox.</p>';
    return;
  }

  const world = createWorld($('gl'));
  const rig = createRig(world);
  const { camera, frames } = world;
  const N = projects.length;

  // ── Lenis smooth scroll ⇄ GSAP ScrollTrigger ──
  let lenis = null;
  if (!debugP) {
    lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9, touchMultiplier: 1.4 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    gsap.to(state, {
      p: 1, ease: 'none',
      scrollTrigger: { trigger: '#scroll', start: 'top top', end: 'bottom bottom', scrub: 0.35 },
    });
  }
  const scrollToP = (p, duration = 2.4) => {
    const max = document.documentElement.scrollHeight - innerHeight;
    if (lenis) lenis.scrollTo(p * max, { duration, easing: (t) => 1 - Math.pow(1 - t, 4) });
    else state.p = p;
  };

  // ── captions ──
  const capsEl = $('captions');
  const caps = chapters.map((c) => {
    const el = document.createElement('div');
    el.className = `cap cap--${c.pos}`;
    el.innerHTML = `${c.kicker ? `<div class="cap__kicker">${c.kicker}</div>` : ''}<div class="cap__title">${c.title}</div>${c.text ? `<p class="cap__text">${c.text}</p>` : ''}`;
    capsEl.appendChild(el);
    return { ...c, el };
  });
  const fade = 0.012;
  const capUpdate = (p) => {
    for (const c of caps) {
      const a = (c.at[0] <= 0 ? 1 : sstep(c.at[0], c.at[0] + fade * 1.6, p)) * (1 - sstep(c.at[1] - fade * 1.6, c.at[1], p));
      c.el.style.opacity = a.toFixed(3);
      c.el.style.visibility = a < 0.005 ? 'hidden' : 'visible';
      const y = (1 - a) * 24;
      c.el.style.transform = c.pos === 'center' ? `translate(-50%, ${y}px)` : `translateY(${y}px)`;
    }
  };

  // ── rail ──
  const railBtns = [...document.querySelectorAll('#rail button')];
  railBtns.forEach((b) => b.addEventListener('click', () => scrollToP(parseFloat(b.dataset.p), 3)));
  const railUpdate = (p) => {
    $('railFill').style.height = `${p * 100}%`;
    let on = 0;
    railBtns.forEach((b, i) => { if (p >= parseFloat(b.dataset.p) - 0.01) on = i; });
    railBtns.forEach((b, i) => b.classList.toggle('is-on', i === on));
  };
  document.querySelector('[data-goto="gallery"]').addEventListener('click', () => scrollToP(PHASE.orbit[0] + 0.5 / N * (PHASE.orbit[1] - PHASE.orbit[0]), 5));

  // ── cinema HUD: titles above thumbnails ──
  const g = $('galleryHud');
  g.hidden = false;
  const strip = $('gStrip');
  const frameP = (i) => PHASE.orbit[0] + ((i + 0.5) / N) * (PHASE.orbit[1] - PHASE.orbit[0]);
  projects.forEach((p, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'tile'; b.setAttribute('aria-label', `${p.client} — ${p.title}`);
    b.innerHTML = `<span class="tile__t"></span><span class="tile__img"><b>${String(i + 1).padStart(2, '0')}</b></span>`;
    b.querySelector('.tile__t').textContent = p.client;
    if (p.poster) {
      const img = new Image();
      img.alt = '';
      img.onload = () => b.querySelector('.tile__img').prepend(img);
      img.src = p.poster;
    }
    b.addEventListener('click', () => scrollToP(frameP(i), 1.6));
    strip.appendChild(b);
  });
  let shown = -2;
  const galleryUpdate = (active, p) => {
    g.classList.toggle('is-on', p >= PHASE.flight[1] - 0.045);
    if (active === shown) return;
    shown = active;
    const idx = Math.max(0, active);
    $('gCount').textContent = `${String(idx + 1).padStart(2, '0')} / ${String(N).padStart(2, '0')}`;
    [...strip.children].forEach((d, i) => {
      d.classList.toggle('is-on', i === idx);
      if (i === idx) d.scrollIntoView?.({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    });
  };
  const step = (dir) => {
    const cur = Math.max(0, rig.state.active);
    const next = clamp(cur + dir, 0, N - 1);
    if (next !== cur) scrollToP(frameP(next), 1.6);
  };
  $('gPrev').addEventListener('click', () => step(-1));
  $('gNext').addEventListener('click', () => step(1));

  // dark UI once we are inside the castle
  let dark = false;
  const darkUpdate = () => {
    const d = camera.position.z < CASTLE.z + HALL.outer - 1.5;
    if (d !== dark) { dark = d; document.body.classList.toggle('is-dark', d); document.querySelector('meta[name=theme-color]')?.setAttribute('content', d ? '#0b0c10' : '#ffffff'); }
  };

  // ── modal ──
  const modal = createModal({
    onOpen: () => { lenis?.stop(); },
    onClose: () => {
      lenis?.start();
      gsap.to(rig.state.focus, { amount: 0, duration: 0.9, ease: 'power3.inOut' });
    },
  });
  const openProject = (i) => {
    if (modal.isOpen) return;
    rig.state.focus.idx = i;
    gsap.to(rig.state.focus, { amount: 1, duration: 1.0, ease: 'power3.inOut' });
    gsap.delayedCall(0.55, () => modal.open(projects[i], i, N));
  };

  // ── pointer: parallax + frame picking ──
  const qx = gsap.quickTo(rig.pointer, 'x', { duration: 0.9, ease: 'power3.out' });
  const qy = gsap.quickTo(rig.pointer, 'y', { duration: 0.9, ease: 'power3.out' });
  const ndc = new THREE.Vector2();
  const ray = new THREE.Raycaster();
  let hover = -1;
  const inGallery = () => state.p >= PHASE.orbit[0] - 0.005;
  const pick = () => {
    ray.setFromCamera(ndc, camera);
    return ray.intersectObjects(frames.userData.cards, false).length ? frames.userData.current() : -1;
  };
  let drag = null, moved = false;
  window.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, t: performance.now() }; moved = false; });
  window.addEventListener('pointerup', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 10) moved = true;
    if (inGallery() && !modal.isOpen && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) step(dx < 0 ? 1 : -1);
    drag = null;
  });
  window.addEventListener('pointermove', (e) => {
    ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    qx(ndc.x); qy(ndc.y);
    if (!inGallery() || modal.isOpen) return;
    const h = pick();
    if (h !== hover) {
      hover = h;
      frames.userData.setHover(h);
      document.body.style.cursor = h >= 0 ? 'pointer' : '';
    }
  });
  window.addEventListener('click', (e) => {
    if (moved || !inGallery() || modal.isOpen || e.target.closest('button, a, .cinema, .modal')) return;
    ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    const h = pick();
    if (h >= 0) openProject(h);
  });
  window.addEventListener('keydown', (e) => {
    if (modal.isOpen || !inGallery()) return;
    if (e.key === 'ArrowRight') step(1);
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'Enter' && rig.state.active >= 0) openProject(rig.state.active);
  });

  // ── hint ──
  const hint = $('hint');

  let previewsRequested = false;
  // ── main loop ──
  let last = performance.now() / 1000;
  gsap.ticker.add(() => {
    const now = performance.now() / 1000;
    const dt = Math.min(0.05, now - last);
    last = now;
    const p = state.p;
    if (!previewsRequested && p > 0.5) { previewsRequested = true; frames.userData.loadPreviews(); }
    const active = rig.update(p, dt);
    world.update(now, dt, active);
    world.render();
    capUpdate(p);
    railUpdate(p);
    galleryUpdate(active, p);
    darkUpdate();
    hint.style.opacity = p < 0.012 ? 1 : 0;
    if (hover >= 0 && !inGallery()) { hover = -1; frames.userData.setHover(-1); document.body.style.cursor = ''; }
  });

  if (params.has('debug')) window.__vz = { state, world, rig, scrollToP };

  // reveal
  const loader = $('loader');
  gsap.delayedCall(0.4, () => loader.classList.add('is-done'));
  gsap.from('.top > *', { y: -20, opacity: 0, duration: 1, delay: 0.7, stagger: 0.1, ease: 'power3.out' });
  window.addEventListener('load', () => ScrollTrigger.refresh());
}

// let the loader paint first, then build the (synchronous) world
requestAnimationFrame(() => setTimeout(boot, 30));
