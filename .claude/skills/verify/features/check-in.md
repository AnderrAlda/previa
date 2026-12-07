# Check-in

The round button in the middle of the tab bar opens the camera full screen. One shutter press takes the front photo, flips the lens, and takes the back photo. The review screen then shows both frames with the film date stamp, plus `repetir` and `vale`. There is no gallery path.

## Sub-features

- `checkin-open` opens the camera from the tab bar.
- `checkin-permission` asks for the camera (`dar acceso`), or sends the user to settings (`abrir ajustes`) after a denial.
- `checkin-double` takes the front and back photos from one press of `disparar`.
- `checkin-review` shows both frames with the date stamp; `repetir` starts over.
- `checkin-submit`: `vale` uploads both photos to `checkin-photos` and calls `check_in`, then shows `parada N de la noche` with `puntuar` (opens the [rating](./rating.md) form) and `luego` (back to the tabs). A failure keeps the photos and shows `no se ha subido. las fotos siguen aquí.` with `reintentar`, which resends the same check-in id.
- `checkin-failed` shows `sin foto` when the camera does not answer.
- `checkin-close` closes the camera with `cerrar`.

## How to get to it (user POV)

- Tap the round button labelled `check-in` in the tab bar.

## Driving it with Maestro

Preconditions:

- Signed in through `- runFlow: sign-in.yaml`, which grants the camera at launch.

- **Whole path.** Run `verify.sh flow apps/mobile/e2e/check-in.yaml`. It writes `1-camera.png` (the viewfinder with `primero tú, luego lo que ves`) and `2-result.png` (the review screen with both frames and `vale`).
- **Shoot.** `- tapOn: "disparar"`, then `- extendedWaitUntil: { visible: "vale", timeout: 15000 }`.
- **Close.** `- tapOn: "vale"` or `- tapOn: "cerrar"`. `id: tab-index` is visible again.

## Driving it on the web

`verify.sh flow apps/mobile/e2e/web/check-in.mjs` (after `up web`) checks in at two seed venues, drops every `check_in` response for the second one so the app shows the failure, then retries. It writes `1-revision.png` to `4-parada-2.png`. Chromium's fake camera gives a green test pattern for the front lens and a black frame for the back. Check the rows after: `select c.position, v.name from checkins c join venues v on v.id = c.venue_id`. The flow expects 2 rows, not 3.

## Gotchas

- How the camera is faked: the iOS simulator has no lens, but `expo-camera` returns a generated black photo stamped with the capture time in orange. Both shots succeed, so the full double-photo path runs with no app stub. The stamp holds the wall-clock time, so `2-result.png` differs between runs.
- On an Android emulator, the camera is the emulator's virtual scene (AVD setting `hw.camera.back=virtualscene`, `hw.camera.front=emulated`). This has not run on this Mac.
- `simctl privacy grant` restarts the app. Grant through `launchApp.permissions` (as `sign-in.yaml` does), never in the middle of a flow.
- `checkin-permission` has no flow yet. It needs a launch without the camera grant.
