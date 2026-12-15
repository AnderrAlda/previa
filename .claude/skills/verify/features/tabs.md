# Tabs

A signed-in user moves between four tabs in a custom bottom bar: `noche`, `buscar`, `listas` and `tú`, with the check-in button in the middle. Each tab shows a title and an empty-state line until its feature lands.

## Sub-features

- `tab-noche` shows `noche` and, with an empty feed, only the feed's `aún no hay noches` (the presence strip stays silent, #104)
- `tab-buscar` shows `buscar` and the vibe filters and `elige algo y te decimos dónde.` (see [Search](./search.md))
- `tab-listas` shows `listas` and `las listas de la gente que sabe. la tuya aún está vacía.`
- `tab-tu` shows the signed-in profile (`Prueba`, `@prueba`, `madrid` for the seed user), `tus noches, tus sitios y tus listas. todavía no has salido.`, and `cerrar sesión`. If the profile fails to load it shows `no hemos podido traer tu perfil.` and `reintentar`.

## How to get to it (user POV)

- After sign-in the app opens on `noche`.
- Tap a tab in the bottom bar.

## Driving it with Maestro

Preconditions:

- Signed in through `- runFlow: sign-in.yaml`.

- **All four.** Run `verify.sh flow` (it runs `apps/mobile/e2e/tabs.yaml`). It asserts each tab's empty-state line and writes `1-noche.png`, `2-buscar.png`, `3-listas.png` and `4-tu.png` to the run folder.
- **One tab.** `- tapOn: { id: tab-listas }`, then `- assertVisible: ".*la tuya aún está vacía.*"`.
- **On web.** After `up web`, `verify.sh flow` runs `apps/mobile/e2e/web/tabs.mjs`, which writes the same four PNGs.

## Gotchas

- Each tab's title matches its label, so `tapOn: "buscar"` can hit the title. Use `id: tab-<route>`.
- The route for `noche` is `index` (`id: tab-index`), and the route for `tú` is `tu`.
- Expo Go draws a floating gear button at the top right of every screen. It shows in screenshots and can cover a tap target there.
- Screenshots from two cold runs are byte-identical, because `up` pins the status bar. When a tab starts to show live data or relative times, expect diffs.
