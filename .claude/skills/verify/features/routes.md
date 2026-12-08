# Routes

On someone else's night that the viewer may see (`night/<id>`), a `guardar ruta` button saves the route into `route_saves`; once saved it reads `ruta guardada en tus listas` and the button becomes `quitar de tus rutas`. The `listas` tab shows `rutas guardadas` under the lists: one row per saved night with its stops `A → B` and `@owner · date`, which opens the night. A saved route points at the night, not a copy: RLS drops the stops at venues the saver cannot see (in `listas` and on the night, numbered without gaps) and the whole row when the night goes out of sight.

## Sub-features

- No saves: `guarda la ruta de una noche ajena y la tendrás aquí.`. A failed load shows `reintentar`.
- The owner of the night never sees `guardar ruta`, nor who saved it.
- A saved night whose visible stops are all hidden reads `sin paradas a la vista`.

## How to get to it (user POV)

- Open someone's night from the feed (`ver la noche de …`) and tap `guardar ruta`; then open `listas`.

## Driving it with Maestro

- **On web.** Run `verify.sh flow apps/mobile/e2e/web/routes.mjs`. noctambula checks in at La Polilla Insomne, her chosen-only Trastero Sin Nombre and Sótano Nueve, and gets no `guardar ruta` on her own night; prueba opens the night (`2 · Sótano Nueve`, no gap), saves it, finds it in `listas`, opens it back and forgets it. Shots `1-noche-de-noctambula-entera` to `6-ruta-quitada`; it reads `route_saves` back by SQL and fails if `Trastero Sin Nombre` shows anywhere for prueba.
- **Maestro.** No yaml twin yet.

## Gotchas

- The flow deletes noctambula's nights before and after; it shares the day's night with other check-in flows, so run it on a fresh stack.
