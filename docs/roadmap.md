# Roadmap de previa v1

Este plan lleva la base de `docs/architecture.md` hasta la v1 que describe
`vision.md` en "Cómo sé que la app está terminada". Cada entrada `### Pxx` es un
PR y una issue de GitHub. `scripts/roadmap-issues.mjs` crea las issues a partir
de este archivo y se puede volver a ejecutar sin duplicar nada.

Reglas para cada PR:

- Un PR hace un solo cambio y trae sus propias pruebas.
- Un PR está verificado cuando pasan sus pruebas unitarias, su prueba en vivo y
  CI. La prueba en vivo usa la app real a través de la skill de verificación
  del proyecto (P02), con un escenario concreto y un criterio de éxito.
- Los PR que cambian una interacción esperan la revisión del operador antes de
  hacer merge.
- Si un PR necesita cambiar el contrato de `docs/architecture.md`, el mismo PR
  cambia también el documento.

## Orden y dependencias

Cada PR declara sus dependencias en `Depende de`. Un PR sale de `main` cuando
sus dependencias están en `main`. Los que no dependen entre sí avanzan en
paralelo. `node scripts/roadmap-issues.mjs --check` valida que todas las
dependencias existen, que no hay ciclos y que cada PR va después de las suyas,
e imprime el orden por oleadas.

## Fase 1 — Cimientos operativos

### P01 · ci: pipeline de typecheck, pruebas, pgTAP y export de la app
- Depende de: base
- Toca: `.github/workflows/`
- Cambio: un workflow en cada PR que instala con pnpm, ejecuta `pnpm typecheck` y `pnpm test`, arranca Supabase local, ejecuta `supabase db reset` y `supabase test db`, y hace `expo export` para iOS y Android.
- Se ve: el check aparece en verde en un PR de prueba y en rojo si se rompe un test de pgTAP.
- Verificación: abrir un PR con un test roto a propósito y comprobar que CI falla. Después quitarlo.

### P02 · chore(verify): skill de verificación del proyecto para la app móvil
- Depende de: P01
- Toca: `.claude/skills/verify/`, `apps/mobile/e2e/`
- Cambio: crear la skill de verificación del proyecto en `.claude/skills/verify/`. Arranca Supabase local con el seed y la app en el simulador de iOS y en el emulador de Android, y maneja la app con Maestro: tocar, escribir, hacer capturas y leer la pantalla. La cámara se simula con una imagen fija solo en el build de pruebas.
- Se ve: un flujo de Maestro abre la app, inicia sesión con un usuario del seed y hace una captura de cada pestaña.
- Verificación: ejecutar la skill dos veces seguidas desde cero y obtener las mismas capturas.

### P28 · chore(verify): un Supabase local aislado por worktree
- Depende de: P02
- Toca: `.claude/skills/verify/`, `supabase/config.jsonc`
- Cambio: cada worktree arranca su propio stack con un `project_id` y un bloque de puertos derivados de la ruta del worktree. Así varios agentes prueban en paralelo sin resetear la base de datos de otro. Metro usa también un puerto propio. CI no cambia.
- Se ve: dos worktrees ejecutan `verify.sh up` a la vez y cada uno inicia sesión y hace sus capturas.
- Verificación: en vivo, dos `up` y `flow` simultáneos desde dos worktrees, y `down` en uno no para el otro.

### P03 · feat(auth): registro e inicio de sesión de punta a punta
- Depende de: P02
- Toca: `apps/mobile/src/app/sign-in.tsx`, `supabase/migrations/`
- Cambio: OTP por email, creación del perfil (handle único, nombre y ciudad de origen) en el primer acceso y cierre de sesión. El filtro de contenido se aplica al nombre y el error se muestra con el tono de la app.
- Se ve: un usuario nuevo se registra, elige handle y ciudad y llega a la pestaña `noche`.
- Verificación: unit para el parseo del perfil. En vivo, un registro completo con Inbucket local y un handle repetido rechazado.

### P04 · feat(data): capa de datos tipada
- Depende de: P03, P28
- Toca: `apps/mobile/src/data/`, `packages/core/src/`
- Cambio: un patrón único de acceso a datos. Las consultas de Supabase pasan por parsers de zod en la frontera y TanStack Query se encarga de la caché y de reintentar. Los errores de RLS y del filtro se traducen a un tipo de error de dominio. Primer uso: lista de ciudades y perfil propio.
- Se ve: la pestaña `tú` muestra el perfil real.
- Verificación: unit de los parsers con filas válidas e inválidas. En vivo, la pestaña `tú` muestra los datos del seed.

## Fase 2 — Núcleo: check-in, nota y diario

