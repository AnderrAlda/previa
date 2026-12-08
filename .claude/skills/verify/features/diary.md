# Diary

The `tú` tab lists the user's nights, newest first, under `tus noches`. Each entry shows the date (`martes 8 de diciembre`), the route `A → B`, `con @friend` when someone is named, and the night's review. Tapping an entry opens `night/<id>`: the date, the route, a horizontal reel with each stop's photos (front big, back inset) stamped with the local hour in the city's time zone and captioned `1 · venue`, then `con quién` and `reseña`. The owner toggles friends (mutual follows) as company and writes a review of up to 500 characters; anyone else who may see the night reads them. RLS decides who sees and who writes; only a mutual friend can be named.

## Sub-features

- Empty diary: `todavía no has salido. tu primer check-in abre tu primera noche.`. A failed load shows `reintentar`.
- `con quién` (owner): one chip per friend, `@username`, checkbox role. No friends: `cuando os sigáis mutuamente podrás apuntar con quién saliste.`.
- `reseña` (owner): field `night-review`, button `guardar reseña` (disabled while unchanged), `reseña guardada` after saving, `la reseña no pasa el filtro. sin etiquetas ni insultos.` for a filtered review.
- Viewer who is not the owner: companions as text or `sin acompañantes apuntados`; review or `sin reseña`.
- Tapping a stop caption opens `venue/<id>`.

## How to get to it (user POV)

- Check in somewhere (the night is created by the first check-in), then open `tú` and tap the night.

## Driving it with Maestro

Preconditions: a fresh seed (other flows' check-ins add stops to the same night).

- **On web.** Run `verify.sh flow apps/mobile/e2e/web/diary.mjs`. It signs in noctambula in a second context to follow prueba, follows back as prueba, checks in at La Polilla Insomne and Sótano Nueve, and shoots `1-diario`, `2-noche` (reel with hours), `3-filtro`, `4-noche-completa` and `5-diario-completo` (`con @noctambula` and the review). Read the night back with `select review from nights`.
- **Maestro.** No yaml twin yet.

## Gotchas

- RN web does not render `aria-checked` on the chips; wait for the `night_companions` response instead of the chip state.
- The night date is the server's `night_of`: a check-in before 08:00 belongs to the previous date.
