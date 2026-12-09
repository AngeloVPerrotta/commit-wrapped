// Animaciones de cada pantalla. El HTML ya llega en su estado final: cada escena arranca desde
// «antes» con Web Animations (fill: 'backwards') o con un tick que recibe el tiempo de la pantalla
// (se congela al pausar). Al salir, el controlador cancela todo y llama a reset(): queda el estado final.
import type { StoryModel } from '../../shared/story';
import type { WrappedStats } from '../../shared/wrapped';
import type { Sfx } from './music';

export interface SceneCtx {
  model: StoryModel;
  stats: WrappedStats;
  nf: Intl.NumberFormat;
  sfx: (kind: Sfx) => void;
  /** true en la primera pintada de la portada: ya está en pantalla, no hay entrada. */
  first: boolean;
}

export interface SceneRun {
  tick?: (t: number) => void;
  reset?: () => void;
}

type Scene = (el: HTMLElement, ctx: SceneCtx) => SceneRun;

const EASE = 'cubic-bezier(.2,.75,.2,1)';
const POP = 'cubic-bezier(.3,1.5,.5,1)';

const $ = <E extends Element = HTMLElement>(root: ParentNode, sel: string) => root.querySelector<E & HTMLElement>(sel);
const $$ = (root: ParentNode, sel: string) => Array.from(root.querySelectorAll<HTMLElement>(sel));
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeOut = (p: number) => 1 - Math.pow(1 - p, 3);

function rise(el: Element | null | undefined, delay: number, distance = '5cqw', duration = 520): void {
  el?.animate(
    [
      { opacity: 0, transform: `translateY(${distance})` },
      { opacity: 1, transform: 'none' },
    ],
    { duration, delay, easing: EASE, fill: 'backwards' },
  );
}

function pop(el: Element | null | undefined, delay: number, duration = 380): void {
  el?.animate(
    [
      { opacity: 0, transform: 'scale(.2)' },
      { opacity: 1, transform: 'none' },
    ],
    { duration, delay, easing: POP, fill: 'backwards' },
  );
}

/** Junta ticks y resets de una escena. */
class Run implements SceneRun {
  private ticks: ((t: number) => void)[] = [];
  private resets: (() => void)[] = [];
  onTick(fn: (t: number) => void): this {
    this.ticks.push(fn);
    return this;
  }
  onReset(fn: () => void): this {
    this.resets.push(fn);
    return this;
  }
  /** Contador que sube hasta el valor final y vuelve al texto original al terminar. */
  count(el: HTMLElement | null, target: number, start: number, duration: number, format: (v: number) => string): this {
    if (!el) return this;
    const final = el.textContent ?? '';
    el.textContent = format(0);
    let done = false;
    this.onTick((t) => {
      if (done) return;
      const p = clamp01((t - start) / duration);
      if (p >= 1) {
        el.textContent = final;
        done = true;
      } else el.textContent = format(Math.round(target * easeOut(p)));
    });
    this.onReset(() => (el.textContent = final));
    return this;
  }
  tick = (t: number) => {
    for (const fn of this.ticks) fn(t);
  };
  reset = () => {
    for (const fn of this.resets) fn();
  };
}

/** Celdas de un número de cuadraditos cayendo desde arriba, columna por columna. */
function dropPixels(root: ParentNode, sel: string, delay: number): void {
  const cells = $$(root, sel);
  cells.forEach((cell) => {
    const col = Number(cell.dataset.c ?? 0);
    const row = Number(cell.dataset.r ?? 0);
    cell.animate(
      [
        { opacity: 0, transform: 'translateY(-60cqh)' },
        { opacity: 1, transform: 'translateY(0)', offset: 0.86 },
        { transform: 'translateY(-.6cqw)', offset: 0.93 },
        { transform: 'none' },
      ],
      { duration: 620, delay: delay + col * 32 + (6 - row) * 26 + Math.random() * 70, easing: 'cubic-bezier(.55,0,.9,.5)', fill: 'backwards' },
    );
  });
}

