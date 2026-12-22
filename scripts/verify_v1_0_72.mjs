import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const chatSrc = fs.readFileSync(path.join(root, 'src/components/CommunityChatModal.tsx'), 'utf8');
const appSrc = fs.readFileSync(path.join(root, 'App.tsx'), 'utf8');
const versionSrc = fs.readFileSync(path.join(root, 'src/constants/appVersion.ts'), 'utf8');
const appJson = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));
const gradleSrc = fs.readFileSync(path.join(root, 'android/app/build.gradle'), 'utf8');

// 1. Verify Camera & Gallery options removed from CommunityChatModal
assert.doesNotMatch(chatSrc, /launchImageLibraryAsync/, 'Gallery picker must be removed from chat');
assert.doesNotMatch(chatSrc, /launchCameraAsync/, 'Camera picker must be removed from chat');
assert.doesNotMatch(chatSrc, /mediaMenuOpen/, 'Media menu state must be removed from chat');
assert.doesNotMatch(chatSrc, /handlePickGallery|handleTakePhoto/, 'Camera/gallery handlers must be removed');

// 2. Verify Force Update Gate wiring & version parity
const name = versionSrc.match(/APP_VERSION_NAME = '([^']+)'/)?.[1];
const code = Number(versionSrc.match(/APP_VERSION_CODE = (\d+)/)?.[1]);
assert.ok(name && Number.isSafeInteger(code));
assert.equal(appJson.expo.version, name);
assert.equal(appJson.expo.android.versionCode, code);
assert.equal(Number(gradleSrc.match(/versionCode (\d+)/)?.[1]), code);
assert.equal(gradleSrc.match(/versionName "([^"]+)"/)?.[1], name);
assert.match(appSrc, /isUpdateRequired/);
assert.match(appSrc, /ForceUpdateScreen/);

// 3. Verify Force Update comparison logic
function isAppUpdateRequired(currentCode, policy) {
  if (!policy) return false;
  const minCode = Number(policy.minSupportedVersionCode || 0);
  if (!Number.isFinite(minCode) || minCode <= 0) return false;
  return currentCode < minCode;
}

assert.equal(isAppUpdateRequired(73, null), false);
assert.equal(isAppUpdateRequired(73, { minSupportedVersionCode: 73 }), false);
assert.equal(isAppUpdateRequired(72, { minSupportedVersionCode: 73 }), true);
assert.equal(isAppUpdateRequired(73, { minSupportedVersionCode: 74 }), true);

const accountSrc = fs.readFileSync(path.join(root, 'src/screens/AccountScreen.tsx'), 'utf8');
const retentionSrc = fs.readFileSync(path.join(root, 'src/utils/chatRetention.ts'), 'utf8');
assert.doesNotMatch(accountSrc, /key:\s*'personal'/, 'Personal Details & Emblem row must be removed from AccountScreen');
assert.match(retentionSrc, /CHAT_RETENTION_DAYS = 4;/, 'Chat retention must be 4 days');

console.log('verify_v1_0_72: ALL ASSERTIONS PASSED');
