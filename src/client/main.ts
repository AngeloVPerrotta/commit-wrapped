import './styles.css';
import { normalizeLogin } from '../shared/login';
import { initDemo } from './demo';
import { initHero } from './hero';
import { initShare } from './share';
import { initStory } from './story';

interface ClientData {
  lang: 'es' | 'en';
  invalid: string;
  copied: string;
}

const data: Partial<ClientData> = (() => {
  try {
    return JSON.parse(document.getElementById('cw-data')?.textContent ?? '{}') as Partial<ClientData>;
  } catch {
    return {};
  }
})();
const lang = data.lang ?? (document.documentElement.lang === 'es' ? 'es' : 'en');

// Si la persona cambia de idioma a mano, lo recordamos por un año.
document.querySelectorAll<HTMLAnchorElement>('[data-set-lang]').forEach((link) => {
  link.addEventListener('click', () => {
    document.cookie = `lang=${link.dataset.setLang}; path=/; max-age=31536000; samesite=lax`;
  });
});

const heroCanvas = document.querySelector<HTMLCanvasElement>('.hero-grid');
if (heroCanvas) initHero(heroCanvas);

const demo = document.querySelector<HTMLElement>('[data-demo]');
if (demo) initDemo(demo, lang);

// Import estático a propósito: `wrangler dev` no sirve chunks nuevos hasta reiniciarse.
if (document.body.dataset.page === 'wrapped') {
  initStory();
  initShare();
}

const form = document.querySelector<HTMLFormElement>('form.start');
const input = form?.querySelector<HTMLInputElement>('input[name="user"]');
const error = form?.querySelector<HTMLElement>('.form-error');
if (form && input && error) {
  const clearError = () => {
    error.hidden = true;
    input.removeAttribute('aria-invalid');
  };
  input.addEventListener('input', clearError);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const login = normalizeLogin(input.value);
    if (!login) {
      error.textContent = data.invalid ?? '';
      error.hidden = false;
      input.setAttribute('aria-invalid', 'true');
      input.focus();
      return;
    }
    clearError();
    window.location.href = `/${lang}/u/${encodeURIComponent(login)}`;
  });
}

document.querySelectorAll<HTMLButtonElement>('[data-copy-target]').forEach((button) => {
  button.addEventListener('click', async () => {
    const target = document.getElementById(button.dataset.copyTarget ?? '');
    if (!target) return;
    const original = button.textContent;
    try {
      await navigator.clipboard.writeText(target.textContent ?? '');
      button.textContent = data.copied ?? original;
      window.setTimeout(() => (button.textContent = original), 1800);
    } catch {
      const range = document.createRange();
      range.selectNodeContents(target);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
  });
});
