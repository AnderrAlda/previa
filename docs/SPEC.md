# Spec de previa — v1

Índice y resumen de la especificación. **No sustituye a nada**: cada apartado
enlaza al documento que manda. Si este resumen y un documento enlazado no
coinciden, manda el documento enlazado y hay que corregir este.

| Documento | Qué decide |
|---|---|
| [`vision.md`](../vision.md) | Para quién, qué es, estilo, normas de contenido y cuándo está terminada la v1. |
| [`docs/architecture.md`](architecture.md) | El contrato técnico: stack, estructura, modelo de datos y dónde vive cada regla. |
| [`docs/roadmap.md`](roadmap.md) | Los PR (`Pxx`) que llevan la base a la v1, con dependencias, "Se ve" y verificación. |
| [`apps/mobile/AGENTS.md`](../apps/mobile/AGENTS.md) | Cómo trabajar en la app Expo (leer la doc de la versión instalada). |
| [`.claude/skills/verify/`](../.claude/skills/verify/SKILL.md) | Cómo se prueba la app en vivo (simulador o web con Playwright). |
| [`content/README.md`](../content/README.md) | Formato del contenido de arranque por ciudad. |

## Objetivo

El diario social de la noche: apuntas dónde sales, puntúas cada sitio por su
vibe y descubres sitios por gente real, no por un recomendador. Para gente joven
de capitales, locales y viajeros, de rollo "alternativo pijo".
Detalle: [vision.md · Para quién, Qué es](../vision.md).

## Funcionalidades de la v1 y dónde están

Lista de [vision.md · Cómo sé que la app está terminada](../vision.md), con el
PR del roadmap que la construye y su issue. Estado a 2026-12-08.

| Funcionalidad | Roadmap | Issue | Estado |
|---|---|---|---|
| Registro e inicio de sesión | P03 | #3 | hecha |
| Check-in con foto doble | P05, P06 | #5, #6 | hecha |
| Nota general y ficha de vibe | P07 | #7 | hecha |
| Ficha del sitio | P09 | #9 | hecha |
| Diario de noches | P08 | #8 | hecha |
| Seguir y perfiles | P10 | #10 | hecha |
| Feed de amigos | P11 | #11 | hecha |
| Listas | P12 | #12 | hecha |
| Sitios secretos | P13 | #13 | hecha |
| Búsqueda por vibe | P14 | #14 | hecha |
| Rutas de la noche | P15 | #15 | hecha |
| Locales con insignia | P16 | #16 | hecha |
| Termómetro en directo | P17 | #17 | hecha |
| Notificaciones push | P18 | #18 | hecha |
| Notificación aleatoria el finde | P19 | #19 | hecha |
| Dónde está tu gente (presencia) | P20 | #20 | hecha |
| Insignias con humor | P21 | #21 | hecha |
| Estadísticas del perfil | P22 | #22 | hecha |
| Resumen anual | P23 | #23 | hecha |
| Contenido de arranque | P24 | #24 | hecha (herramienta; falta contenido suficiente) |
| Filtro de contenido | base, P25 | #25 | hecha |
| Flujos de un usuario nuevo (e2e) | P26 | #26 | hecha (web; nativo en #61) |
| Builds de iOS y Android | P27 | #27 | config hecha ([release.md](release.md)); builds del operador |

El orden lo da `node scripts/roadmap-issues.mjs --check` (por oleadas).

## Stack y estructura

Expo (React Native) + expo-router en TypeScript estricto, Supabase (Postgres
con RLS, Auth, Storage, Edge Functions, pg_cron) y `packages/core` con zod.
Estructura de carpetas: [architecture.md · Estructura](architecture.md#estructura).

## Comandos

```bash
pnpm install --frozen-lockfile
pnpm typecheck          # tsc en todos los paquetes (incluye la paridad de enums)
pnpm test               # vitest en packages/core y scripts/import-content
npx expo export --platform ios --platform android --platform web   # en apps/mobile
pnpm dlx supabase@3.5.0 start -x studio,edge-runtime,logflare,vector,imgproxy,mailpit,realtime
pnpm dlx supabase@3.5.0 test db                                    # pgTAP en supabase/tests
pnpm content:load       # carga idempotente de content/
.claude/skills/verify/scripts/verify.sh up web && … flow && … down  # prueba en vivo
```

La CI ([`.github/workflows/ci.yml`](../.github/workflows/ci.yml)) ejecuta
typecheck, tests, el export de la app, pgTAP y comprueba que
`database.types.ts` coincide con el esquema.

## Reglas que viven en el esquema

Cada regla de la visión (solo puntúas si has estado, ficha completa, foto sin
galería, secretos, presencia aproximada y solo para amigos, filtro de contenido)
está en Postgres, no en la app. Tabla completa:
[architecture.md · Modelo de datos](architecture.md#modelo-de-datos).

## Estilo

Fondo negro, blanco, gris y un único acento `#FF4D2E`; Space Grotesk en
minúsculas; sin sombras ni gradientes; tono seco y cercano.
[vision.md · Estilo y vibra](../vision.md) y
[architecture.md · Estilo](architecture.md#estilo).

## Pruebas

- Dominio y scripts: vitest (`packages/core`, `scripts/import-content`).
- RLS, filtro, presencia, prompt: pgTAP en `supabase/tests/`.
- App: prueba en vivo con la skill `verify` (Maestro en simulador o Playwright
  sobre el export web) y captura del "Se ve" de cada issue.

## Límites

- **Siempre**: un PR, un cambio, con sus pruebas; si cambia el contrato, el
  mismo PR cambia `architecture.md`; enums declarados en `packages/core` y
  regenerar `database.types.ts`; datos externos parseados con zod.
- **Preguntar antes** (issue con `necesita-operador`): credenciales, cuentas de
  terceros, dominios, pagos, decisiones de producto ambiguas.
- **Nunca**: claves, `.env` reales ni `service_role` en el repo (es público);
  reglas de privacidad en la app en vez de en RLS; etiquetas sobre tipos de
  gente.

## Fuera de la v1

Según [vision.md · Arranque](../vision.md): anuncios, locales que pagan y
cualquier recomendador con IA.

## Huecos y contradicciones

1. **Revisión del operador antes del merge.** [roadmap.md](roadmap.md) dice que
   los PR que cambian una interacción esperan la revisión del operador; el
   flujo actual de la fábrica hace merge en cuanto pasa la CI y el operador
   revisa después en su iPhone. Falta alinear el roadmap.
2. **Numeración.** Las issues siguen el número del roadmap (`Pxx` = `#xx`)
   salvo P28, que es la #31; la #28 está cerrada con el título de P27, que vive
   en la #27.
3. **Sin lint.** No hay linter configurado; la verificación es typecheck,
   tests, export y pgTAP.
4. **Sin ADR.** Las decisiones viven en `architecture.md`; no existe
   `docs/adr/`.
5. **Enlaces universales de perfil** (#37) dependen de un dominio que tiene
   que decidir el operador.
6. **"Funciona en iOS y Android"** solo se puede comprobar en dispositivo o
   simulador; desde este servidor la prueba es web (ver P26 y P27).
7. **"Contenido suficiente"** en las ciudades de arranque no tiene un umbral
   medible en la visión.
