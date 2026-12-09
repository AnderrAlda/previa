# Lanzamiento (P27)

La configuración vive en `apps/mobile/eas.json`, `apps/mobile/app.json` y
`apps/mobile/store.config.json` (ficha de App Store para `eas metadata`).
`apps/mobile/test/release-config.test.mjs` comprueba que no se rompa.

## Perfiles de EAS
| Perfil | Para qué | Variables |
| --- | --- | --- |
| `preview` | APK de Android e IPA ad hoc para probar a mano | entorno `preview` de EAS |
| `production` | TestFlight y pista interna de Google Play; el número de build lo sube EAS (`appVersionSource: remote`) | entorno `production` de EAS |

Las variables `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY`
se guardan en el entorno de EAS, nunca en el repo.

## Pasos del operador
1. `npx eas-cli@latest login` y, en `apps/mobile`, `npx eas-cli@latest init`:
   escribe `extra.eas.projectId` y `owner` en `app.json` (sin `projectId` la
   app no pide token de push). Haz commit de ese cambio.
2. Crea el proyecto de Supabase de producción y guarda sus dos valores:
   `npx eas-cli@latest env:create --environment production --name EXPO_PUBLIC_SUPABASE_URL --value ... --visibility plaintext`
   (y lo mismo con `EXPO_PUBLIC_SUPABASE_ANON_KEY` y con `--environment preview`).
3. Credenciales de push: clave APNs (EAS la crea en el primer build de iOS) y
   cuenta de servicio FCM v1 subida con `npx eas-cli@latest credentials`.
4. `npx eas-cli@latest build --profile production --platform all`.
5. iOS: `npx eas-cli@latest submit -p ios --latest` (crea la app en App Store
   Connect; apunta su `ascAppId` en `eas.json`) y `npx eas-cli@latest metadata:push`.
6. Android: la primera subida a Google Play se hace a mano en Play Console
   (pista interna). Después, `npx eas-cli@latest submit -p android --latest`
   con la cuenta de servicio de Google Play (súbela a EAS con
   `npx eas-cli@latest credentials`); sube como borrador (`releaseStatus: draft`).
7. Instala los dos builds y pasa a mano los flujos de P26
   (`apps/mobile/e2e/*.yaml`).

## Antes de pedir revisión en las tiendas
- **Borrar la cuenta desde la app**: App Store lo exige a cualquier app con
  registro (guía 5.1.1(v)) y Google Play también. La app aún no lo tiene.
- Revisar y firmar [`privacidad.md`](privacidad.md) y la sección de privacidad
  de las fichas (email, fotos, ubicación aproximada, contenido del usuario).
- **Cuenta de demo para el revisor de Apple**: la app solo entra con un código
  enviado al email, así que el revisor no puede entrar sin ayuda. Hay que
  decidir cómo (un buzón compartido, un usuario de prueba con código fijo...) y
  rellenar `apple.review` en `store.config.json` sin poner la contraseña en el
  repo.
- Edad: `store.config.json` declara referencias frecuentes al alcohol. Confirma
  en App Store Connect que sale la edad más alta (Apple cambió las franjas en
  2025) y valida la ficha con `npx eas-cli@latest metadata:lint`. En Google
  Play, el cuestionario de contenido con las mismas respuestas.
- iOS solo pide cámara y ubicación en uso: el plugin de `expo-location` tiene
  desactivados los textos de ubicación siempre, precisión total y movimiento.
- Ficha de Google Play (no la cubre `eas metadata`): copiar título, descripción
  corta y larga de `store.config.json`; capturas de los dos sistemas.
