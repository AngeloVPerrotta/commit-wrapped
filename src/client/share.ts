// Fila de compartir del cierre de la historia. Los botones son links que ya funcionan sin JavaScript;
// acá solo mejoramos dos: «Copiar link» copia al portapapeles y «Historias» abre el menú para compartir
// del celular con la imagen vertical (Web Share con archivos). Si no se puede, se descarga la imagen.

const OK_MS = 2400;

/** true en celulares que pueden compartir archivos con el menú nativo. */
function canShareFiles(): boolean {
  try {
    if (typeof navigator.canShare !== 'function' || typeof File !== 'function') return false;
    if (!window.matchMedia('(pointer: coarse)').matches) return false;
    return navigator.canShare({ files: [new File([new Uint8Array(1)], 'cw.png', { type: 'image/png' })] });
  } catch {
    return false;
  }
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Navegadores viejos o sin permiso: el truco del textarea.
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
    document.body.append(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    area.remove();
    return ok;
  }
}

/** Descarga un archivo con un link temporal (cuando el menú para compartir falla). */
function download(href: string, name: string): void {
  const a = document.createElement('a');
  a.href = href;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
}

export function initShare(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('[data-share]').forEach((box) => {
    const status = box.querySelector<HTMLElement>('[data-share-status]');
    const label = box.dataset.label ?? status?.textContent ?? '';
    let timer = 0;
    const say = (text: string, ok = false) => {
      if (!status) return;
      window.clearTimeout(timer);
      status.textContent = text;
      status.classList.toggle('is-ok', ok);
      timer = window.setTimeout(() => {
        status.textContent = label;
        status.classList.remove('is-ok');
      }, OK_MS);
    };

    // ---------- Copiar link ----------
    box.querySelector<HTMLAnchorElement>('[data-share-copy]')?.addEventListener('click', async (e) => {
      e.preventDefault();
      const link = e.currentTarget as HTMLAnchorElement;
      const ok = await copyText(link.href);
      say(ok ? (box.dataset.copied ?? '') : (box.dataset.copyFailed ?? ''), ok);
    });

    // ---------- Historias ----------
    const stories = box.querySelector<HTMLAnchorElement>('[data-share-stories]');
    if (!stories || !canShareFiles()) return; // en computadoras, el link descarga la imagen
    const href = stories.href;
    const name = stories.getAttribute('download') || 'commit-wrapped.png';
    let file: Promise<File | null> | null = null;
    let ready: File | null = null;
    const load = () =>
      (file ??= fetch(href)
        .then((res) => (res.ok ? res.blob() : Promise.reject(new Error(String(res.status)))))
        .then((blob) => (ready = new File([blob], name, { type: 'image/png' })))
        .catch(() => {
          file = null;
          return null;
        }));

    // La imagen se pide antes del toque: Safari solo abre el menú si `share()` llega enseguida después del toque.
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          io.disconnect();
          void load();
        }
      });
      io.observe(box);
    } else void load();

    stories.addEventListener('click', async (e) => {
      e.preventDefault();
      if (stories.getAttribute('aria-busy') === 'true') return;
      if (!ready) {
        stories.setAttribute('aria-busy', 'true');
        say(box.dataset.preparing ?? '');
        await load();
        stories.removeAttribute('aria-busy');
      }
      if (!ready) {
        download(href, name);
        return;
      }
      try {
        await navigator.share({ files: [ready] });
        if (status) status.textContent = label;
      } catch (err) {
        // AbortError = la persona cerró el menú. Cualquier otro error: descargamos la imagen.
        if ((err as DOMException)?.name !== 'AbortError') download(href, name);
      }
    });
  });
}
