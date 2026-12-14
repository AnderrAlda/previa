# Search

`buscar` finds venues by vibe in the user's home city: quick filter chips (música, ambiente, precio, edad) build a `VibeQuery`, and the `search_venues` rpc returns the rated venues whose aggregated vibe matches, only those the viewer can see, best score first. Each hit shows kind, top genres, entry and drink price and the average score, and opens the venue page.

## Sub-features

- Empty query: no request, `elige algo y te decimos dónde.`
- Música and edad are multi-select (a venue matches any of them); ambiente and copa are single-select, tapping the chosen one clears it; `entrada gratis` is a toggle.
- Hits: `N sitios`, rows `<name>` + `<kind> · <genres> · entrada gratis|entrada X € · copa X €`, score on the right, padlock for a secret venue the viewer can see.
- No hit: `nada encaja. quita algún filtro.`
- `lista` / `mapa` (tabs under the subtitle). The map (`venue-map`) is a schematic of the city, no tiles: zones as names, every venue the viewer can see as a dot `pin-<venue id>` (label `<name>, <thermometer>`; hotter = bigger, orange, with a halo, drawn on top). With filters only the hits are on it. Tapping a dot shows a card (`abrir <name>`) under the map that opens the venue. Secrets follow venues RLS: `Rincón del Murciélago` appears for `prueba` only after following `noctambula`. Web flow: `map.mjs`.

## How to get to it (user POV)

Tab `buscar`. Seed: user `rumbera` (nobody follows her) rated Vermut y Vinilo (indie, para hablar, gratis), Sala Quinqué (indie + en directo, para bailar, gratis, copa 7 €), Sótano Nueve (indie, para bailar, entrada 12 €), Nave Lumbre (techno) and, in Barcelona, Fàbrica de Fum. So for `prueba` in Madrid, indie + para bailar + entrada gratis returns only Sala Quinqué.

## Driving it with Maestro

No Maestro flow yet. On web: `verify.sh flow apps/mobile/e2e/web/search.mjs` (indie → para bailar → entrada gratis → `1 sitio` Sala Quinqué → 36 o más → `nada encaja` → open the hit).

## Gotchas

- Each filter group is a horizontal scroll row; chips past the edge need a scroll (Playwright scrolls on click).
- Chips do not expose `aria-checked` on web: wait for the `/rpc/search_venues` response, not the chip state. Going back to a query already asked is served from cache (no request).
- Pins can overlap in a dense city (demo data): click the hottest or use the card; zone names are clamped inside the map.
- `goBack()` after a URL pushed by hand remounts the tabs: buscar comes back on `lista`.
- Check-ins created by flows in the same stack add ratings and can change the hits (rate.mjs rates La Polilla Insomne).
