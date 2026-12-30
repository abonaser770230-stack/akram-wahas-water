import fs from 'node:fs';
const root = process.argv[2] || '.';
const path = root + '/capacitor.config.json';
const config = JSON.parse(fs.readFileSync(path, 'utf8'));
config.appId = 'com.akramwahas.water.v2';
fs.writeFileSync(path, JSON.stringify(config, null, 2) + '\n');
console.log('Configured safe side-by-side v2 Android package.');