### P05 · feat(venues): elegir o crear el sitio del check-in
- Depende de: P04
- Toca: `apps/mobile/src/app/check-in.tsx` (pasa a carpeta `check-in/`), `apps/mobile/src/data/venues.ts`
- Cambio: el primer paso del check-in muestra los sitios de la ciudad por cercanía y permite buscarlos por nombre. Si el sitio no existe se crea, como público o secreto (`followers` o `chosen`), y el filtro se aplica al nombre.
- Se ve: un usuario elige un sitio del seed o crea uno secreto con candado.
- Verificación: unit de la ordenación por cercanía. En vivo, crear un sitio secreto y comprobar que un segundo usuario que no sigue al creador no lo ve.

### P06 · feat(checkin): foto doble, subida y entrada en la noche
- Depende de: P05
- Toca: `apps/mobile/src/app/check-in.tsx`, `apps/mobile/src/data/checkins.ts`, `supabase/migrations/`
- Cambio: después de la captura, las dos fotos se suben a `checkin-photos` y se inserta el check-in. Si no hay una noche abierta para esa fecha, se crea. `position` es la siguiente posición de la ruta. Una noche va de las 18:00 a las 08:00 en la zona horaria de la ciudad. La subida se reintenta sin duplicar el check-in.
- Se ve: dos check-ins en la misma noche forman una ruta de dos paradas.
- Verificación: unit de la fecha de noche a partir de la hora local (por ejemplo, 03:00 cuenta como la noche anterior). En vivo, dos check-ins seguidos y un reintento tras cortar la red, sin duplicados.

### P07 · feat(rating): nota y ficha de vibe después del check-in
- Depende de: P06
- Toca: `apps/mobile/src/app/check-in/rate.tsx`, `apps/mobile/src/data/ratings.ts`
- Cambio: un formulario rápido con nota de 1 a 10, música (hasta 3 géneros), edad, precios, puerta, hora buena, ambiente y reseña corta. Usa `Rating` de core como esquema. No se puede guardar incompleto, y el error del filtro aparece en la reseña.
- Se ve: la nota queda guardada en el check-in y el sitio la refleja.
- Verificación: unit del mapeo entre el formulario y `Rating`. En vivo, puntuar en menos de 30 segundos y comprobar que una reseña con una etiqueta bloqueada se rechaza con el mensaje de la app.

### P08 · feat(diary): diario de noches
- Depende de: P07
- Toca: `apps/mobile/src/app/(tabs)/tu.tsx`, `apps/mobile/src/app/night/[id].tsx`
- Cambio: cada noche se ve como una entrada con fecha, la ruta en orden con las fotos tipo carrete, con quién fuiste (`night_companions`) y una reseña corta de la noche. El diario es una lista cronológica en el perfil.
- Se ve: el usuario abre su noche y ve la ruta A → B con hora en cada foto.
- Verificación: en vivo, crear una noche de dos paradas, añadir un acompañante y una reseña, y verla en el diario.

### P09 · feat(venue): ficha del sitio
- Depende de: P06
- Toca: `apps/mobile/src/app/venue/[id].tsx`, `apps/mobile/src/data/venues.ts`
- Cambio: la ficha muestra la nota media, el resumen de vibe de `venue_vibe`, las fotos de los check-ins visibles y las reseñas. Un sitio secreto lleva candado.
- Se ve: la ficha de un sitio del seed con su vibe y sus fotos.
- Verificación: en vivo, la ficha de un sitio secreto no se abre para un usuario sin acceso y sí para un seguidor.

## Fase 3 — Social

### P10 · feat(social): seguir y perfiles de otros
- Depende de: P04
- Toca: `apps/mobile/src/app/u/[handle].tsx`, `apps/mobile/src/data/follows.ts`
- Cambio: seguir y dejar de seguir. El perfil de otro usuario muestra sus sitios, sus listas visibles y sus números básicos. Los enlaces `previa://u/<handle>` y su versión universal abren ese perfil.
- Se ve: el usuario A sigue a B desde un enlace.
- Verificación: en vivo, abrir un deep link, seguir y ver cómo aparecen los sitios `followers` de B.

### P11 · feat(feed): feed de amigos en `noche`
- Depende de: P06, P10
- Toca: `apps/mobile/src/app/(tabs)/index.tsx`, `supabase/migrations/`
- Cambio: el feed muestra los check-ins y las noches de la gente que sigues, de más reciente a más antiguo, con las fotos a pantalla completa y paginación por cursor. Sin contadores de likes.
- Se ve: el check-in de B aparece en el feed de A segundos después.
- Verificación: en vivo con dos usuarios. Se mide el tiempo hasta que aparece y no debe superar los 5 s tras refrescar.

