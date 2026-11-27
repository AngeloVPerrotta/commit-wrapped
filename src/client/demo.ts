// Teléfono de la landing: tres pantallas de ejemplo que se reproducen solas, con la transición
// de disolución en píxeles teñida con el color del lenguaje principal. Tocar avanza.

const DURATIONS = [6200, 5200, 5400];

const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

export function initDemo(root: HTMLElement, lang: 'es' | 'en'): void {
  const screen = root.querySelector<HTMLButtonElement>('.phone-screen');
  const scenes = Array.from(root.querySelectorAll<HTMLElement>('.scene'));
  const bars = Array.from(root.querySelectorAll<HTMLElement>('.story-progress i'));
  const squares = Array.from(root.querySelectorAll<HTMLElement>('.dissolve i'));
  if (!screen || scenes.length === 0) return;

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fmt = new Intl.NumberFormat(lang);
  let index = 0;
  let elapsed = 0;
  let last = 0;
  let raf = 0;
  let running = false;
  let busy = false;
  let token = 0;

  const setBars = () => {
    bars.forEach((bar, i) => {
      const value = i < index ? 1 : i > index ? 0 : Math.min(1, elapsed / (DURATIONS[index] ?? 5000));
      bar.style.setProperty('--p', String(value));
    });
  };

  const order = squares.map((_, i) => {
    const x = i % 9;
    const y = Math.floor(i / 9);
    return Math.hypot(x, 15 - y) / Math.hypot(8, 15);
  });

  const dissolve = async (swap: () => void) => {
    if (reduce || squares.length === 0) {
      swap();
      return;
    }
    // Los tiempos son fijos (no esperamos a `finished`): si el navegador frena las animaciones
    // en segundo plano, la historia no queda trabada.
    const SPREAD = 360;
    const JITTER = 110;
    const HALF = SPREAD + JITTER + 40;
    const cover = squares.map((sq, i) =>
      sq.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1, delay: (order[i] ?? 0) * SPREAD + Math.random() * JITTER, fill: 'forwards' }),
    );
    await wait(HALF);
    swap();
    const uncover = squares.map((sq, i) =>
      sq.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1, delay: (order[i] ?? 0) * SPREAD + Math.random() * JITTER, fill: 'forwards' }),
    );
    await wait(HALF);
    cover.forEach((a) => a.cancel());
    uncover.forEach((a) => a.cancel());
  };

  const fadeIn = (el: HTMLElement | null, delay = 0) => {
    if (!el) return;
    el.style.transition = 'none';
    el.style.opacity = '0';
    el.style.transform = 'translateY(3cqw)';
    window.setTimeout(() => {
      el.style.transition = 'opacity .5s ease, transform .5s ease';
      el.style.opacity = '1';
      el.style.transform = 'none';
    }, delay);
  };

  const countUp = (el: HTMLElement, target: number, ms: number, tok: number, done?: () => void) => {
    const t0 = performance.now();
    const step = (now: number) => {
      if (tok !== token) return;
      const p = Math.min(1, (now - t0) / ms);
      el.textContent = fmt.format(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) requestAnimationFrame(step);
      else done?.();
    };
    requestAnimationFrame(step);
  };

  const playYear = (scene: HTMLElement, tok: number) => {
    const cells = Array.from(scene.querySelectorAll<HTMLElement>('.yr-strip i:not(.x)'));
    const count = scene.querySelector<HTMLElement>('.yr-count');
    const peak = scene.querySelector<HTMLElement>('.yr-peak');
    const total = Number(count?.dataset.total ?? 0);
    cells.forEach((c) => {
      c.dataset.k ??= c.className;
      c.className = '';
    });
    if (peak) peak.style.opacity = '0';
    const t0 = performance.now();
    let filled = 0;
    const step = (now: number) => {
      if (tok !== token) return;
      const p = Math.min(1, (now - t0) / 3000);
      const target = Math.floor(p * cells.length);
      while (filled < target) {
        const cell = cells[filled];
        if (cell) cell.className = (cell.dataset.k ?? '').replace(' pk', '');
        filled++;
      }
      if (count) count.textContent = fmt.format(Math.round(total * p));
      if (p < 1) {
        requestAnimationFrame(step);
        return;
      }
      cells.forEach((c) => (c.className = c.dataset.k ?? ''));
      if (count) count.textContent = fmt.format(total);
      fadeIn(peak, 80);
    };
    requestAnimationFrame(step);
  };

  const playTokens = (scene: HTMLElement, tok: number) => {
    const zeros = Array.from(scene.querySelectorAll<HTMLElement>('.tk-grid i.z'));
    const num = scene.querySelector<HTMLElement>('.tk-num');
    const joke = scene.querySelector<HTMLElement>('.tk-joke');
    zeros.forEach((z) => z.classList.add('off'));
    if (joke) joke.style.opacity = '0';
    zeros.forEach((z, i) => window.setTimeout(() => tok === token && z.classList.remove('off'), 200 + (i / zeros.length) * 1500));
    if (num) countUp(num, Number(num.dataset.target ?? 0), 1700, tok, () => fadeIn(joke, 250));
  };

  const playHonest = (scene: HTMLElement) => {
    const list = scene.querySelector<HTMLElement>('.gl-list');
    const highlight = scene.querySelector<HTMLElement>('.gl-row.hl');
    const caption = scene.querySelector<HTMLElement>('.gl-cap');
    list?.animate(
      [
        { transform: 'translateY(70cqw)', filter: 'blur(0px)' },
        { filter: 'blur(1.2px)', offset: 0.2 },
        { filter: 'blur(0.4px)', offset: 0.8 },
        { transform: 'translateY(-170cqw)', filter: 'blur(0px)' },
      ],
      { duration: 2300, easing: 'cubic-bezier(.2,.6,.15,1)' },
    );
    highlight?.animate([{ background: 'transparent', color: '#c9d1d9' }, { background: '#e3b341', color: '#14161a' }], {
      duration: 260,
      delay: 2200,
      fill: 'backwards',
    });
    fadeIn(caption, 2400);
  };

  const play = (i: number) => {
    const scene = scenes[i];
    if (!scene || reduce) return;
    const tok = ++token;
    if (i === 0) playYear(scene, tok);
    if (i === 1) playTokens(scene, tok);
    if (i === 2) playHonest(scene);
  };

  const show = (i: number) => {
    scenes.forEach((s, k) => (s.hidden = k !== i));
    index = i;
    elapsed = 0;
    setBars();
    play(i);
  };

  const next = async () => {
    if (busy) return;
    busy = true;
    await dissolve(() => show((index + 1) % scenes.length));
    busy = false;
  };

  const loop = (now: number) => {
    if (!running) return;
    elapsed += Math.min(100, now - last);
    last = now;
    setBars();
    if (!busy && elapsed >= (DURATIONS[index] ?? 5000)) void next();
    raf = requestAnimationFrame(loop);
  };

  const resume = () => {
    if (running || reduce) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(loop);
  };
  const pause = () => {
    running = false;
    cancelAnimationFrame(raf);
  };

  screen.addEventListener('click', () => void next());

  new IntersectionObserver(([entry]) => (entry?.isIntersecting ? resume() : pause()), { threshold: 0.35 }).observe(root);
  document.addEventListener('visibilitychange', () => (document.hidden ? pause() : resume()));

  show(0);
}
