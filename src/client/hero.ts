// Encabezado: una grilla de contribuciones que se llena de izquierda a derecha (el año pasando)
// mientras caen los cuadraditos que forman el año. Al pasar el mouse, las celdas se encienden.
import { pixelOn, pixelWidth } from '../shared/pixelfont';
import { seeded } from '../shared/sample';

interface Cell {
  col: number;
  row: number;
  level: number;
  text: boolean;
  delay: number;
  boostAt: number;
}

const ROWS = 11;
const TEXT_TOP = 2;

export function initHero(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const context = ctx;
  const word = canvas.dataset.word ?? '2026';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let width = 0;
  let height = 0;
  let pitch = 0;
  let size = 0;
  let cols = 0;
  let cells: Cell[] = [];
  let colors: string[] = [];
  let start = performance.now();
  let raf = 0;
  let running = false;
  let introDone = reduce;

  const readColors = () => {
    const style = getComputedStyle(canvas);
    colors = ['--c0', '--c1', '--c2', '--c3', '--c4'].map((name) => style.getPropertyValue(name).trim() || '#ebedf0');
  };

  const build = () => {
    const rnd = seeded(2026);
    const textWidth = pixelWidth(word);
    const textLeft = Math.floor((cols - textWidth) / 2);
    cells = [];
    for (let col = 0; col < cols; col++) {
      for (let row = 0; row < ROWS; row++) {
        const tc = col - textLeft;
        const tr = row - TEXT_TOP;
        const text = pixelOn(word, tc, tr);
        const inTextBox = tc >= -1 && tc <= textWidth && tr >= -1 && tr <= 7;
        const x = rnd();
        let lvl: number;
        // El año va con el verde más fuerte y el fondo nunca pasa del nivel 2, para que se lea.
        if (text) lvl = 4;
        else if (inTextBox) lvl = 0;
        else lvl = x < 0.55 ? 0 : x < 0.86 ? 1 : 2;
        cells.push({
          col,
          row,
          level: lvl,
          text,
          delay: text ? 650 + tc * 34 + (6 - tr) * 26 + rnd() * 90 : col * 15 + rnd() * 140,
          boostAt: -1e9,
        });
      }
    }
  };

  const layout = () => {
    width = canvas.clientWidth;
    if (!width) return;
    const minCols = pixelWidth(word) + 4;
    cols = width >= 1100 ? 53 : width >= 760 ? 41 : Math.max(minCols, 29);
    pitch = width / cols;
    size = pitch * 0.8;
    height = Math.round(pitch * ROWS);
    canvas.style.height = `${height}px`;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    build();
  };

  const rect = (x: number, y: number, s: number, fill: string, alpha = 1) => {
    context.globalAlpha = alpha;
    context.fillStyle = fill;
    const r = Math.max(1.5, s * 0.18);
    context.beginPath();
    if (typeof context.roundRect === 'function') context.roundRect(x, y, s, s, r);
    else context.rect(x, y, s, s);
    context.fill();
  };

  const draw = (now: number) => {
    const t = introDone ? 1e9 : now - start;
    context.clearRect(0, 0, width, height);
    const inset = (pitch - size) / 2;
    let pending = false;
    for (const cell of cells) {
      const x = cell.col * pitch + inset;
      const y = cell.row * pitch + inset;
      rect(x, y, size, colors[0] ?? '#ebedf0');
      const dur = cell.text ? 560 : 420;
      const p = Math.min(1, Math.max(0, (t - cell.delay) / dur));
      if (p < 1) pending = true;
      if (p <= 0) continue;
      const since = now - cell.boostAt;
      const boost = cell.text ? 0 : since < 900 ? 2 : 0;
      const lvl = Math.max(cell.level, boost);
      if (lvl === 0) continue;
      if (cell.text) {
        const e = p * p; // cae acelerando, como algo que se suelta
        const fallFrom = -(y + size + 12);
        rect(x, y + fallFrom * (1 - e), size, colors[lvl] ?? '#216e39');
      } else {
        rect(x, y, size, colors[lvl] ?? '#9be9a8', 1 - (1 - p) * (1 - p));
      }
    }
    context.globalAlpha = 1;
    if (!pending) introDone = true;
  };

  const loop = (now: number) => {
    draw(now);
    if (running) raf = requestAnimationFrame(loop);
  };

  const play = () => {
    if (running || reduce) return;
    running = true;
    raf = requestAnimationFrame(loop);
  };
  const pause = () => {
    running = false;
    cancelAnimationFrame(raf);
  };

  // Contribuciones "en vivo": de vez en cuando se enciende una celda al azar.
  let shimmer = 0;
  const startShimmer = () => {
    if (reduce || shimmer) return;
    shimmer = window.setInterval(() => {
      if (!introDone || !cells.length) return;
      const cell = cells[Math.floor(Math.random() * cells.length)];
      if (cell && !cell.text) cell.boostAt = performance.now();
    }, 160);
  };
  const stopShimmer = () => {
    window.clearInterval(shimmer);
    shimmer = 0;
  };

  canvas.addEventListener('pointermove', (event) => {
    if (reduce) return;
    const box = canvas.getBoundingClientRect();
    const col = Math.floor((event.clientX - box.left) / pitch);
    const row = Math.floor((event.clientY - box.top) / pitch);
    const now = performance.now();
    for (const cell of cells) {
      if (Math.abs(cell.col - col) + Math.abs(cell.row - row) <= 1) cell.boostAt = now - (cell.col === col && cell.row === row ? 0 : 200);
    }
  });

  readColors();
  layout();
  if (reduce) draw(performance.now());

  new ResizeObserver(() => {
    const previous = width;
    layout();
    if (previous && Math.abs(previous - width) > 2) introDone = true;
    draw(performance.now());
  }).observe(canvas);

  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    readColors();
    draw(performance.now());
  });

  const visibility = new IntersectionObserver(([entry]) => {
    if (entry?.isIntersecting && !document.hidden) {
      play();
      startShimmer();
    } else {
      pause();
      stopShimmer();
    }
  });
  visibility.observe(canvas);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      pause();
      stopShimmer();
    } else {
      play();
      startShimmer();
    }
  });
  start = performance.now();
}
