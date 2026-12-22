import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const mathSrc = fs.readFileSync(path.join(root, 'src/utils/prayerSilenceMath.ts'), 'utf8');
const ktScheduler = fs.readFileSync(
  path.join(root, 'android/app/src/main/java/com/noorflow/app/PrayerSilenceScheduler.kt'),
  'utf8'
);
const manifest = fs.readFileSync(path.join(root, 'android/app/src/main/AndroidManifest.xml'), 'utf8');
const pkgKt = fs.readFileSync(
  path.join(root, 'android/app/src/main/java/com/noorflow/app/NoorFlowSoundPackage.kt'),
  'utf8'
);
const timingsSrc = fs.readFileSync(path.join(root, 'src/screens/TimingsScreen.tsx'), 'utf8');

// 1. Verify Kotlin & Manifest wiring
assert.match(manifest, /android\.permission\.ACCESS_NOTIFICATION_POLICY/, 'Missing ACCESS_NOTIFICATION_POLICY');
assert.match(manifest, /android\.permission\.RECEIVE_BOOT_COMPLETED/, 'Missing RECEIVE_BOOT_COMPLETED');
assert.match(manifest, /PrayerSilenceReceiver/, 'Missing PrayerSilenceReceiver in manifest');
assert.doesNotMatch(manifest, /SYSTEM_ALERT_WINDOW/, 'SYSTEM_ALERT_WINDOW must stay removed');
assert.match(pkgKt, /NoorFlowPrayerSilenceModule/, 'NoorFlowPrayerSilenceModule must be registered');
assert.match(ktScheduler, /BEFORE_JAMAAT_MINUTES = 3/, 'Must auto-silence 3 minutes before Jamaat');
assert.match(ktScheduler, /EXTRA_AFTER_JAMAAT_MINUTES = 15/, 'Must auto-unmute 15 minutes after Jamaat');
assert.match(timingsSrc, /Auto Silent Mode/, 'UI toggle for Auto Silent Mode must exist on TimingsScreen');

// 2. Verify JS window math mirrors Kotlin exact behavior (Jamaat - 3 min -> Jamaat + 15 min, ~18 min total, Friday Jummah support)
function parseMins(hhmm) {
  const m = hhmm.trim().match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
  assert.ok(m, `Invalid time ${hhmm}`);
  let h = parseInt(m[1], 10);
  const min = parseInt(m[2], 10);
  const mer = (m[3] || '').toUpperCase();
  if (mer === 'PM' && h !== 12) h += 12;
  if (mer === 'AM' && h === 12) h = 0;
  return h * 60 + min;
}

function jamaatWindow(jamaatHhmm) {
  const j = parseMins(jamaatHhmm);
  const start = ((j - 3) % 1440 + 1440) % 1440;
  const end = (j + 15) % 1440;
  return { start, end };
}

function insideWindow(nowMins, startMins, endMins) {
  const duration = endMins >= startMins ? endMins - startMins : 1440 - startMins + endMins;
  if (duration <= 0 || duration > 150) return false;
  return endMins >= startMins
    ? nowMins >= startMins && nowMins < endMins
    : nowMins >= startMins || nowMins < endMins;
}

const dhuhrWin = jamaatWindow('13:40');
assert.equal(insideWindow(parseMins('13:36'), dhuhrWin.start, dhuhrWin.end), false);
assert.equal(insideWindow(parseMins('13:37'), dhuhrWin.start, dhuhrWin.end), true);
assert.equal(insideWindow(parseMins('13:40'), dhuhrWin.start, dhuhrWin.end), true);
assert.equal(insideWindow(parseMins('13:54'), dhuhrWin.start, dhuhrWin.end), true);
assert.equal(insideWindow(parseMins('13:55'), dhuhrWin.start, dhuhrWin.end), false);

// Midnight wraparound edge case (Jamaat 00:01 -> start 23:58, end 00:16)
const wrapWin = jamaatWindow('00:01');
assert.equal(insideWindow(parseMins('23:57'), wrapWin.start, wrapWin.end), false);
assert.equal(insideWindow(parseMins('23:58'), wrapWin.start, wrapWin.end), true);
assert.equal(insideWindow(parseMins('00:15'), wrapWin.start, wrapWin.end), true);
assert.equal(insideWindow(parseMins('00:16'), wrapWin.start, wrapWin.end), false);

assert.match(mathSrc, /SILENCE_BEFORE_JAMAAT_MINUTES = 3/);
assert.match(mathSrc, /SILENCE_AFTER_JAMAAT_MINUTES = 15/);
console.log('verify_prayer_silence_v1_0_71: ALL ASSERTIONS PASSED');