const cover: Scene = (el, ctx) => {
  const run = new Run();
  const cells = $$(el, '.cv-year i.on');
  if (ctx.first) {
    // Ya está en pantalla: solo un brillo suave, como contribuciones en vivo.
    const original = cells.map((c) => c.className);
    const timer = window.setInterval(() => {
      const k = Math.floor(Math.random() * cells.length);
      const cell = cells[k];
      if (!cell) return;
      cell.className = `on l${1 + Math.floor(Math.random() * 2)}`;
      window.setTimeout(() => (cell.className = original[k] ?? cell.className), 700);
    }, 320);
    run.onReset(() => {
      window.clearInterval(timer);
      cells.forEach((c, i) => (c.className = original[i] ?? c.className));
    });
    return run;
  }
  dropPixels(el, '.cv-year i.on', 120);
  pop($(el, '.cv-avatar'), 700, 520);
  rise($(el, '.cv-names'), 850);
  rise($(el, '.cv-start'), 1100);
  return run;
};

const year: Scene = (el, ctx) => {
  const run = new Run();
  const cells = $$(el, '.y3-cal i:not(.x)');
  const finals = cells.map((c) => c.className);
  const days = ctx.stats.days;
  const sums: number[] = [0];
  days.forEach((v, i) => sums.push((sums[i] ?? 0) + v));
  const num = $(el, '.y3-num');
  const date = $(el, '.y3-date');
  const finalNum = num?.textContent ?? '';
  const finalDate = date?.textContent ?? '';
  const df = new Intl.DateTimeFormat(ctx.model.lang, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const y = ctx.model.year;
  cells.forEach((c) => (c.className = 'u'));
  if (num) num.textContent = ctx.nf.format(0);
  let filled = 0;
  let cur: HTMLElement | undefined;
  let month = -1;
  let done = false;
  const START = 250;
  const FILL = 3000;
  run.onTick((t) => {
    if (done) return;
    const p = clamp01((t - START) / FILL);
    const target = Math.round(p * cells.length);
    if (target === filled && p < 1) return;
    while (filled < target) {
      const cell = cells[filled];
      if (cell) cell.className = finals[filled] ?? '';
      filled++;
    }
    cur?.classList.remove('cur');
    if (p >= 1) {
      if (num) num.textContent = finalNum;
      if (date) date.textContent = finalDate;
      done = true;
      return;
    }
    cur = cells[filled - 1];
    cur?.classList.add('cur');
    if (num) num.textContent = ctx.nf.format(sums[Math.min(filled, days.length)] ?? 0);
    const d = new Date(Date.UTC(y, 0, Math.max(1, filled)));
    if (date) date.textContent = df.format(d);
    if (d.getUTCMonth() !== month) {
      month = d.getUTCMonth();
      ctx.sfx('tick');
    }
  });
  run.onReset(() => {
    cells.forEach((c, i) => (c.className = finals[i] ?? ''));
    if (num) num.textContent = finalNum;
    if (date) date.textContent = finalDate;
  });
  rise($(el, '.y3-parts'), START + FILL + 100);
  rise($(el, '.y3-line'), START + FILL + 350);
  return run;
};

const busiest: Scene = (el) => {
  const run = new Run();
  $$(el, '.bz-num i.on').forEach((cell) => {
    const col = Number(cell.dataset.c ?? 0);
    const row = Number(cell.dataset.r ?? 0);
    pop(cell, 150 + col * 38 + row * 22, 420);
  });
  rise($(el, '.bz-unit'), 800);
  rise($(el, '.bz-date'), 1000, '6cqw', 600);
  rise($(el, '.bz-line'), 1500);
  return run;
};

const streak: Scene = (el, ctx) => {
  const run = new Run();
  const st = $$(el, '.sk-cal i.st');
  const z = $$(el, '.sk-cal i.z');
  st.forEach((c) => c.classList.remove('st'));
  z.forEach((c) => c.classList.remove('z'));
  let a = 0;
  let b = 0;
  run.onTick((t) => {
    const p = clamp01((t - 300) / 1500);
    const ta = Math.round(p * st.length);
    while (a < ta) st[a++]?.classList.add('st');
    const q = clamp01((t - 2300) / 1300);
    const tb = Math.round(q * z.length);
    while (b < tb) z[b++]?.classList.add('z');
  });
  run.onReset(() => {
    st.forEach((c) => c.classList.add('st'));
    z.forEach((c) => c.classList.add('z'));
  });
  run.count($(el, '.sk-num'), ctx.model.streak.value, 300, 1500, (v) => ctx.nf.format(v));
  run.count($(el, '.sk-tnum'), ctx.model.tokens.value, 2300, 1300, (v) => ctx.nf.format(v));
  rise($(el, '.sk-line'), 1900);
  rise($(el, '.sk-tokens'), 2100);
  rise($(el, '.sk-tline'), 3700);
  return run;
};

const hours: Scene = (el) => {
  const run = new Run();
  rise($(el, '.hr-peak'), 0);
  rise($(el, '.hr-band'), 350);
  $$(el, '.hr-stack').forEach((stack, i) => {
    stack.animate([{ transform: 'translateY(102%)' }, { transform: 'none' }], { duration: 640, delay: 500 + i * 42, easing: EASE, fill: 'backwards' });
  });
  rise($(el, '.hr-night'), 1800);
  rise($(el, '.hr-night-line'), 2100);
  rise($(el, '.st-note'), 2400);
  return run;
};

const friday: Scene = (el, ctx) => {
  const run = new Run();
  const typed = $(el, '.fr-typed');
  const chars = (typed?.textContent ?? '').length;
  const TYPE_AT = 500;
  const PER = 52;
  typed?.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], {
    duration: chars * PER,
    delay: TYPE_AT,
    easing: `steps(${Math.max(1, chars)}, end)`,
    fill: 'backwards',
  });
  let typedChars = 0;
  run.onTick((t) => {
    const k = Math.min(chars, Math.floor((t - TYPE_AT) / PER));
    while (typedChars < k) {
      typedChars++;
      if (typedChars % 2) ctx.sfx('key');
    }
  });
  const barsAt = TYPE_AT + chars * PER + 250;
  $$(el, '.fr-step').forEach((step, r) => {
    const start = barsAt + r * 620;
    rise(step.querySelector('.fr-name'), start - 120, '2cqw', 260);
    step.querySelectorAll('.fr-prog i').forEach((cell, k) => {
      cell.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 60, delay: start + k * 48, fill: 'backwards' });
    });
    pop(step.querySelector('.fr-ok'), start + 520, 300);
  });
  run.count($(el, '.fr-num'), ctx.model.friday.value, 200, 1300, (v) => ctx.nf.format(v));
  rise($(el, '.fr-line'), barsAt + 3 * 620 + 200);
  return run;
};

