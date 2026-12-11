import gsap from 'gsap';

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
  }

  function play() {
    if (!current || media.querySelector('video, iframe')) return;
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
    media.appendChild(el);
    gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.5 });
    if (el.tagName === 'VIDEO') el.play?.().catch(() => {});
  }

  function fill(p) {
    $('mTitle').textContent = p.title && p.title !== p.client ? `${p.client} — ${p.title}` : p.client;
    bg.style.backgroundImage = p.poster ? `url("${p.poster}")` : '';
  }

  function open(project, index, total) {
    if (isOpen) return;
    isOpen = true;
    current = project;
    opener = document.activeElement;
    stopVideo();
    fill(project);
    root.classList.add('is-open');
    root.setAttribute('aria-hidden', 'false');
    onOpen();
    tl?.kill();
    tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    tl.fromTo(backdrop, { opacity: 0 }, { opacity: 1, duration: 0.6 })
      .fromTo(bg, { scale: 1.0 }, { scale: 1.35, duration: 2.4, ease: 'power2.out' }, 0)
      .fromTo(panel, { y: 30, opacity: 0, scale: 0.96 }, { y: 0, opacity: 1, scale: 1, duration: 0.8, ease: 'expo.out' }, 0.1)
      .fromTo([$('mTitle'), root.querySelector('.modal__close')], { opacity: 0, y: -10 }, { opacity: 1, y: 0, duration: 0.6, stagger: 0.05 }, 0.35);
    setTimeout(() => { if (isOpen) play(); }, 350);
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    stopVideo();
    tl?.kill();
    tl = gsap.timeline({
      defaults: { ease: 'power3.in' },
      onComplete: () => {
        root.classList.remove('is-open');
        root.setAttribute('aria-hidden', 'true');
        gsap.set([panel, backdrop, bg, $('mTitle'), root.querySelector('.modal__close')], { clearProps: 'all' });
        opener?.focus?.({ preventScroll: true });
      },
    });
    tl.to([panel, $('mTitle'), root.querySelector('.modal__close')], { opacity: 0, duration: 0.35 }).to(backdrop, { opacity: 0, duration: 0.35 }, 0.05);
    onClose();
  }

  root.querySelectorAll('[data-close]').forEach((el) => el.addEventListener('click', close));
  window.addEventListener('keydown', (e) => {
    if (!isOpen) return;
    if (e.key === 'Escape') close();
    if (e.key === 'Tab') {
      const f = [...root.querySelectorAll('button, a[href], video[controls]')].filter((x) => x.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  return { open, close, get isOpen() { return isOpen; } };
}
