# Share

`compartir` opens a sheet (`src/share/ShareButton.tsx`): a 9:16 card (`testID share-card`, `src/share/cards.tsx`), the deep link as text, `compartir imagen` (PNG: share sheet on the phone, download on the web) and `compartir enlace` (system sheet on the phone; Web Share API or clipboard on the web, then `enlace copiado.`). The words and paths come from `@previa/core` `listShare` / `nightShare` / `profileShare`.

## Sub-features

- Night (`night/<id>`): only the author gets the button. Card = first photo + film stamp of its first stop, `previa` top left. Link `/night/<id>`.
- List (`lists/<id>`): anyone who sees it. Public → title + up to 5 places + `y N más`, link `/lists/<id>`. Followers/chosen → padlock (`candado`), `lista secreta de @x`, `sigue a @x para verla.` / `solo la enseña a su gente.`; never title or places; link to `/u/<owner>` (where you follow).
- Profile: `compartir tu perfil` in `tú`, `compartir perfil` on `u/<handle>`; avatar + `@handle`, link `/u/<handle>`.

## Driving it

- **On web.** `v1.sh share` (also in CI): noctambula shares `Después de las tres` (followers) → checks card text, PNG, clipboard text and link path; a new user opens the link → noctambula's profile with `1 lista secreta. síguele para verla.`; public list link opens the list. With `DEMO=1` after `verify.sh demo`, the demo user shares a night with a photo. Shots `1-lista-secreta-hoja`, `1b-lista-secreta-imagen`, `2-enlace-abre-perfil`, `3-lista-publica-hoja`, `4-enlace-abre-lista`, `5-noche-hoja`, `5b-noche-imagen`.

## Gotchas

- Links are `Linking.createURL(path)`: `previa://…` on the phone, the page origin on the web. Local `expo serve` has no SPA fallback, so the test opens links by pushState, not cold.
- The sheet is titled `para tus historias`. The image button waits for the night photo to load (`ready`). Under Expo Go links are `exp://…`; `previa://` only in a build.
- The sheet backdrop (`cerrar`) is under the sheet in the middle: tap it near the top.
