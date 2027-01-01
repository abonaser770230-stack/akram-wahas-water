import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.argv[2] || '.');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const write = (file, value) => fs.writeFileSync(path.join(root, file), value);

const scannerPath = 'src/components/MeterCameraScanner.tsx';
let scanner = read(scannerPath);
const remoteBranch = /\}else if\(navigator\.onLine\)\{[\s\S]*?\n\s*\}else setError\('لا يوجد اتصال\. أدخل القراءة يدوياً بعد التحقق من شاشة العداد\.? '\);/;
const remoteBranchExact = /\}else if\(navigator\.onLine\)\{[\s\S]*?\n\s*\}else setError\('لا يوجد اتصال\. أدخل القراءة يدوياً بعد التحقق من شاشة العداد\.'\);/;
if (remoteBranchExact.test(scanner)) {
  scanner = scanner.replace(remoteBranchExact, "}else setError('التعرف التلقائي المحلي متاح في تطبيق Android فقط. أدخل القراءة يدوياً بعد التحقق من شاشة العداد.');");
} else if (remoteBranch.test(scanner)) {
  scanner = scanner.replace(remoteBranch, "}else setError('التعرف التلقائي المحلي متاح في تطبيق Android فقط. أدخل القراءة يدوياً بعد التحقق من شاشة العداد.');");
} else if (!scanner.includes('التعرف التلقائي المحلي متاح في تطبيق Android فقط')) {
  throw new Error('Could not locate the web OCR fallback; refusing an unsafe partial patch.');
}
write(scannerPath, scanner);

const serverPath = 'server.ts';
let server = read(serverPath);
server = server.replace("import {GoogleGenAI} from '@google/genai';\n", '');
server = server.replace(/function getGeminiClient\(\): GoogleGenAI \| null \{[\s\S]*?\n\}\n\nasync function createServer\(\)/, 'async function createServer()');
const routeStart = server.indexOf('  // Server-side meter reading OCR using Gemini Interactions API');
const routeEnd = server.indexOf("  if (!isProduction) {", routeStart);
if (routeStart >= 0 && routeEnd > routeStart) {
  server = server.slice(0, routeStart) + server.slice(routeEnd);
} else if (server.includes('/api/ocr-meter') || server.includes('GoogleGenAI')) {
  throw new Error('Could not safely locate server OCR route boundaries.');
}
write(serverPath, server);

const packagePath = 'package.json';
const pkg = JSON.parse(read(packagePath));
if (pkg.dependencies?.['@google/genai']) delete pkg.dependencies['@google/genai'];
write(packagePath, JSON.stringify(pkg, null, 2) + '\n');

const finalScanner = read(scannerPath);
const finalServer = read(serverPath);
if (/fetch\([^\n]*api\/ocr-meter|VITE_OCR_API_BASE_URL/.test(finalScanner) || /\/api\/ocr-meter|GoogleGenAI|@google\/genai/.test(finalServer)) {
  throw new Error('Remote OCR references remain after local-only patch.');
}
console.log('Local-only OCR patch applied: Android ML Kit retained; web OCR network fallback and Gemini server route removed.');