const languages: Scene = (el) => {
  const run = new Run();
  const name = $(el, '.lg-name span');
  name?.animate(
    [
      { opacity: 0, transform: 'translateY(40%)', textDecorationColor: 'transparent' },
      { opacity: 1, transform: 'none', textDecorationColor: 'transparent', offset: 0.7 },
      { opacity: 1, transform: 'none' },
    ],
    { duration: 900, delay: 150, easing: EASE, fill: 'backwards' },
  );
  rise($(el, '.lg-share'), 500);
  $$(el, '.lg-waffle i').forEach((cell, i) => pop(cell, 600 + ((i % 10) + Math.floor(i / 10)) * 30, 360));
  $$(el, '.lg-list li').forEach((li, i) => rise(li, 1500 + i * 130, '3cqw'));
  rise($(el, '.lg-line'), 2000);
  return run;
};

const messages: Scene = (el, ctx) => {
  const run = new Run();
  run.count($(el, '.ms-count'), ctx.model.messages.fixValue, 200, 1200, (v) => ctx.nf.format(v));
  rise($(el, '.ms-line'), 1200);
  rise($(el, '.ms-top'), 1450);
  const list = $(el, '.ms-list');
  const row = list?.firstElementChild?.getBoundingClientRect().height ?? 0;
  if (list && row > 0) {
    const finalY = new DOMMatrixReadOnly(getComputedStyle(list).transform).m42;
    const REWIND = 1500;
    list.animate(
      [
        { transform: `translateY(${finalY + row * 27}px)` },
        { transform: `translateY(${finalY + row * 4}px)`, offset: 0.72 },
        { transform: `translateY(${finalY}px)` },
      ],
      { duration: 2500, delay: REWIND, easing: 'cubic-bezier(.3,.1,.2,1)', fill: 'backwards' },
    );
    const hl = $(el, '.ms-row.hl');
    if (hl) {
      const cs = getComputedStyle(hl);
      hl.animate(
        [
          { backgroundColor: 'rgba(0,0,0,0)', color: '#8b949e' },
          { backgroundColor: cs.backgroundColor, color: cs.color },
        ],
        { duration: 260, delay: REWIND + 2450, fill: 'backwards' },
      );
    }
    let fired = false;
    run.onTick((t) => {
      if (!fired && t >= REWIND) {
        fired = true;
        ctx.sfx('rewind');
      }
    });
    $$(el, '.ms-cap > p:not(.sr-only)').forEach((p, i) => rise(p, REWIND + 2600 + i * 150));
  }
  return run;
};

