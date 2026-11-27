# Commit Wrapped

Tu año en GitHub contado como una historia para compartir. Edición 2026, en español e inglés.
Lanzamiento público: **jueves 3 de diciembre de 2026** (respaldo: miércoles 9). Dominio: commitwrapped.xyz.
Objetivo del proyecto: marca personal de Angelo Perrotta (angeloperrotta.com.ar), viralidad y estrellas en el repo. No es un producto pago.

## Stack

- Cloudflare Workers + Hono, con HTML renderizado en el servidor (`hono/jsx`). Sin framework de frontend.
- Código del navegador en TypeScript sin framework, compilado por Vite a `public/assets/` (no se versiona).
- Cloudflare D1 como caché (`migrations/`). Archivos estáticos con Workers Static Assets (`public/`).
- Tipos: `tsconfig.json` (Worker + shared) y `tsconfig.client.json` (navegador + shared).

## Comandos

En la PowerShell de esta máquina los `.ps1` están bloqueados: usar `npm.cmd` en la terminal interactiva.

- `npm.cmd run dev`: Vite en modo watch + `wrangler dev` en http://127.0.0.1:8787
- `npm.cmd run typecheck`: revisa los dos tsconfig
- `npm.cmd test`: Vitest
- `npm.cmd run db:migrate:local`: crea las tablas de D1 en local

## Estructura

- `src/worker/`: rutas (`index.tsx`) y páginas (`pages/`)
- `src/client/`: código del navegador (`main.ts` es la única entrada; `styles.css`)
- `src/shared/`: lo que usan los dos lados (textos, estadísticas, tarjeta SVG, íconos, datos de ejemplo)

## Reglas del producto

- **Idiomas:** todo texto visible existe en `es` y `en` dentro de `src/shared/i18n.ts`. Cada idioma se escribe por separado, nunca traducido palabra por palabra.
- **Tono en español:** neutro para Latinoamérica y España. Tuteo («conecta», «comparte»), nunca voseo. Sin modismos regionales (nada de «laburo», «mate», «guay», «chido», «parcero»). Humor dev global: vibe coding, «en mi máquina funciona», deploy en viernes, «fix» repetido, «días sin tokens».
- **Humor:** nos reímos de los hábitos, nunca de la persona. Nada explícito, nada de humor negro. Los chistes salen de un banco escrito a mano; la IA no inventa chistes.
- **Privacidad:** con login, de lo privado solo mostramos cantidades. Nunca nombres de repos privados ni código. Nunca guardar ni registrar tokens.
- **Estrellas:** se pide la estrella al repo, pero nunca como requisito para ver o compartir un Wrapped.
- **Marca:** «Commit Wrapped» es el nombre. «GitHub Wrapped 2026» solo como descripción. «No afiliado a GitHub, Inc.» visible en el pie de cada página, en la portada y en el cierre de la historia, y en cada imagen compartida.
- **Privacidad (detalle):** el Wrapped calculado con login se ve en el link público, así que de lo privado solo entran cantidades totales: ni nombres de repos, ni mensajes, ni lenguajes, ni colaboradores.
- **Firma:** «Hecho por angeloperrotta.com.ar» en el cierre de la historia y en cada imagen compartida, con parámetros UTM.

## Diseño

Elecciones del catálogo: estilo de bloques de contribución (V3), tu año en 3 segundos (M3), disolución en píxeles con el color del lenguaje (T1), rebobinado de git log (T3), música lo-fi con teclado mecánico (A3), créditos de película al cierre (F1).

- Colores: la escala del gráfico de GitHub (`--c0` a `--c4`) sobre papel blanco; tema oscuro automático con la escala oscura.
- Tipografías: Bricolage Grotesque (títulos), Geist (texto), Geist Mono (código), Silkscreen (etiquetas pixeladas).
- Tiene que verse espectacular y andar fluido en celulares de gama media. Respetar `prefers-reduced-motion`.
- Nada de look genérico de IA: sin degradés violeta, sin vidrio esmerilado, sin emojis como íconos.

## Equipo de agentes

Los agentes del proyecto están en `.claude/agents/`. Cada uno es dueño de un área y no toca archivos de otra sin coordinar.
