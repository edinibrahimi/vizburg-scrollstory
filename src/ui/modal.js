import gsap from 'gsap';
import { AUTOPLAY_ON_OPEN } from '../config.js';

const $ = (id) => document.getElementById(id);

function embedUrl(video) {
  if (video.type === 'youtube') return `https://www.youtube-nocookie.com/embed/${video.src}?autoplay=1&rel=0&modestbranding=1`;
  if (video.type === 'vimeo') {
    const [id, h] = String(video.src).replace(/^.*vimeo\.com\//, '').split(/[?&]h=|\?/).filter(Boolean);
    return `https://player.vimeo.com/video/${id}?${h ? `h=${h}&` : ''}autoplay=1&title=0&byline=0&portrait=0&dnt=1`;
  }
  return null;
}

export function createModal({ onOpen = () => {}, onClose = () => {} } = {}) {
  const root = $('modal');
  const panel = root.querySelector('.modal__panel');
  const backdrop = root.querySelector('.modal__backdrop');
  const media = $('mMedia');
  const poster = $('mPoster');
  const bg = document.createElement('div');
  bg.className = 'modal__bg';
  backdrop.prepend(bg);
  let current = null;
  let opener = null;
  let isOpen = false;
  let tl = null;

  function stopVideo() {
    media.querySelectorAll('video, iframe').forEach((el) => {
      if (el.tagName === 'VIDEO') el.pause();
      el.remove();
    });
    root.classList.remove('is-playing');
  }

  function play() {
    if (!current || root.classList.contains('is-playing')) return;
    const { video, poster: img } = current;
    let el;
    const url = embedUrl(video);
    if (url) {
      el = document.createElement('iframe');
      el.src = url;
      el.allow = 'autoplay; fullscreen; picture-in-picture';
      el.allowFullscreen = true;
      el.title = current.title;
    } else {
      el = document.createElement('video');
      el.src = video.src;
      el.controls = true;
      el.autoplay = true;
      el.playsInline = true;
      if (img) el.poster = img;
    }
    poster.querySelectorAll('video').forEach((x) => x.pause());
    media.appendChild(el);
    const shown = () => root.classList.add('is-playing');
    el.addEventListener(el.tagName === 'VIDEO' ? 'playing' : 'load', shown, { once: true });
    setTimeout(shown, 2500);
    gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.5 });
    if (el.tagName === 'VIDEO') el.play?.().catch(() => {});
    $('mPlay2').innerHTML = 'Playing <i>●</i>';
  }

  function fill(p, index, total) {
    $('mKicker').textContent = `${String(index + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')} — ${p.kind}`;
    $('mTitle').textContent = p.client;
    $('mDesc').textContent = p.description;
    const rows = [['Client', p.client], ['Project', p.title], ['Format', p.kind], ['Year', p.year], ['Role', p.role]].filter((r) => r[1]);
    $('mMeta').innerHTML = rows.map(() => '<dt></dt><dd></dd>').join('');
    const dts = $('mMeta').querySelectorAll('dt'), dds = $('mMeta').querySelectorAll('dd');
    rows.forEach(([k, v], i) => { dts[i].textContent = k; dds[i].textContent = v; });
    $('mTags').innerHTML = '';
    (p.tags || [p.kind]).forEach((t) => { const s = document.createElement('span'); s.textContent = t; $('mTags').appendChild(s); });
    poster.innerHTML = '';
    bg.style.backgroundImage = p.poster ? `url("${p.poster}")` : '';
    $('mPlay2').innerHTML = 'Play video <i>▶</i>';
  }

  function open(project, index, total) {
    if (isOpen) return;
    isOpen = true;
    current = project;
    opener = document.activeElement;
    stopVideo();
    fill(project, index, total);
    root.classList.add('is-open');
    root.setAttribute('aria-hidden', 'false');
    onOpen();
    tl?.kill();
    tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    tl.fromTo(backdrop, { opacity: 0 }, { opacity: 1, duration: 0.6 })
      .fromTo(bg, { scale: 1.0 }, { scale: 1.35, duration: 2.4, ease: 'power2.out' }, 0)
      .fromTo(panel, { y: 50, opacity: 0, clipPath: 'inset(0 0 100% 0)' }, { y: 0, opacity: 1, clipPath: 'inset(0 0 0% 0)', duration: 0.9, ease: 'expo.out' }, 0.05)
      .fromTo(root.querySelectorAll('.modal__info > *'), { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7, stagger: 0.06 }, 0.3)
      .fromTo($('mPlay'), { scale: 0.4, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.7, ease: 'back.out(2)', clearProps: 'transform,opacity' }, 0.45);
    if (AUTOPLAY_ON_OPEN) setTimeout(() => { if (isOpen) play(); }, 450);
    else setTimeout(() => $('mPlay').focus({ preventScroll: true }), 300);
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    stopVideo();
    poster.querySelectorAll('video').forEach((x) => x.pause());
    tl?.kill();
    tl = gsap.timeline({
      defaults: { ease: 'power3.in' },
      onComplete: () => {
        root.classList.remove('is-open');
        root.setAttribute('aria-hidden', 'true');
        gsap.set([panel, backdrop, bg], { clearProps: 'all' });
        opener?.focus?.({ preventScroll: true });
      },
    });
    tl.to(panel, { y: 30, opacity: 0, duration: 0.4 }).to(backdrop, { opacity: 0, duration: 0.35 }, 0.05);
    onClose();
  }

  root.querySelectorAll('[data-close]').forEach((el) => el.addEventListener('click', close));
  $('mPlay').addEventListener('click', play);
  $('mPlay2').addEventListener('click', play);
  window.addEventListener('keydown', (e) => {
    if (!isOpen) return;
    if (e.key === 'Escape') close();
    if (e.key === 'Tab') {
      const f = [...panel.querySelectorAll('button, a[href], video[controls]')].filter((x) => x.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  return { open, close, get isOpen() { return isOpen; } };
}
