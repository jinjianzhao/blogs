import { drawChapter, durations } from './frontier-film-draw.js?v=9a750bfa16';

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
let active;

function mountChapter(root) {
  const chapter = Number(root.dataset.frontierFilm);
  const canvas = root.querySelector('canvas');
  const play = root.querySelector('.frontier-film-play');
  const replay = root.querySelector('.frontier-film-replay');
  const seek = root.querySelector('input');
  const duration = durations[chapter] - .32;
  let time = Number(root.dataset.posterTime);
  let visible = false;
  let frame = 0;
  let previous;
  let playing = false;

  function render() {
    drawChapter(canvas, chapter, time);
    seek.value = time;
    seek.setAttribute('aria-valuetext', `${Math.floor(time)} 秒，共约 ${Math.round(duration)} 秒`);
  }

  function stop() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    previous = undefined;
    playing = false;
    play.textContent = '播放';
    if (active === stop) active = undefined;
  }

  function tick(now) {
    if (!playing || !visible) { stop(); return; }
    if (previous !== undefined) time = Math.min(duration, time + Math.min(.1, (now - previous) / 1000));
    previous = now;
    render();
    if (time >= duration) stop();
    else frame = requestAnimationFrame(tick);
  }

  function start(reset = false) {
    if (reset) time = 0;
    if (!visible || document.hidden) { render(); return; }
    if (time >= duration) time = 0;
    active?.();
    active = stop;
    playing = true;
    play.textContent = '暂停';
    frame = requestAnimationFrame(tick);
  }

  const fit = () => {
    const width = Math.min(1080, Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio)));
    if (!width || width === canvas.width) return;
    canvas.width = canvas.height = width;
    render();
  };
  new ResizeObserver(fit).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!visible) stop();
  }, { threshold: .12 }).observe(canvas);
  seek.max = duration;
  seek.addEventListener('input', () => { time = Number(seek.value); render(); });
  play.addEventListener('click', () => { if (playing) stop(); else start(time === Number(root.dataset.posterTime) && !root.dataset.started); root.dataset.started = 'true'; });
  replay.addEventListener('click', () => { root.dataset.started = 'true'; start(true); });
  document.fonts.ready.then(() => { fit(); render(); });
}

for (const root of document.querySelectorAll('#frontier-sft [data-frontier-film]')) mountChapter(root);
document.addEventListener('visibilitychange', () => { if (document.hidden) active?.(); });
reduceMotion.addEventListener('change', () => { if (reduceMotion.matches) active?.(); });