### P12 · feat(lists): listas de sitios
- Depende de: P05
- Toca: `apps/mobile/src/app/(tabs)/listas.tsx`, `apps/mobile/src/data/lists.ts`
- Cambio: crear, editar y ordenar listas, añadir sitios con una nota y elegir la visibilidad. El filtro se aplica al título, la descripción y las notas.
- Se ve: el usuario crea "sitios sin reguetón" con tres sitios.
- Verificación: en vivo, crear la lista, reordenarla y verla desde otro usuario según su visibilidad.

### P13 · feat(secret): lo secreto como gancho
- Depende de: P10, P12
- Toca: `apps/mobile/src/app/u/`, `apps/mobile/src/app/settings/audience.tsx`
- Cambio: los sitios y listas que no puedes ver aparecen en el perfil como candados ("3 sitios secretos, síguele para verlos"). Al seguir se desbloquean con una animación corta. El dueño gestiona su lista `chosen` desde ajustes.
- Se ve: el flujo "sigue a X y mira su lista secreta" de principio a fin.
- Verificación: en vivo, un usuario nuevo abre el enlace de X, ve los candados, sigue a X y ve la lista. Es el criterio de v1 "encontrar un sitio secreto".

## Fase 4 — Descubrimiento

### P14 · feat(search): búsqueda por vibe
- Depende de: P07
- Toca: `apps/mobile/src/app/(tabs)/buscar.tsx`, `apps/mobile/src/data/search.ts`, `supabase/migrations/`
- Cambio: filtros rápidos (música, ambiente, entrada gratis, precio de copa, edad) que construyen un `VibeQuery` contra `venue_vibe` en la ciudad actual. Solo devuelve sitios visibles.
- Se ve: "bailar indie sin pagar entrada" devuelve los sitios del seed que cumplen.
- Verificación: unit del paso de `VibeQuery` a la consulta. Una prueba pgTAP de que la búsqueda no devuelve sitios secretos ajenos. En vivo, la búsqueda de ejemplo.

### P15 · feat(routes): copiar rutas de la noche
- Depende de: P08, P10
- Toca: `apps/mobile/src/app/night/[id].tsx`, `apps/mobile/src/data/routes.ts`
- Cambio: en una noche ajena visible, "guardar ruta" crea un `route_saves`. Las rutas guardadas aparecen en `listas`. Solo se copian las paradas que el usuario puede ver.
- Se ve: A guarda la ruta de B y la abre desde sus listas.
- Verificación: en vivo, con una parada secreta en la ruta de B, A no la ve en la copia.

### P16 · feat(locals): locales con insignia
- Depende de: P14
- Toca: `supabase/migrations/`, `apps/mobile/src/ui/`
- Cambio: `local_badges` pasa a contar todas las noches del usuario con una función `security definer` que solo devuelve el número, no las filas. Así la insignia no depende de quién mira. `local_badges` marca a los locales con una insignia en el perfil y en las reseñas. Su opinión pesa más: `venue_vibe` pondera la nota media con un peso para locales que se fija en la migración. La sugerencia de "locales a seguir" se muestra a quien está fuera de su ciudad de origen.
- Se ve: la insignia de local junto a su reseña.
- Verificación: pgTAP de la ponderación con datos conocidos. En vivo, ver la insignia de un usuario del seed con 20 noches.

### P17 · feat(heat): termómetro en directo
- Depende de: P06, P09
- Toca: `apps/mobile/src/ui/Heat.tsx`, `apps/mobile/src/app/venue/[id].tsx`, `apps/mobile/src/app/(tabs)/buscar.tsx`
- Cambio: `venue_heat` pasa a contar todos los check-ins con una función `security definer` que solo devuelve el número por sitio visible. Así los check-ins privados también suman y no se revela quién está. Un indicador de lleno a partir de `venue_heat`, en la ficha y en los resultados, que se actualiza con Supabase Realtime o refrescando cada minuto.
- Se ve: el termómetro sube cuando entran check-ins.
- Verificación: en vivo, tres check-ins de usuarios del seed suben el nivel en menos de 60 s.

## Fase 5 — En directo

### P18 · feat(push): notificaciones push
- Depende de: P03, P28
- Toca: `apps/mobile/src/push.ts`, `supabase/functions/push/`, `supabase/migrations/`
- Cambio: registrar el token de Expo en `push_tokens` y una Edge Function que envía a una lista de usuarios. Los tokens inválidos se borran cuando Expo devuelve error.
- Se ve: una notificación de prueba llega al dispositivo.
- Verificación: unit del manejo de respuestas de Expo. En vivo, en un dispositivo o simulador compatible. Si no se puede, el PR lo dice.

### P19 · feat(prompt): "¿dónde estás?" aleatorio el finde
- Depende de: P18
- Toca: `supabase/functions/night-prompt/`, `supabase/migrations/`
- Cambio: pg_cron programa una vez por semana, para cada ciudad, una hora aleatoria entre las 23:00 y las 02:00 del viernes o del sábado, en su zona horaria. A esa hora se envía la notificación a los usuarios de la ciudad. Volver a ejecutar el job no programa ni envía dos veces.
- Se ve: la notificación llega con un texto seco y al tocarla se abre el check-in.
- Verificación: unit de la elección de hora con semilla fija. pgTAP de que el job es idempotente. En vivo, forzar el envío en local.

