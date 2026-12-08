# Locals

Someone with 20 or more nights out (nights with at least one check-in) in a city is a local of that city. The `local_badges(user_ids)` rpc is security definer: it counts every night, whoever looks, and returns only `(user_id, city_id, city_name)` for the cities where each user is a local. A local's score counts twice in `venue_vibe.avg_score`.

## Sub-features

- Venue page, `reseñas`: a `local` badge (testID `local-badge`) next to `N/10 · @user` when the reviewer is a local of the venue's city.
- Profiles (`tú` and `u/<handle>`): `local de madrid` (or `local de madrid y bilbao`) under the city; nothing for someone local nowhere.

## How to get to it (user POV)

Seed: `vecina@previa.test` (profile `vecina`, Madrid, followed by nobody) has exactly 20 past Madrid nights with an unrated check-in at Vermut y Vinilo (no photos in storage, so they do not show on venue pages). Sign in as her, check in and review anywhere in Madrid, then open that venue's page. `u/vecina` shows the badge to anyone.

## Driving it with Maestro

No Maestro flow yet. On web: `verify.sh flow apps/mobile/e2e/web/locals.mjs` (vecina checks in and reviews Terraza Luciérnaga with a 10 → badge on her review and `local de madrid` in `tú`; then prueba sees the badge on the venue page and on `u/vecina`, and none in his own `tú`).

## Gotchas

- vecina's live 10 weighs double in Terraza Luciérnaga's average: flows that assert its score (venue.mjs) need a fresh stack.
- The badge loads after the venue page (second request): wait for `local-badge`, not just for the review text.
