// Controlador de la historia: navegación tipo historias, barras de progreso, pausa, música y transiciones.
// Tocar a la derecha avanza, a la izquierda retrocede, mantener apretado pausa. Flechas, espacio y M en teclado.
import { STRINGS, type Lang } from '../../shared/i18n';
import { buildStory, pick, type StoryModel } from '../../shared/story';
import type { WrappedStats } from '../../shared/wrapped';
import { initBackdrop } from './backdrop';
import { createDissolve } from './dissolve';
import { Lofi } from './music';
import { SCENES, type SceneRun } from './scenes';

const MUTE_KEY = 'cw-muted';
const HOLD_MS = 220;

const readMuted = (): boolean => {
  try {
    return window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
};
const saveMuted = (muted: boolean): void => {
  try {
    window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    /* sin almacenamiento: no pasa nada */
  }
};

/** Corrige los textos que dependen de la zona horaria (el servidor los armó en UTC). */
function patch(root: HTMLElement, model: StoryModel): void {
  root.querySelectorAll<HTMLElement>('[data-bind]').forEach((el) => {
    const value = pick(model, el.dataset.bind ?? '');
    if (typeof value === 'string' && el.textContent !== value) el.textContent = value;
  });
  root.querySelectorAll<HTMLElement>('[data-hours] .hr-col').forEach((col, h) => {
    col.classList.toggle('pk', h === model.hours.peakHour);
    const lit = model.hours.blocks[h] ?? 0;
    col.querySelectorAll('i').forEach((cell, k) => (cell.className = 7 - k < lit ? 'on' : ''));
  });
  root.querySelector('[data-friday]')?.classList.toggle('is-held', model.friday.held);
  const art = model.archetype.art.join('');
  root.querySelectorAll('[data-art] i').forEach((cell, i) => {
    const ch = art[i] ?? '.';
    cell.className = ch === '.' ? '' : `a${ch}`;
  });
}

export function initStory(): void {
  const root = document.querySelector<HTMLElement>('[data-story]');
  let data: { lang?: string; stats?: WrappedStats } = {};
  try {
    data = JSON.parse(document.getElementById('cw-data')?.textContent ?? '{}') as typeof data;
  } catch {
    /* sin datos: la página ya se lee completa sin JS */
  }
  const frame = root?.querySelector<HTMLElement>('.st-frame');
  if (!root || !frame || !data.stats) return;
  const stats = data.stats;
  const lang: Lang = data.lang === 'es' ? 'es' : 'en';
  const ui = STRINGS[lang].story.ui;

  document.documentElement.classList.add('cw-js');
  (window as Window & { __cwStory?: boolean }).__cwStory = true;

  const model = buildStory(stats, lang, { offsetMinutes: new Date().getTimezoneOffset(), offsetAt: (d) => d.getTimezoneOffset() });
  patch(root, model);

  const screens = Array.from(root.querySelectorAll<HTMLElement>('.st-screen'));
  const bars = Array.from(root.querySelectorAll<HTMLElement>('.st-progress i'));
  const live = root.querySelector<HTMLElement>('[data-live]');
  const pauseBtn = root.querySelector<HTMLButtonElement>('[data-pause]');
  const muteBtn = root.querySelector<HTMLButtonElement>('[data-mute]');
  const canvas = root.querySelector<HTMLCanvasElement>('.st-dissolve');
  const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduce = reduceQuery.matches;
  const dissolve = canvas ? createDissolve(canvas, frame) : null;
  const music = new Lofi();
  const nf = new Intl.NumberFormat(lang);

  const backdrop = root.querySelector<HTMLCanvasElement>('.st-backdrop');
  if (backdrop) initBackdrop(backdrop, stats.days ?? [], reduce);

  // Avatares que no cargan: queda el identicon de cuadraditos que está debajo.
  root.querySelectorAll('img').forEach((img) => {
    const drop = () => img.remove();
    if (img.complete && img.naturalWidth === 0) drop();
    else img.addEventListener('error', drop, { once: true });
  });

  let index = 0;
  let started = false;
  let userPaused = false;
  let holding = false;
  let hidden = document.hidden;
  let muted = readMuted();
  let elapsed = 0;
  let last = 0;
  let raf = 0;
  let busy = false;
  let queued: number | null = null;
  let run: SceneRun | null = null;
  let pausedAnims: Animation[] = [];

  const keyOf = (i: number) => screens[i]?.dataset.screen ?? '';
  const durOf = (i: number) => Number(screens[i]?.dataset.ms ?? 0);
  const isLast = (i: number) => i === screens.length - 1;
  const frozen = () => userPaused || holding || hidden;
  const animsOf = (i: number): Animation[] => screens[i]?.getAnimations?.({ subtree: true }) ?? [];

  const sfx = (kind: Parameters<Lofi['sfx']>[0]) => music.sfx(kind);

  const pauseAnims = () => {
    for (const a of animsOf(index)) {
      if (a.playState === 'running') {
        a.pause();
        pausedAnims.push(a);
      }
    }
  };
  const resumeAnims = () => {
    if (frozen()) return;
    for (const a of pausedAnims) if (a.playState === 'paused') a.play();
    pausedAnims = [];
  };

  const setBars = () => {
    bars.forEach((bar, k) => {
      const i = k + 1;
      const value = i < index ? 1 : i > index ? 0 : reduce ? 1 : Math.min(1, elapsed / (durOf(i) || 1));
      bar.style.setProperty('--p', value.toFixed(4));
    });
  };

  const syncPlaying = () => root.classList.toggle('is-playing', music.audible);

  const updateMute = () => {
    if (!muteBtn) return;
    // Botón de alternar: la etiqueta queda fija («Silenciar la música») y aria-pressed dice si está silenciada.
    muteBtn.setAttribute('aria-pressed', String(muted));
    syncPlaying();
  };

  const updatePause = () => {
    root.classList.toggle('is-paused', userPaused);
    pauseBtn?.setAttribute('aria-label', (userPaused ? pauseBtn.dataset.labelResume : pauseBtn.dataset.labelPause) ?? '');
  };

  const announce = () => {
    const heading = screens[index]?.querySelector('[id^="h-"]')?.textContent?.trim() ?? '';
    if (live) live.textContent = `${ui.position(index + 1, screens.length)}: ${heading}`;
  };

  const needsLoop = () => {
    if (hidden || frozen() || reduce) return false;
    if (!started || index === 0) return Boolean(run?.tick);
    if (isLast(index)) return elapsed < durOf(index) + 400;
    return true;
  };

  const loop = (now: number) => {
    raf = 0;
    const dt = Math.min(64, now - last);
    last = now;
    if (!frozen()) elapsed += dt;
    run?.tick?.(elapsed);
    const d = durOf(index);
    const bar = bars[index - 1];
    if (bar && d) bar.style.setProperty('--p', Math.min(1, elapsed / d).toFixed(4));
    if (started && d && elapsed >= d && !busy && !isLast(index)) {
      next(true);
      return;
    }
    if (needsLoop()) raf = requestAnimationFrame(loop);
  };

  const startLoop = () => {
    if (raf || !needsLoop()) return;
    last = performance.now();
    raf = requestAnimationFrame(loop);
  };

  const stopScene = () => {
    for (const a of animsOf(index)) a.cancel();
    pausedAnims = [];
    run?.reset?.();
    run = null;
  };

  const show = (i: number, first = false) => {
    stopScene();
    screens.forEach((s, k) => {
      const on = k === i;
      s.classList.toggle('is-current', on);
      s.toggleAttribute('inert', !on);
      if (on) s.removeAttribute('aria-hidden');
      else s.setAttribute('aria-hidden', 'true');
    });
    index = i;
    elapsed = 0;
    root.dataset.at = keyOf(i);
    frame.dataset.tone = screens[i]?.dataset.tone ?? 'paper';
    setBars();
    announce();
    const scene = SCENES[keyOf(i)];
    const el = screens[i];
    if (!reduce && scene && el) run = scene(el, { model, stats, nf, sfx, first });
    if (frozen()) pauseAnims();
    startLoop();
  };

  const ensureMusic = () => {
    if (started && !muted && !music.started && music.start()) syncPlaying();
  };

  const greens = (): string[] => {
    const style = getComputedStyle(frame);
    return ['--c1', '--c2', '--c3', '--c4', '--c2', '--c3'].map((v) => style.getPropertyValue(v).trim() || '#40c463');
  };

  const go = (i: number, dir: 1 | -1) => {
    if (i < 0 || i >= screens.length || i === index) return;
    if (busy) {
      queued = i;
      return;
    }
    sfx(dir > 0 ? 'enter' : 'back');
    if (reduce || dir < 0 || !dissolve) {
      show(i);
      if (!reduce && dir < 0) screens[i]?.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
      return;
    }
    busy = true;
    const toLang = keyOf(i) === 'languages';
    dissolve.run(
      toLang ? [model.langColor] : greens(),
      toLang ? 'center' : 'corner',
      () => show(i),
      () => {
        busy = false;
        if (queued !== null) {
          const q = queued;
          queued = null;
          if (q !== index) show(q);
        }
      },
    );
  };

  const begin = () => {
    if (!started) {
      started = true;
      root.querySelector<HTMLElement>('[data-replay]')?.removeAttribute('hidden');
    }
    ensureMusic();
    go(1, 1);
  };

  /** Termina de golpe las animaciones de la pantalla actual (tocar en los créditos). */
  const finishScene = () => {
    for (const a of animsOf(index)) {
      try {
        a.finish();
      } catch {
        /* animación sin fin: no hay */
      }
    }
    run?.tick?.(1e9);
    elapsed = Math.max(elapsed, durOf(index));
    setBars();
  };

  function next(auto = false): void {
    if (index === 0) {
      begin();
      return;
    }
    if (!auto) ensureMusic();
    if (isLast(index)) {
      if (!auto) finishScene();
      return;
    }
    go(index + 1, 1);
  }

  const prev = () => {
    ensureMusic();
    if (index > 0) go(index - 1, -1);
  };

  const setPaused = (paused: boolean) => {
    userPaused = paused;
    updatePause();
    if (paused) pauseAnims();
    else {
      resumeAnims();
      startLoop();
    }
  };

  const toggleMute = () => {
    muted = !muted;
    saveMuted(muted);
    if (muted) music.setMuted(true);
    else if (music.started) music.setMuted(false);
    else if (started) music.start();
    updateMute();
  };

  // ---------- toques ----------
  const interactive = (target: EventTarget | null) =>
    target instanceof Element && target.closest('a, button, input, textarea, select, label, [data-share], .st-top') !== null;

  let pointer = -1;
  let downX = 0;
  let downY = 0;
  let moved = false;
  let holdTimer = 0;

  frame.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || interactive(e.target)) return;
    pointer = e.pointerId;
    downX = e.clientX;
    downY = e.clientY;
    moved = false;
    window.clearTimeout(holdTimer);
    holdTimer = window.setTimeout(() => {
      if (index === 0) return;
      holding = true;
      root.classList.add('is-holding');
      pauseAnims();
    }, HOLD_MS);
  });
  frame.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pointer || moved) return;
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 12) {
      moved = true;
      window.clearTimeout(holdTimer);
    }
  });
  const release = (e: PointerEvent, cancelled: boolean) => {
    if (e.pointerId !== pointer) return;
    pointer = -1;
    window.clearTimeout(holdTimer);
    if (holding) {
      holding = false;
      root.classList.remove('is-holding');
      resumeAnims();
      startLoop();
      return;
    }
    if (cancelled || moved) return;
    const box = frame.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width;
    if (index === 0 || x >= 0.3) next();
    else prev();
  };
  frame.addEventListener('pointerup', (e) => release(e, false));
  frame.addEventListener('pointercancel', (e) => release(e, true));
  frame.addEventListener('contextmenu', (e) => {
    if (!interactive(e.target)) e.preventDefault();
  });

  // ---------- botones ----------
  root.querySelector('[data-start]')?.addEventListener('click', (e) => {
    e.preventDefault();
    begin();
  });
  root.querySelector('[data-next]')?.addEventListener('click', () => next());
  root.querySelector('[data-prev]')?.addEventListener('click', () => prev());
  root.querySelector('[data-replay]')?.addEventListener('click', () => go(1, 1));
  pauseBtn?.addEventListener('click', () => setPaused(!userPaused));
  muteBtn?.addEventListener('click', toggleMute);

  // ---------- teclado ----------
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    const target = e.target instanceof Element ? e.target : null;
    if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
    const onControl = Boolean(target?.closest('a, button'));
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      next();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      prev();
    } else if (e.key === ' ' || e.key === 'Spacebar') {
      if (onControl) return;
      e.preventDefault();
      if (index === 0) begin();
      else setPaused(!userPaused);
    } else if (e.key === 'Enter' && !onControl && index === 0) {
      e.preventDefault();
      begin();
    } else if (e.key === 'm' || e.key === 'M') {
      toggleMute();
    }
  });

  // ---------- segundo plano y preferencias ----------
  document.addEventListener('visibilitychange', () => {
    hidden = document.hidden;
    music.setHidden(hidden);
    if (hidden) pauseAnims();
    else {
      resumeAnims();
      startLoop();
    }
    syncPlaying();
  });
  reduceQuery.addEventListener('change', () => {
    reduce = reduceQuery.matches;
    show(index);
  });

  updateMute();
  updatePause();

  // Link directo a una pantalla (#s-crew): sirve para probar y para compartir una pantalla puntual.
  const fromHash = screens.findIndex((s) => `#${s.id}` === window.location.hash);
  root.classList.add('st-ready');
  if (fromHash > 0) {
    started = true;
    root.querySelector<HTMLElement>('[data-replay]')?.removeAttribute('hidden');
    show(fromHash);
  } else show(0, true);
}
