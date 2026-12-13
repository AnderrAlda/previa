# Social

Under every night (`night/<id>`), after `reseña`: `reacciones` and `comentarios`. Rows live in `night_reactions` (one per person per night, enum `reaction`: `fuego` 🔥, `brindis` 🥂, `bailazo` 🪩, `envidia` 👀) and `night_comments` (1-280 chars, content filter, never edited). RLS mirrors the night: whoever can see it reads, reacts and comments; nobody else sees any of it, and narrowing the night hides them too. The owner of the night may delete any comment on it; a commenter, their own.

## Sub-features

- A viewer gets four radio chips (`tu reacción`); tapping the chosen one takes it back. The owner gets no chips.
- Who reacted: one link row per person, `@user reaccionó <label>`, newest first. Never a number. Empty: `nadie ha reaccionado todavía` (owner) / `nadie más ha reaccionado` (viewer).
- Comments oldest first with `@author`; `borrar` (label `borrar comentario de @x`) for the owner of the night and the author. A filtered comment reads `el comentario no pasa el filtro. sin etiquetas ni insultos.`

## Driving it

- **On web.** `v1.sh social` (also in CI): prueba opens rumbera's seeded public night `c0000000-0000-0000-0000-0000000000a1` (no photos, so no stops), reacts 🔥, has `choni` refused, comments; rumbera sees `@prueba reaccionó fuego` and the comment, and deletes it. Shots `1-reacciona-y-comenta`, `2-la-autora-lo-ve`, `3-la-autora-lo-borra`.
- **Database.** `supabase/tests/night_social.test.sql`.

## Gotchas

- react-native-web drops `accessibilityState.checked`; `Chip` sets `aria-checked` so `getByRole('radio', { checked: true })` works.
