# Secret

A profile shows what the viewer cannot see yet as padlocks with a count, never a name: `1 sitio secreto. síguele para verlo.` for `followers` rows, and `… que solo enseña a su gente.` for `chosen` rows, which following does not open. Following unlocks the `followers` rows with a short fade-in. The owner picks their chosen audience in `ajustes` → `tu gente`. The counts come from the rpc `locked_counts(p_owner)`, the only way past RLS, and it returns counts only.

## Sub-features

- `locked-venues` and `locked-lists` rows under `sitios` and `listas`; they disappear when nothing is locked.
- After `seguir`, the unlocked rows fade in (skipped with reduce motion) and the padlock keeps only the `chosen` count.
- `ajustes` has `audience-link` (`tu gente`). The screen lists your followers plus anyone already chosen, chosen first, each with a switch `audience-<username>`.

## How to get to it (user POV)

- Open `/u/noctambula` signed in as someone who does not follow her.
- `tú` → ajustes → `tu gente`, as the owner.

## Driving it with Maestro

- **On web.** Run `verify.sh flow apps/mobile/e2e/web/secret.mjs`. A brand-new user signs up, opens `/u/noctambula`, sees both padlocks (`1-candados`), follows and sees `Rincón del Murciélago` and `Después de las tres` unlock (`2-desbloqueado`, `3-lista-secreta`). In a second context `noche@previa.test` adds them in `tu gente` (`4-tu-gente`), and after a relaunch `Trastero Sin Nombre` shows and the padlock is gone (`5-elegida`).
- **Read the row back.** `docker exec supabase_db_<project> psql -U postgres -c 'select * from public.audience_members'`.

## Gotchas

- The flow leaves `noctambula` with one follower, so run `follow.mjs` before it or on a fresh stack.
- Queries never go stale on their own (`staleTime: Infinity`): someone added to an audience sees the chosen rows on the next launch, not on the open profile.
