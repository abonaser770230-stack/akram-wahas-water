#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const root = path.resolve(process.argv[2] || '.');
const android = path.join(root, 'android/app/src/main');
const res = path.join(android, 'res');
const manifest = path.join(android, 'AndroidManifest.xml');
const source = path.join(root, 'public/app-icon.webp');

function run(args) {
  const result = spawnSync('convert', args, { encoding: 'utf8' });
  if (result.status !== 0) {
    throw new Error(`ImageMagick failed: ${result.stderr || result.stdout}`);
  }
}
function write(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}
function assert(condition, message) {
  if (!condition) throw new Error(message);
}

assert(fs.existsSync(source), `Launcher icon source not found: ${source}`);
assert(fs.existsSync(manifest), `Android manifest not found: ${manifest}`);

const sizes = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
for (const [density, size] of Object.entries(sizes)) {
  const dir = path.join(res, `mipmap-${density}`);
  fs.mkdirSync(dir, { recursive: true });
  const normal = path.join(dir, 'ic_launcher.png');
  const round = path.join(dir, 'ic_launcher_round.png');
  run([source, '-auto-orient', '-thumbnail', `${size}x${size}!`, '-strip', normal]);
  fs.copyFileSync(normal, round);
}

// Adaptive icons use a transparent 432px foreground canvas with the artwork
// contained inside the Android safe zone, plus an explicit background color.
const drawable = path.join(res, 'drawable');
const foreground = path.join(drawable, 'ic_launcher_foreground.png');
run([source, '-auto-orient', '-thumbnail', '288x288', '-gravity', 'center',
  '-background', 'none', '-extent', '432x432', '-strip', foreground]);
write(path.join(res, 'values/ic_launcher_background.xml'),
  '<?xml version="1.0" encoding="utf-8"?>\\n<resources>\\n    <color name="ic_launcher_background">#0F766E</color>\\n</resources>\\n');
const adaptive = (round) => `<?xml version="1.0" encoding="utf-8"?>\\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\\n    <background android:drawable="@color/ic_launcher_background" />\\n    <foreground android:drawable="@drawable/ic_launcher_foreground" />\\n</adaptive-icon>\\n`;
write(path.join(res, 'mipmap-anydpi-v26/ic_launcher.xml'), adaptive(false));
write(path.join(res, 'mipmap-anydpi-v26/ic_launcher_round.xml'), adaptive(true));

// Bind both launcher entry points explicitly without changing package identity.
let xml = fs.readFileSync(manifest, 'utf8');
const applicationTag = xml.match(/<application\\b[^>]*>/);
assert(applicationTag, 'No <application> element found in AndroidManifest.xml');
let tag = applicationTag[0];
for (const [name, value] of [['icon', '@mipmap/ic_launcher'], ['roundIcon', '@mipmap/ic_launcher_round']]) {
  const attr = new RegExp(`\\\\bandroid:${name}\\\\s*=\\\\s*["'][^"']*["']`);
  if (attr.test(tag)) tag = tag.replace(attr, `android:${name}="${value}"`);
  else tag = tag.replace(/>$/, ` android:${name}="${value}">`);
}
xml = xml.replace(applicationTag[0], tag);
fs.writeFileSync(manifest, xml);

// Verify all generated resources and manifest bindings before Gradle starts.
const check = fs.readFileSync(manifest, 'utf8');
assert(/android:icon="@mipmap\\/ic_launcher"/.test(check), 'Manifest icon binding is missing');
assert(/android:roundIcon="@mipmap\\/ic_launcher_round"/.test(check), 'Manifest roundIcon binding is missing');
for (const density of Object.keys(sizes)) {
  for (const name of ['ic_launcher.png', 'ic_launcher_round.png']) {
    const file = path.join(res, `mipmap-${density}`, name);
    assert(fs.existsSync(file) && fs.statSync(file).size > 0, `Missing launcher asset: ${file}`);
  }
}
for (const file of [
  'mipmap-anydpi-v26/ic_launcher.xml',
  'mipmap-anydpi-v26/ic_launcher_round.xml',
  'drawable/ic_launcher_foreground.png',
  'values/ic_launcher_background.xml',
]) {
  const full = path.join(res, file);
  assert(fs.existsSync(full) && fs.statSync(full).size > 0, `Missing adaptive icon asset: ${full}`);
}
console.log('Android launcher icon verified: manifest bindings, 5 legacy densities, and adaptive icon resources.');
