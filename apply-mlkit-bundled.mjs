import fs from 'node:fs';
import path from 'node:path';
const project=path.resolve(process.argv[2]||'.');
const file=path.join(project,'node_modules/@pantrist/capacitor-plugin-ml-kit-text-recognition/android/build.gradle');
if(!fs.existsSync(file)) throw new Error('ML Kit plugin Gradle file not found');
let source=fs.readFileSync(file,'utf8');
const pattern=/implementation\s+["']com\.google\.android\.gms:play-services-mlkit-text-recognition:\$mlkitTextRecognitionVersion["']/;
if(source.includes('com.google.mlkit:text-recognition:16.0.1')) console.log('Bundled ML Kit model already configured');
else if(pattern.test(source)){source=source.replace(pattern,"implementation 'com.google.mlkit:text-recognition:16.0.1'");fs.writeFileSync(file,source);console.log('Bundled offline ML Kit model configured');}
else throw new Error('Unrecognized ML Kit dependency; refusing unverified offline configuration');
