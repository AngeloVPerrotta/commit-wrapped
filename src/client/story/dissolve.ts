// Transición T1: la pantalla se cubre de cuadraditos y se descubre la siguiente.
// Se dibuja en un canvas (9 columnas): pocas figuras por cuadro, barato en un celular de gama media.
// Los tiempos son fijos con setTimeout: si el navegador frena requestAnimationFrame, la historia no se traba.

export type Origin = 'corner' | 'center';

const COLS = 9;
const COVER = 300;
const UNCOVER = 360;
const POP = 90;

export interface Dissolve {
  run(colors: string[], origin: Origin, swap: () => void, done: () => void): void;
}

export function createDissolve(canvas: HTMLCanvasElement, frame: HTMLElement): Dissolve | null {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const context = ctx;
  let w = 0;
  let h = 0;

  const size = () => {
    const box = frame.getBoundingClientRect();
    w = box.width;
    h = box.height;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  return {
    run(colors, origin, swap, done) {
      canvas.hidden = false;
      size();
      const cw = w / COLS;
      const rows = Math.max(12, Math.round(h / cw));
      const ch = h / rows;
      const n = COLS * rows;
      const order = new Float32Array(n);
      const shade = new Float32Array(n);
      const fill: string[] = [];
      const maxD = origin === 'center' ? Math.hypot(COLS / 2, rows / 2) : Math.hypot(COLS - 1, rows - 1);
      for (let i = 0; i < n; i++) {
        const x = i % COLS;
        const y = Math.floor(i / COLS);
        const d = origin === 'center' ? Math.hypot(x + 0.5 - COLS / 2, y + 0.5 - rows / 2) : Math.hypot(x, rows - 1 - y);
        order[i] = (d / maxD) * 0.78 + Math.random() * 0.22;
        shade[i] = Math.random();
        fill.push(colors[Math.floor(Math.random() * colors.length)] ?? '#30a14e');
      }

      const t0 = performance.now();
      let swapped = false;
      let ended = false;
      const doSwap = () => {
        if (swapped) return;
        swapped = true;
        swap();
      };
      const end = () => {
        if (ended) return;
        ended = true;
        doSwap();
        context.clearRect(0, 0, w, h);
        canvas.hidden = true;
        done();
      };
      window.setTimeout(doSwap, COVER + 40);
      window.setTimeout(end, COVER + UNCOVER + 80);

      const draw = (now: number) => {
        if (ended) return;
        const t = now - t0;
        if (t >= COVER && !swapped) doSwap();
        context.clearRect(0, 0, w, h);
        for (let i = 0; i < n; i++) {
          const o = order[i] ?? 0;
          const a = o * (COVER - POP);
          const v = COVER + 30 + o * (UNCOVER - POP - 30);
          let s: number;
          if (t < a) continue;
          if (t < a + POP) {
            const p = (t - a) / POP;
            s = 1 - (1 - p) * (1 - p);
          } else if (t < v) s = 1;
          else if (t < v + POP) {
            const p = (t - v) / POP;
            s = 1 - p * p;
          } else continue;
          const x = (i % COLS) * cw;
          const y = Math.floor(i / COLS) * ch;
          context.fillStyle = fill[i] ?? '#30a14e';
          if (s >= 1) context.fillRect(x - 0.5, y - 0.5, cw + 1, ch + 1);
          else {
            const sw = cw * s;
            const sh = ch * s;
            context.fillRect(x + (cw - sw) / 2, y + (ch - sh) / 2, sw, sh);
          }
          const k = shade[i] ?? 0;
          if (k > 0.72) {
            context.fillStyle = k > 0.86 ? 'rgba(255,255,255,.14)' : 'rgba(0,0,0,.12)';
            context.fillRect(x + (cw * (1 - s)) / 2, y + (ch * (1 - s)) / 2, cw * s, ch * s);
          }
        }
        requestAnimationFrame(draw);
      };
      requestAnimationFrame(draw);
    },
  };
}
