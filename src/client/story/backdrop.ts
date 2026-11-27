// Fondo de escritorio: la grilla de contribuciones con los días de la persona, alineada con el patrón CSS
// (cuadrados de 13 px cada 16 px). De vez en cuando se enciende una celda, como un commit en vivo.
// En celular no se dibuja: el marco ocupa toda la pantalla.
import { level } from '../../shared/stats';

const PITCH = 16;
const SIZE = 13;
const INSET = 3;
const ALPHA = 0.42;

export function initBackdrop(canvas: HTMLCanvasElement, days: readonly number[], reduce: boolean): void {
  const ctx = canvas.getContext('2d');
  if (!ctx || days.length === 0) return;
  const context = ctx;
  const desktop = window.matchMedia('(min-width: 600px)');
  let w = 0;
  let h = 0;
  let cols = 0;
  let rows = 0;
  let colors: string[] = [];
  let shimmer = 0;
  let raf = 0;
  const live = new Map<number, number>();

  const levelAt = (c: number, r: number) => level(days[(c * 7 + (r % 7) + Math.floor(r / 7) * 113) % days.length] ?? 0);

  const readColors = () => {
    const style = getComputedStyle(canvas);
    colors = ['--c0', '--c1', '--c2', '--c3', '--c4'].map((name) => style.getPropertyValue(name).trim() || '#9be9a8');
  };

  const square = (c: number, r: number, lvl: number, alpha: number) => {
    if (lvl <= 0 || alpha <= 0) return;
    context.globalAlpha = alpha;
    context.fillStyle = colors[lvl] ?? '#40c463';
    const x = c * PITCH + INSET;
    const y = r * PITCH + INSET;
    context.beginPath();
    if (typeof context.roundRect === 'function') context.roundRect(x, y, SIZE, SIZE, 2.5);
    else context.rect(x, y, SIZE, SIZE);
    context.fill();
  };

  const drawAll = () => {
    context.globalAlpha = 1;
    context.clearRect(0, 0, w, h);
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) square(c, r, levelAt(c, r), ALPHA);
    context.globalAlpha = 1;
  };

  const layout = () => {
    if (!desktop.matches) return;
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (!w || !h) return;
    cols = Math.ceil(w / PITCH);
    rows = Math.ceil(h / PITCH);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawAll();
  };

  const tick = (now: number) => {
    raf = 0;
    for (const [cell, start] of live) {
      const c = Math.floor(cell / 10000);
      const r = cell % 10000;
      const p = (now - start) / 1400;
      context.clearRect(c * PITCH + INSET - 1, r * PITCH + INSET - 1, SIZE + 2, SIZE + 2);
      square(c, r, levelAt(c, r), ALPHA);
      if (p >= 1) {
        live.delete(cell);
        continue;
      }
      const env = p < 0.2 ? p / 0.2 : 1 - (p - 0.2) / 0.8;
      square(c, r, 4, env * 0.85);
    }
    context.globalAlpha = 1;
    if (live.size) raf = requestAnimationFrame(tick);
  };

  const start = () => {
    if (reduce || shimmer || !desktop.matches || document.hidden) return;
    shimmer = window.setInterval(() => {
      if (!cols || !rows) return;
      const c = Math.floor(Math.random() * cols);
      const r = Math.floor(Math.random() * rows);
      live.set(c * 10000 + r, performance.now());
      if (!raf) raf = requestAnimationFrame(tick);
    }, 180);
  };
  const stop = () => {
    window.clearInterval(shimmer);
    shimmer = 0;
  };

  readColors();
  layout();
  start();

  let pending = 0;
  window.addEventListener('resize', () => {
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(() => {
      layout();
      if (desktop.matches) start();
      else stop();
    });
  });
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    readColors();
    layout();
  });
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
}
