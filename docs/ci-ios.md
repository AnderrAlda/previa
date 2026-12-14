# iOS en CI: el proyecto Supabase de pruebas

Los flujos v1 de Maestro corren en CI en Android (job `e2e-android`, con el Supabase local) y en iOS
(job `e2e-ios`). Los runners de macOS no tienen Docker, así que iOS va contra un **proyecto
Supabase alojado solo para CI**, separado del de producción. Mientras no existan sus secretos,
`e2e-ios` sale como omitido (*skipped*, no rojo) y el job `ios-secrets` deja el aviso «e2e-ios skipped: the SUPABASE_TEST_* secrets are not set».

Antes de cada flujo el job vacía el proyecto y lo vuelve a sembrar:
`supabase db reset --remote=<url> --sql-paths ci/hosted.sql --sql-paths seed.sql`
(migraciones + `supabase/ci/hosted.sql` + la semilla). **Ese proyecto se borra en cada ejecución:
no guardes nada en él.**

## Pasos del operador (una vez)

1. **Crear el proyecto** en <https://supabase.com/dashboard>: nombre `previa-ci`, región
   **UE (Frankfurt, `eu-central-1`)**, plan gratuito. Guarda la contraseña de la base de datos.
2. **Sembrarlo una primera vez** (crea la función del hook del paso 3). Desde el repo, con la
   cadena de conexión del paso 4:
   ```sh
   pnpm dlx supabase@3.5.0 db reset --remote="<SUPABASE_TEST_DB_URL>" --sql-paths ci/hosted.sql --sql-paths seed.sql
   ```
3. **Hook de correo** (así no sale ningún correo y el test lee el código):
   Authentication → Hooks → *Send Email hook* → activar, tipo **Postgres**, esquema `public`,
   función `ci_send_email`.
4. **Ajustes de Auth** (Authentication → Sign In / Providers → Email): proveedor Email activo,
   *Email OTP length* = **6**, *Email OTP expiration* = 3600. En Authentication → Rate Limits,
   sube *emails sent per hour* (por ejemplo a 100): cada ejecución pide unos diez códigos.
5. **Secretos de GitHub Actions** (repo → Settings → Secrets and variables → Actions →
   *New repository secret*), los cuatro con estos nombres exactos:

   | Secreto | De dónde sale |
   | --- | --- |
   | `SUPABASE_TEST_URL` | Project Settings → Data API → Project URL (`https://<ref>.supabase.co`) |
   | `SUPABASE_TEST_ANON_KEY` | Project Settings → API Keys → `anon` `public` |
   | `SUPABASE_TEST_SERVICE_ROLE_KEY` | Project Settings → API Keys → `service_role` (secreta) |
   | `SUPABASE_TEST_DB_URL` | botón *Connect* → **Session pooler** (IPv4; los runners no tienen IPv6), con la contraseña puesta |

6. Relanza la CI de `main` (Actions → ci → *Re-run all jobs*). `e2e-ios` debe correr cinco
   flujos (`sign-up`, `check-in`, `lists`, `follow`, `secret`) y subir sus capturas como
   artefacto `e2e-ios`. `rate` solo corre en Android: el simulador de iOS no tiene cámara.

Ninguna de estas claves va al repo: solo viven en los secretos de Actions.

Salvaguardas: antes del primer reset, `native.sh` comprueba que `SUPABASE_TEST_DB_URL` es del
mismo proyecto que `SUPABASE_TEST_URL` y que ese proyecto no tiene usuarios fuera de
`@previa.test`; si no, se niega a borrar nada. Los secretos solo llegan al paso que corre los
flujos, el artefacto `e2e-ios` lleva solo capturas, y dos ejecuciones nunca resetean el
proyecto a la vez (`concurrency: e2e-ios-hosted`). Si quieres además aprobar cada ejecución,
mueve los secretos a un *environment* con revisores obligatorios.

## Cómo funciona

- `apps/mobile/e2e/ios-ci.sh`: instala Maestro, arranca un simulador de iPhone con Expo Go (la
  versión del SDK instalado), `verify.sh up native` con `VERIFY_REMOTE_URL` y `VERIFY_REMOTE_ANON_KEY`
  (no arranca Supabase local) y `native.sh ios …`.
- `apps/mobile/e2e/scripts/otp.js`: con `OTP_KEY` (la service key) lee el último código de
  `public.ci_otp`; en local lo sigue leyendo de mailpit.
- `supabase/ci/hosted.sql` no es una migración: nunca se aplica en producción.
