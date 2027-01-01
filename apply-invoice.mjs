import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const project = path.resolve(process.argv[2] || '.');
const template = path.join(root, 'invoice-template', 'InvoiceModal.tsx');
const target = path.join(project, 'src/components/InvoiceModal.tsx');
const cssPath = path.join(project, 'src/index.css');
const packagePath = path.join(project, 'package.json');
const paperSource = path.join(root, 'invoice-template', 'invoice-paper.webp');
const paperTarget = path.join(project, 'public', 'invoice-paper.webp');
for (const file of [template, target, cssPath, packagePath, paperSource]) {
  if (!fs.existsSync(file)) throw new Error(`Required file missing: ${file}`);
}
fs.copyFileSync(template, target);
fs.copyFileSync(paperSource, paperTarget);
let css = fs.readFileSync(cssPath, 'utf8');
css = css.replaceAll('width: 105mm !important;', 'width: 148mm !important;');
css = css.replaceAll('size: 105mm 148mm;', 'size: 148mm 210mm;');
if (!css.includes('width: 297mm !important;') || !css.includes('size: 297mm 191mm;')) {
  throw new Error('Invoice print dimensions could not be applied safely.');
}
fs.writeFileSync(cssPath, css);
const pkg = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
pkg.dependencies ||= {};
Object.assign(pkg.dependencies, {'html-to-image':'^1.11.13','@capacitor/filesystem':'^7.1.4','@capacitor/share':'^7.0.2'});
fs.writeFileSync(packagePath, JSON.stringify(pkg, null, 2) + '\n');
console.log('Invoice layout and image export applied.');
