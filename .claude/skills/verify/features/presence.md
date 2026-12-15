# Presence

The `noche` tab lists friends who are out, by neighbourhood and never by point: `Noctámbula anda por Malasaña`. A check-in at a venue with coordinates publishes the venue's geohash cell, city and nearest zone. Friends (mutual follow) read it for 6 hours. Ghost mode, a switch in `ajustes`, deletes your presence and stops publishing it.

## Sub-features

- Each friend shows as `<display name> anda por <zone>`, or `por <city>` when the zone is null. Tapping the line opens their profile.
- With nobody out, `noche` says `ahora mismo nadie comparte por dónde anda.` above a feed with notes, and nothing above an empty feed (#104; `demo.mjs` shot `1c`).
- In ghost mode, `noche` also shows `vas en modo fantasma. nadie sabe por dónde andas.`.
- `ajustes` (from `tú`) has one switch, `ghost-switch`, labelled `modo fantasma`.
- A one-way follower, a stranger, a ghost and a presence older than 6 hours never show. Postgres decides all four through RLS on `presence`.

## How to get to it (user POV)

- Open the app on `noche`. Your friends must have checked in at a located venue in the last 6 hours.
- `tú` → `ajustes` → `modo fantasma`.

## Driving it with Maestro

Preconditions:

- Signed in as `prueba`.
- `prueba` and `noctambula` follow each other, and `noctambula` checked in at `Rincón del Murciélago` (seeded in Malasaña). The web flow sets this up through SQL. The web build has one session, so the second user acts in Postgres.

- **On web.** Run `verify.sh flow apps/mobile/e2e/web/presence.mjs`. It writes `1-noctambula-por-malasana`, `2-noctambula-fantasma` (after `noctambula` goes ghost), `3-ajustes-fantasma` (the switch on, `prueba.ghost_mode` read back as `t`) and `4-noche-en-fantasma`. It resets the follows, nights, presence and ghost flags before and after, so it can run twice.
- **Read the row back.** `docker exec supabase_db_<project> psql -U postgres -c 'select p.cell, z.name from public.presence p left join public.zones z on z.id = p.zone_id'`.
- **On a device.** No Maestro flow yet. Drive it by hand with the same SQL setup.

## Gotchas

- Presence comes from a check-in trigger, not from the client. Inserting a `checkins` row as `postgres` fires it too, which is how the web flow publishes for `noctambula`.
- `noche` does not refetch on its own after another user changes. The web flow reloads the page after it makes `noctambula` a ghost.
- The 6-hour expiry lives only in the `presence_read` policy. To test it, backdate `updated_at` with the `presence_touch` trigger disabled; see `supabase/tests/presence.test.sql`.
