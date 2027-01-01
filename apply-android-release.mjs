import fs from 'node:fs';
import path from 'node:path';
const root = process.argv[2] || '.';
const appId = 'com.akramwahas.water.v3';
const runNumber = Number(process.env.GITHUB_RUN_NUMBER || process.env.APP_VERSION_CODE || 1);
if (!Number.isSafeInteger(runNumber) || runNumber < 1) throw new Error('Invalid Android versionCode');
const gradlePath = path.join(root, 'android/app/build.gradle');
let gradle = fs.readFileSync(gradlePath, 'utf8');
if (!gradle.includes(appId)) throw new Error('Android applicationId does not match the existing app identity; refusing to build an incompatible package.');
if (!/versionCode\\s+\\d+/.test(gradle) || !/versionName\\s+["'][^"']+["']/.test(gradle)) throw new Error('Could not locate Android versionCode/versionName in app/build.gradle');
gradle = gradle.replace(/versionCode\\s+\\d+/, 'versionCode ' + runNumber);
gradle = gradle.replace(/versionName\\s+["'][^"']+["']/, 'versionName "1.0.' + runNumber + '"');
const keyBase64 = process.env.ANDROID_KEYSTORE_BASE64;
const storePassword = process.env.ANDROID_KEYSTORE_PASSWORD;
const keyAlias = process.env.ANDROID_KEY_ALIAS;
const keyPassword = process.env.ANDROID_KEY_PASSWORD;
const secrets = [keyBase64, storePassword, keyAlias, keyPassword];
const hasAnySigningSecret = secrets.some(Boolean);
const hasAllSigningSecrets = secrets.every(Boolean);
if (hasAnySigningSecret && !hasAllSigningSecrets) throw new Error('Release signing secrets are incomplete; configure all four Android signing secrets.');
if (hasAllSigningSecrets) {
  const keyPath = path.join(root, 'android/app/release-key.jks');
  fs.writeFileSync(keyPath, Buffer.from(keyBase64, 'base64'), {mode: 0o600});
  if (!gradle.includes('signingConfigs {')) {
    const block = [
      'signingConfigs {',
      '        release {',
      '            storeFile file("release-key.jks")',
      '            storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")',
      '            keyAlias System.getenv("ANDROID_KEY_ALIAS")',
      '            keyPassword System.getenv("ANDROID_KEY_PASSWORD")',
      '        }',
      '    }',
      '',
      '    buildTypes {',
    ].join('\\n');
    if (!gradle.includes('buildTypes {')) throw new Error('Could not find Android buildTypes block');
    gradle = gradle.replace('buildTypes {', block);
  }
  // Attach the release signing config only to buildTypes.release, never signingConfigs.release.
  const releaseBuildType = /(\\bbuildTypes\\s*\\{[\\s\\S]*?\\brelease\\s*\\{)/;
  const match = gradle.match(releaseBuildType);
  if (!match) throw new Error('Could not find buildTypes.release block');
  const releaseStart = match.index + match[0].length;
  const nextBuildType = gradle.indexOf('\\n        }', releaseStart);
  const releaseSection = gradle.slice(releaseStart, nextBuildType === -1 ? undefined : nextBuildType);
  if (!/signingConfig\\s+signingConfigs\\.release/.test(releaseSection)) {
    gradle = gradle.slice(0, releaseStart) + '\\n            signingConfig signingConfigs.release' + gradle.slice(releaseStart);
  }
  console.log('Stable release signing configured from protected GitHub Actions secrets.');
} else {
  console.warn('No Android release signing secrets configured. Debug APK can be built for testing only; it is not a guaranteed seamless update package.');
}
fs.writeFileSync(gradlePath, gradle);
console.log('Android update identity preserved; versionCode=' + runNumber);
