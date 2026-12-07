# Lists

A signed-in user makes lists of venues in `listas`, adds venues with a note, reorders them with up and down buttons, and picks who sees the list. Anyone else opens it from the owner's profile (`u/<handle>`) and reads it, in the order the owner set, only if the database lets them.

## Sub-features

- `listas` shows your lists with the title, `N sitios` and, for non-public ones, a muted `solo seguidores` or `secreto`. With none it keeps `las listas de la gente que sabe. la tuya aún está vacía.`. `nueva lista` opens the form.
- The form (`lists/new`, and `lists/<id>/edit` for the same form filled in) has `list-title`, `list-description` and three radios, `público`, `seguidores`, `elegidos`. The edit form adds `borrar lista`, then `sí, borrar` or `mejor no`.
- `lists/<id>` shows title, description, `de @<username>`, the items in order with their notes. The owner also gets `añadir sitio`, `editar`, and per item the buttons `subir <name>` and `bajar <name>` (disabled at the ends), `quitar`, and the note, which opens an editor with `guardar nota`.
- `lists/<id>/add` searches the venues of your city (`venue-search`), then a picked venue asks for an optional note (`item-note`) and `añadir`. A venue already in the list shows `ese sitio ya está en la lista.`.
- A reorder is one upsert of `(list_id, venue_id, position)`, applied to the screen at once and rolled back if it fails.
- A list the viewer cannot see shows `esta lista no existe o no la puedes ver.`. A blocked title, description or note shows `no pasa el filtro`.

## How to get to it (user POV)

- Tab `listas`, then `nueva lista` or a list row.
- Another user's profile, `listas` section, tap a row. On web that is `/u/<handle>` and then the row.

## Driving it with Maestro

Preconditions:

- Signed in through `- runFlow: sign-in.yaml`. `prueba` has no lists and `noctambula` does not follow `prueba`.

- **On web.** Run `verify.sh flow apps/mobile/e2e/web/lists.mjs`. As `prueba` it creates `sitios sin reguetón` (público) with La Polilla Insomne, Vermut y Vinilo and Sótano Nueve and a note each, moves Sótano Nueve up, and asserts the order. As `noctambula` it opens `/u/prueba`, opens the list and asserts the new order with no edit buttons. As `prueba` it switches the list to `seguidores`, and as `noctambula` the row is gone and `/lists/<id>` says it does not exist. It ends by deleting the list. Screenshots `1-sin-listas` to `10-borrada`.
- **Read the rows back.** `docker exec supabase_db_<project> psql -U postgres -c 'select l.title, i.position, i.note from lists l join list_items i on i.list_id = l.id order by 1, 2'`. Run it before the flow's last step, or comment out the delete.
- There is no Maestro twin yet.

## Gotchas

- The flow signs out and in four times (`tu`, `cerrar sesión`, then `signIn` with the other email). Each sign-in reads the newest mail for that address from mailpit.
- Screens below the open one stay in the web DOM, hidden. `getByText` matches them too, so the flow filters every lookup with `{ visible: true }`.
- `expo serve` answers only `/`, so the flow reaches `/u/prueba`, `/lists/<id>` and `/tu` by `history.pushState` plus a `popstate` event, like `follow.mjs`. A signed-in `/tu` first gets back to the tab bar, which the `lists` stack hides.
- The move buttons are icons. Find them by label (`subir <name>`), and read disabled state from `aria-disabled`.
- The flow deletes its list at the end so `tabs.mjs` still finds the empty `listas` copy. If it fails halfway, `prueba` keeps a list; reset with `down` and `up`.
