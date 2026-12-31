import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

// Inspect the packaged manifest, including permissions contributed by dependencies.
const apk = process.argv[2];
if (!process.env.ANDROID_HOME || !apk)
  throw new Error('Set ANDROID_HOME and pass a release APK path.');
const aapt = join(
  process.env.ANDROID_HOME,
  'build-tools',
  '37.0.0',
  process.platform === 'win32' ? 'aapt.exe' : 'aapt',
);
const report = execFileSync(aapt, ['dump', 'permissions', apk], {
  encoding: 'utf8',
});
const allowed = new Set([
  'android.permission.INTERNET',
  'android.permission.ACCESS_NETWORK_STATE',
  'android.permission.RECEIVE_BOOT_COMPLETED',
  'android.permission.USE_BIOMETRIC',
  'android.permission.READ_MEDIA_IMAGES',
  'android.permission.READ_MEDIA_VIDEO',
  'android.permission.READ_MEDIA_AUDIO',
  'android.permission.READ_MEDIA_VISUAL_USER_SELECTED',
  'me.samirajaj.notrace.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION',
]);
const lines = report
  .split(/\r?\n/)
  .filter(line => line.startsWith('uses-permission'));
if (!lines.length) throw new Error('Unable to verify APK permissions.');
for (const line of lines) {
  const name = line.match(/\bname='([^']+)'/)?.[1];
  if (name === 'android.permission.READ_EXTERNAL_STORAGE' && /maxSdkVersion='?32\b/.test(line)) continue;
  if (!allowed.has(name)) throw new Error(`Unexpected APK permission: ${line}`);
}
