# Arquitectura de previa

Este documento es el contrato de la base. Las funcionalidades de `vision.md` se
construyen encima sin cambiar estas decisiones. Si una funcionalidad necesita
otra forma, cambia primero este documento.

## Stack

| Pieza | Elección | Por qué |
|---|---|---|
| App | Expo (React Native) + expo-router, TypeScript estricto | Un solo código para iOS y Android. `expo-camera` permite la foto doble en el momento sin abrir la galería. |
| Backend | Supabase (Postgres, Auth, Storage, Edge Functions) | La privacidad de lo secreto es una regla sobre filas. Con RLS, Postgres la aplica a cualquier cliente. |
| Dominio | `packages/core` (zod) | Enums, IDs con marca y la ficha de vibe. Lo usan la app y las pruebas. |

## Estructura

```
apps/mobile/          app Expo
packages/core/        dominio compartido: enums, ids, ficha de vibe
supabase/migrations/  esquema, RLS, filtro, vistas
supabase/tests/       pgTAP: RLS y filtro
supabase/seed.sql     ciudades de arranque y sitios de ejemplo
content/              contenido de arranque por ciudad (YAML y fotos)
scripts/import-content/  carga idempotente de content/ en Supabase
```

## Modelo de datos

Cada regla de `vision.md` está en el esquema y no en condicionales de la app.

| Regla de la visión | Dónde vive |
|---|---|
| Solo puntúas si has estado | `ratings` tiene como clave `checkin_id`. Una nota sin check-in no se puede guardar. |
| Ficha de vibe completa | Todas las columnas de `ratings` son `not null` y `music` tiene al menos un género. |
| Foto doble sin galería | `checkins.photo_front` y `photo_back` son `not null`. La app solo hace fotos con la cámara. |
| Ruta de la noche | `checkins(night_id, position)` es único. La ruta es la lista de check-ins de una noche ordenada por `position`. |
| Visibilidad de las noches | `nights.visibility` (por defecto `public`). Un check-in hereda la visibilidad de su noche y la de su sitio, y sus fotos se leen con esa misma regla. |
| Sitios y listas secretos | Columna `visibility` (`public`, `followers`, `chosen`) y la función `can_see(owner, visibility)`, que usan todas las políticas RLS. `chosen` significa que el viewer está en `audience_members` del dueño. |
| Ubicación solo para amigos, aproximada y con modo fantasma | `presence` guarda una celda de ~1 km (`geohash6`), la ciudad y el barrio más cercano de `zones`, nunca coordenadas. La escribe solo un trigger al hacer check-in en un sitio con coordenadas (responder al prompt abre el check-in). Solo la leen los amigos (seguimiento mutuo), nadie la lee pasadas 6 horas (la política `presence_read`), y activar `profiles.ghost_mode` la borra y deja de publicarla. |
| Termómetro en directo | Función `security definer` `venue_heat(venue_ids)`: cuenta las personas distintas con check-in en las últimas 3 horas (también las de noches privadas; `created_at` futuro no cuenta) en los sitios que quien mira puede ver, y solo devuelve el número por sitio (≤100 ids). La app pregunta cada 30 s: Realtime respeta RLS y no avisaría de los check-ins privados. Niveles en `core/heat.ts`. |
| Locales con insignia | Función `security definer` `local_badges(user_ids)`: cuenta todas las noches con check-in por usuario y ciudad (umbral 20, sea quien sea quien mira) y solo devuelve quién es local de dónde; `is_local` pondera ×2 su nota en `venue_vibe`. |
| Filtro de contenido | Tabla `blocked_terms` y un trigger `before insert or update` en cada columna de texto libre. Normaliza tildes, mayúsculas y leetspeak, junta letras sueltas (`p i j o`) y acepta letras repetidas (`kaaani`, sin que `bollera` case con `bolera`). `allowed_phrases` quita antes frases hechas que hablan del sitio (`de puta madre`). La lista evita palabras que suelen describir el sitio (`chulito`, `pringada`, `se ha retrasado`). Corpus en `supabase/tests/content_filter_corpus.test.sql`. Postgres es la única frontera, así que el filtro no se puede saltar desde ningún cliente. |
| Búsqueda por vibe | Vista `venue_vibe` (moda y medias de las fichas) filtrada con `VibeQuery` de core. |
| Notificación aleatoria el finde | `night_prompts` guarda una fila por ciudad y semana con su hora (`night_prompt_fires_at`, de 23:00 a 02:00 del viernes o el sábado en `cities.time_zone`). pg_cron llama cada 5 minutos a la Edge Function `night-prompt`, que reclama las filas vencidas con `claim_night_prompts` y envía por `push`. La clave primaria y `sent_at` hacen que no se programe ni se envíe dos veces. Una fila con más de 30 minutos de retraso no se envía. |
| Actividad y avisos | Tabla `activity` (solo la lee su destinatario) escrita por triggers `security definer` en `follows`, `night_reactions`, `night_comments`, `route_saves` y `checkins` (insignia de local, una vez); deshacer borra la fila. `read_activity(ids)` marca leído lo que la pantalla enseñó. La app sondea los no leídos cada 10 s. Un trigger envía por pg_net a la función `push` lo importante (no las reacciones) si `push_settings.activity` no está apagado, como mucho uno por remitente y tipo cada 10 min (`activity_pushes`); usa los mismos secretos de Vault que el aviso del finde. |

En producción, el job `night-prompt` necesita dos secretos en Vault:
`project_url` y `service_role_key`. Sin ellos no hace nada.

El filtro lanza `SQLSTATE PV001` con el mensaje `content_blocked`. El detalle es
JSON `{column, term}` y la pista es una frase en español para la app.
`find_blocked_term(text)` se puede llamar por RPC para revisar un borrador.

Tablas: `cities`, `profiles`, `follows`, `audience_members`, `venues`, `nights`,
`night_companions`, `checkins`, `ratings`, `lists`, `list_items`, `route_saves`,
`presence`, `zones`, `push_tokens`, `night_prompts`, `blocked_terms`, `allowed_phrases`.

Las funcionalidades que se calculan a partir de los datos (insignias con humor,
resumen anual) se escriben como funciones puras sobre estas tablas cuando se
construyan. No necesitan tablas propias.

## Herramientas

El binario `supabase` del sistema está roto en esta máquina. Usa
`pnpm dlx supabase@3.5.0`. Para arrancar en local:
`supabase start -x studio,edge-runtime,logflare,vector,imgproxy,mailpit,realtime`.

## Fuente única de verdad

- Los enums se declaran en `packages/core/src/enums.ts`. La migración usa las
  mismas etiquetas. `supabase gen types` genera
  `packages/core/src/database.types.ts`, y `enums.parity.ts` rompe el typecheck
  si los dos no coinciden.
- Los datos externos (filas, respuestas de Supabase) se parsean con zod en la
  frontera. Dentro de la app se confía en los tipos.

## Estilo

Los tokens están en `apps/mobile/src/theme.ts`: fondo `#000`, texto `#FFF`,
gris `#8A8A8A` y un único acento `#FF4D2E` (el punto rojo de "grabando"), que
se usa poco. Una sola familia tipográfica (Space Grotesk), en minúsculas, sin
sombras, gradientes ni brillos.