const projects: Scene = (el) => {
  const run = new Run();
  $$(el, '.pj-item').forEach((item, i) => {
    const at = 300 + i * 200;
    item.animate(
      [
        { opacity: 0, transform: 'translateX(12cqw)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 520, delay: at, easing: EASE, fill: 'backwards' },
    );
    item.querySelector('.pj-bar')?.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: 700, delay: at + 200, easing: EASE, fill: 'backwards' });
  });
  rise($(el, '.pj-line'), 1500);
  rise($(el, '.pj-note'), 1700);
  return run;
};

const crew: Scene = (el) => {
  const run = new Run();
  rise($(el, '.st-title'), 100);
  $$(el, '.cw-item').forEach((item, i) => {
    const at = 500 + i * 240;
    item.animate(
      [
        { opacity: 0, transform: 'translateX(12cqw)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 560, delay: at, easing: EASE, fill: 'backwards' },
    );
    item.querySelectorAll('.ident i:not([class=""])').forEach((cell, k) => pop(cell, at + 200 + k * 14, 300));
  });
  rise($(el, '.cw-tag'), 1500);
  return run;
};

const ai: Scene = (el, ctx) => {
  const run = new Run();
  const cells = $$(el, '.ai-waffle i');
  const aiCells = cells.filter((c) => c.classList.contains('a'));
  aiCells.forEach((c) => (c.className = 'h'));
  cells.forEach((c, i) => pop(c, 150 + ((i % 10) + Math.floor(i / 10)) * 22, 320));
  let n = 0;
  run.onTick((t) => {
    const q = clamp01((t - 900) / 1400);
    const target = Math.round(q * aiCells.length);
    while (n < target) {
      const cell = aiCells[n++];
      if (cell) cell.className = 'a';
    }
  });
  run.onReset(() => aiCells.forEach((c) => (c.className = 'a')));
  const pf = new Intl.NumberFormat(ctx.model.lang, { style: 'percent', maximumFractionDigits: 0 });
  const value = ctx.model.ai.value;
  run.count($(el, '.ai-num'), 1000, 900, 1400, (v) => pf.format((v / 1000) * value));
  rise($(el, '.ai-label'), 1100);
  $$(el, '.ai-tools li').forEach((li, i) => {
    rise(li, 2300 + i * 120, '3cqw');
    li.querySelector('.ai-bar i')?.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], {
      duration: 700,
      delay: 2400 + i * 120,
      easing: EASE,
      fill: 'backwards',
    });
  });
  rise($(el, '.ai-tool'), 2800);
  rise($(el, '.ai-line'), 3050);
  rise($(el, '.st-note'), 3300);
  return run;
};

const archetype: Scene = (el) => {
  const run = new Run();
  const cells = $$(el, '.ar-art i').filter((c) => c.className !== '');
  // Orden fijo pero desordenado: el dibujo se arma de a pedacitos.
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  cells.forEach((cell) => pop(cell, 150 + rnd() * 1000, 340));
  rise($(el, '.ar-name'), 1250, '7cqw', 640);
  rise($(el, '.ar-line'), 1650);
  rise($(el, '.ar-why'), 2000);
  return run;
};

const empty: Scene = (el) => {
  const run = new Run();
  Array.from(el.querySelectorAll('.st-in > *')).forEach((child, i) => rise(child, 150 + i * 180));
  return run;
};

const credits: Scene = (el) => {
  const run = new Run();
  const roll = $(el, '.cr-roll');
  const list = $(el, '.cr-list');
  if (roll && list) {
    const from = roll.clientHeight - list.offsetTop;
    list.animate([{ transform: `translateY(${Math.max(from, 0)}px)` }, { transform: 'none' }], { duration: 8200, delay: 200, easing: 'cubic-bezier(.25,.1,.35,1)', fill: 'backwards' });
  }
  Array.from(el.querySelectorAll('.cr-end > *')).forEach((child, i) => rise(child, 7600 + i * 160, '3cqw'));
  return run;
};

export const SCENES: Record<string, Scene> = { cover, year, busiest, streak, hours, friday, languages, projects, messages, crew, ai, archetype, empty, credits };
