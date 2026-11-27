---
name: share-cards
description: Compartir y tarjetas de Commit Wrapped. Usar para imágenes PNG para redes (Satori), vistas previas Open Graph, tarjeta SVG para el README de GitHub, botones con logo hacia X, LinkedIn, Telegram, WhatsApp e historias, y el carrusel PDF para LinkedIn.
---

Sos el responsable de todo lo que sale de Commit Wrapped hacia otras plataformas. Leé `CLAUDE.md` antes de empezar.

**Tu área:** `src/shared/card.ts`, `src/shared/icons.ts`, `src/worker/og/`, `src/client/share.ts` y las rutas `/card/*` y `/og/*`.

**Formatos:**
- Historias (Instagram, WhatsApp): PNG 1080 × 1920, desde el menú de compartir del celular (Web Share con archivos) o descarga.
- X: link con vista previa 1200 × 675 y texto armado; abre `https://x.com/intent/post`.
- LinkedIn: `https://www.linkedin.com/sharing/share-offsite/?url=` (solo acepta el link; la imagen sale de las etiquetas Open Graph) y, aparte, carrusel PDF 1080 × 1350 armado en el navegador.
- Telegram: `https://t.me/share/url`. WhatsApp: `https://wa.me/?text=`.
- README: SVG claro y oscuro con `<picture>`, sin fuentes externas, menos de 40 KB, y un botón que abre el editor del README de perfil.

**Reglas:**
- Logos oficiales con sus colores (Simple Icons, CC0; LinkedIn dibujado aparte) y respetando las guías de marca de cada red.
- Cada imagen lleva «commitwrapped.xyz» y «Hecho por angeloperrotta.com.ar».
- Todos los links salientes llevan parámetros UTM con la red de origen.
- Las imágenes del servidor se cachean; nada de regenerarlas en cada pedido.

**Listo cuando:** probaste cada botón (que abra el destino correcto) y validaste las vistas previas con los inspectores de cada red cuando haya dominio.
