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
  if (result.status !== 0) throw new Error('ImageMagick failed: ' + (result.stderr || result.stdout));
}
function write(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}
function assert(condition, message) {
  if (!condition) throw new Error(message);
}

assert(fs.existsSync(source), 'Launcher icon source not found: ' + source);
assert(fs.existsSync(manifest), 'Android manifest not found: ' + manifest);

const sizes = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
for (const [density, size] of Object.entries(sizes)) {
  const dir = path.join(res, 'mipmap-' + density);
  fs.mkdirSync(dir, { recursive: true });
  const normal = path.join(dir, 'ic_launcher.png');
  run([source, '-auto-orient', '-thumbnail', size + 'x' + size + '!', '-strip', normal]);
  fs.copyFileSync(normal, path.join(dir, 'ic_launcher_round.png'));
}

// Android adaptive icon foreground is kept inside the safe zone.
const foreground = path.join(res, 'drawable/ic_launcher_foreground.png');
run([source, '-auto-orient', '-thumbnail', '288x288', '-gravity', 'center',
  '-background', 'none', '-extent', '432x432', '-strip', foreground]);
const colorXml = [
  '<?xml version="1.0" encoding="utf-8"?>',
  '<resources>',
  '    <color name="ic_launcher_background">#0F766E</color>',
  '</resources>',
  ''
].join('\n');
write(path.join(res, 'values/ic_launcher_background.xml'), colorXml);
const adaptive = [
  '<?xml version="1.0" encoding="utf-8"?>',
  '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">',
  '    <background android:drawable="@color/ic_launcher_background" />',
  '    <foreground android:drawable="@drawable/ic_launcher_foreground" />',
  '</adaptive-icon>',
  ''
].join('\n');
write(path.join(res, 'mipmap-anydpi-v26/ic_launcher.xml'), adaptive);
write(path.join(res, 'mipmap-anydpi-v26/ic_launcher_round.xml'), adaptive);

// Bind both launcher entry points explicitly, preserving package identity.
let xml = fs.readFileSync(manifest, 'utf8');
const appStart = xml.indexOf('<application');
assert(appStart >= 0, 'No <application> element found in AndroidManifest.xml');
const appEnd = xml.indexOf('>', appStart);
assert(appEnd > appStart, 'Malformed <application> element in AndroidManifest.xml');
let tag = xml.slice(appStart, appEnd + 1);
for (const [name, value] of [['icon', '@mipmap/ic_launcher'], ['roundIcon', '@mipmap/ic_launcher_round']]) {
  const attr = new RegExp('android:' + name + '="[^"]*"');
  if (attr.test(tag)) tag = tag.replace(attr, 'android:' + name + '="' + value + '"');
  else tag = tag.slice(0, -1) + ' android:' + name + '="' + value + '">';
}
xml = xml.slice(0, appStart) + tag + xml.slice(appEnd + 1);
fs.writeFileSync(manifest, xml);

// Verify the generated manifest and every required resource before Gradle.
const check = fs.readFileSync(manifest, 'utf8');
assert(check.includes('android:icon="@mipmap/ic_launcher"'), 'Manifest icon binding is missing');
assert(check.includes('android:roundIcon="@mipmap/ic_launcher_round"'), 'Manifest roundIcon binding is missing');
for (const density of Object.keys(sizes)) {
  for (const name of ['ic_launcher.png', 'ic_launcher_round.png']) {
    const file = path.join(res, 'mipmap-' + density, name);
    assert(fs.existsSync(file) && fs.statSync(file).size > 0, 'Missing launcher asset: ' + file);
  }
}
for (const file of [
  'mipmap-anydpi-v26/ic_launcher.xml',
  'mipmap-anydpi-v26/ic_launcher_round.xml',
  'drawable/ic_launcher_foreground.png',
  'values/ic_launcher_background.xml',
]) {
  const full = path.join(res, file);
  assert(fs.existsSync(full) && fs.statSync(full).size > 0, 'Missing adaptive icon asset: ' + full);
}
console.log('Android launcher icon verified: manifest bindings, five legacy densities, and adaptive icon resources.');
