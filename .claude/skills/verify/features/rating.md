# Rating

After a check-in, `puntuar` on the `parada N de la noche` screen opens one scrolling form: score 1 to 10, up to three music genres, crowd age, prices in euros (`copa`, `caña`, `entrada`), dress code, door, the hours it fills and empties, ambience and a short review. `guardar` saves it on the check-in, and the venue's `venue_vibe` row reflects it. `luego` skips it.

## Sub-features

- `rating-open`: `puntuar` on the stop screen replaces it with the form (`¿qué tal estuvo?`, with the venue name above). `luego` goes back to the tabs.
- `rating-missing`: `guardar` with gaps writes nothing and shows `falta: nota, música, ...` in form order. A fully empty form lists all eleven required fields. The review is optional.
- `rating-genres`: the `música` heading shows `n/3`. A fourth genre does nothing, and tapping a chosen one removes it.
- `rating-filter`: a review with a blocked term (for example `kani`) is refused by the database and shows `la reseña no pasa el filtro. sin etiquetas ni insultos.` under the field. Nothing is saved.
- `rating-save`: the form turns into `nota guardada` with `listo`. Saving again replaces the row (one rating per check-in).

## How to get to it (user POV)

- Check in, press `vale`, then tap `puntuar`.

## Driving it with Maestro

No Maestro flow yet. The web twin is below.

## Driving it on the web

`verify.sh flow apps/mobile/e2e/web/rate.mjs` (after `up web`) checks in at La Polilla Insomne, opens the form, presses `guardar` empty, fills every field, trips the filter with `un kani en la puerta`, fixes the review and saves. It writes `1-parada.png` to `6-guardada.png` and logs the ms from the open form to `nota guardada`. That number includes the script's own typing and the filter round trip, so it is an upper bound for a fast user, not a measure of one. Check the rows after:

```sql
select r.score, r.music, r.review, v.name from ratings r join checkins c on c.id = r.checkin_id join venues v on v.id = c.venue_id;
select venue_id, ratings_count, avg_score, top_genre from venue_vibe;
```

Chips are `radio` (single choice) or `checkbox` (genres) roles; prices are `price-copa`, `price-caña`, `price-entrada` and the review is `review` (test ids). The two hour rows share labels, so the flow picks them by position.

## Gotchas

- The form needs a check-in id, so it only opens from the stop screen. Opening `/check-in/rate` without one shows `sin parada`.
- The first genre tap on a full row is silent by design. Read the counter, not an error.
- A row in `venue_vibe` appears only once a venue has a rating, so the seed alone leaves the view empty.