### P20 · feat(presence): dónde está tu gente
- Depende de: P19, P10
- Toca: `apps/mobile/src/app/(tabs)/index.tsx`, `apps/mobile/src/app/settings/`, `apps/mobile/src/data/presence.ts`
- Cambio: al responder al prompt o al hacer check-in se publica una celda aproximada en `presence`. Los amigos ven a su gente por zona, nunca un punto exacto. El modo fantasma se activa con un toque y la presencia caduca a las 6 h.
- Se ve: A ve que B anda "por Malasaña", y con el modo fantasma de B no ve nada.
- Verificación: pgTAP de que un no amigo y el modo fantasma no ven la presencia. En vivo con dos usuarios.

## Fase 6 — Insignias y estadísticas

### P21 · feat(badges): insignias con humor
- Depende de: P08
- Toca: `packages/core/src/badges.ts`, `apps/mobile/src/app/(tabs)/tu.tsx`
- Cambio: un registro de reglas puras en core sobre las estadísticas de noches ("cerraste 10 discotecas", "nunca antes de la 1"…). Cada regla tiene un id, un texto y un predicado. El perfil muestra las ganadas y las bloqueadas.
- Se ve: un usuario del seed con 10 cierres tiene la insignia.
- Verificación: unit de cada regla con historiales construidos a mano.

### P22 · feat(stats): estadísticas del perfil
- Depende de: P21
- Toca: `packages/core/src/stats.ts`, `apps/mobile/src/app/(tabs)/tu.tsx`
- Cambio: noches, sitios distintos, sitio más repetido, género más escuchado y hora media de llegada, calculados en core a partir de los check-ins.
- Se ve: el perfil muestra los números del usuario.
- Verificación: unit con historiales fijos. En vivo con un usuario del seed.

### P23 · feat(year): "tu año de noche"
- Depende de: P22
- Toca: `apps/mobile/src/app/year/[year].tsx`, `packages/core/src/stats.ts`
- Cambio: un resumen anual en pantallas cortas con salidas, sitio más repetido, género y ruta más larga. Se puede compartir como imagen con el estilo de carrete.
- Se ve: el resumen de un usuario del seed con un año completo.
- Verificación: unit del cálculo anual en el cambio de año (la noche del 31 al 1 cuenta en el año anterior). En vivo, recorrer el resumen y exportar la imagen.

## Fase 7 — Arranque y lanzamiento

### P24 · feat(content): herramienta de carga de contenido de arranque
- Depende de: P05
- Toca: `scripts/import-content/`, `content/`
- Cambio: un formato de archivo por ciudad (sitios, listas y rutas de cuentas del equipo) y un script idempotente que lo carga en un proyecto de Supabase. Así las ciudades de arranque no están vacías el primer día.
- Se ve: cargar `content/madrid.yaml` dos veces deja el mismo estado.
- Verificación: ejecutarlo dos veces contra local y comparar los conteos de filas.

### P25 · chore(filter): endurecer el filtro de contenido
- Depende de: P07
- Toca: `supabase/migrations/`, `supabase/tests/`
- Cambio: ampliar la lista de términos bloqueados con variantes y añadir pruebas de falsos positivos con textos de sitios y reseñas reales que deben pasar.
- Se ve: no bloquea reseñas legítimas y sí las variantes de etiquetas.
- Verificación: pgTAP con un corpus de textos permitidos y bloqueados.

### P26 · test(e2e): flujos de un usuario nuevo
- Depende de: todas las anteriores
- Toca: `apps/mobile/e2e/`
- Cambio: flujos de Maestro para el criterio de v1: registrarse, hacer check-in, puntuar, crear una lista, seguir a alguien y encontrar un sitio secreto, en iOS y Android, ejecutados en CI.
- Se ve: los seis flujos en verde en las dos plataformas.
- Verificación: CI en verde y vídeo de cada flujo adjunto al PR.

### P27 · chore(release): builds de iOS y Android
- Depende de: P26
- Toca: `apps/mobile/eas.json`, `apps/mobile/app.json`, `apps/mobile/assets/`
- Cambio: configuración de EAS Build y Submit, icono, splash, permisos de cámara, notificaciones y ubicación con textos en el tono de la app, y metadatos de tienda.
- Se ve: un build interno instalable en iOS (TestFlight) y Android (pista interna).
- Verificación: instalar los dos builds y pasar los flujos de P26 a mano. Publicar en las tiendas espera la aprobación del operador.
