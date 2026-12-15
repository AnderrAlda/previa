// Store builds fail late (in EAS or in review), so the release config is checked here.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (file) => JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'));
const app = read('app.json').expo;
const eas = read('eas.json');
const plugin = (name) => app.plugins.find((p) => (Array.isArray(p) ? p[0] : p) === name);

test('eas.json: internal preview builds and store builds with remote versions', () => {
  assert.equal(eas.cli.appVersionSource, 'remote');
  assert.equal(eas.build.preview.distribution, 'internal');
  assert.equal(eas.build.preview.android.buildType, 'apk');
  assert.equal(eas.build.production.autoIncrement, true);
  for (const profile of ['preview', 'production']) {
    // EXPO_PUBLIC_SUPABASE_* come from the EAS environment, never from the repo.
    assert.equal(eas.build[profile].environment, profile);
    assert.equal(eas.build[profile].env, undefined);
  }
  assert.equal(eas.submit.production.android.track, 'internal');
  assert.equal(eas.submit.production.ios.metadataPath, './store.config.json');
});

test('app.json: every permission prompt is in the app tone and nothing extra is asked', () => {
  const location = plugin('expo-location')[1];
  const camera = plugin('expo-camera')[1];
  assert.match(location.locationWhenInUsePermission, /^previa /);
  assert.equal(location.isAndroidBackgroundLocationEnabled ?? false, false);
  // Without `false` the plugin writes English "Always" and motion prompts into Info.plist.
  assert.equal(location.locationAlwaysAndWhenInUsePermission, false);
  assert.equal(location.locationAlwaysPermission, false);
  assert.equal(location.motionUsagePermission, false);
  assert.equal(location.locationFullAccuracyPermission, false);
  assert.match(camera.cameraPermission, /^previa /);
  assert.equal(camera.microphonePermission, false);
  // The profile photo comes through the system picker, which needs no storage permission.
  // Both plugins write the camera prompt: the picker must not replace the camera's.
  const picker = plugin('expo-image-picker')[1];
  assert.match(picker.photosPermission, /^previa /);
  assert.equal(picker.cameraPermission, camera.cameraPermission);
  assert.equal(picker.microphonePermission, false);
  // Check-in photos are taken on the spot: no microphone and no storage access.
  for (const permission of ['RECORD_AUDIO', 'READ_EXTERNAL_STORAGE', 'WRITE_EXTERNAL_STORAGE']) {
    assert.ok(app.android.blockedPermissions.includes(`android.permission.${permission}`), permission);
  }
  assert.equal(app.ios.config.usesNonExemptEncryption, false);
});

test('app.json: notification icon and every referenced asset exist', () => {
  const notifications = plugin('expo-notifications')[1];
  const assets = [
    app.icon,
    app.android.adaptiveIcon.foregroundImage,
    app.android.adaptiveIcon.monochromeImage,
    plugin('expo-splash-screen')[1].image,
    notifications.icon,
  ];
  for (const asset of assets) assert.ok(existsSync(new URL(`../${asset}`, import.meta.url)), asset);
});

test('store.config.json: Spanish listing within Apple limits, declared as frequent alcohol references', () => {
  const { apple } = read('store.config.json');
  const info = apple.info['es-ES'];
  assert.ok(info.title.length >= 2 && info.title.length <= 30);
  assert.ok(info.subtitle.length <= 30);
  assert.ok(info.description.length >= 10 && info.description.length <= 4000);
  assert.ok(info.keywords.join(',').length <= 100);
  assert.ok(info.promoText.length <= 170);
  assert.match(info.privacyPolicyUrl, /^https:\/\//);
  assert.equal(apple.advisory.alcoholTobaccoOrDrugUseOrReferences, 'FREQUENT_OR_INTENSE');
});
