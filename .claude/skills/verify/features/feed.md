# Feed

The `noche` tab shows, under where your friends are, the check-ins of the people you follow, newest first: the author, the double photo edge to edge with the time and stop number, and the venue. The photo opens the night; the name opens the profile; the venue opens its page. It loads the next page at the end of the list and refreshes on pull. Nights and venues the viewer may not see never show.

## Sub-features

- Empty feed: `cuando la gente que sigues haga check-in, lo verás aquí.`
- Error: `no hemos podido cargar lo que ha hecho tu gente.` with `reintentar`.
- Card: author name (link to `u/<handle>`), photo labelled `foto de <Name> en <Venue>` inside the link `ver la noche de <Name>`, venue name (link to `venue/<id>`).

## How to get to it (user POV)

Sign in, stay on `noche`. Follow someone who checks in, then refresh.

## Driving it with Maestro

No Maestro flow yet. On web: `verify.sh flow apps/mobile/e2e/web/feed.mjs`. It signs in `prueba` and `noctambula` in two browser contexts, makes `prueba` follow `noctambula` through SQL, has `noctambula` check in at `La Polilla Insomne` through the app, reloads `prueba`'s feed and fails if the card takes more than 5 s. It cleans up the follow and `noctambula`'s nights.

## Gotchas

- `nights → profiles` is ambiguous for PostgREST (also via `night_companions`): embed with `profiles!nights_user_id_fkey`, or the call answers 300.
- Check-ins whose photos are not in storage are dropped from the page, so SQL-inserted check-ins never show; check in through the app.
