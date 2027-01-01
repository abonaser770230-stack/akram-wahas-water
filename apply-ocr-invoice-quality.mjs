import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(process.argv[2] || '.');
const read = p => fs.readFileSync(path.join(root,p),'utf8');
const write = (p,s) => fs.writeFileSync(path.join(root,p),s);

const utility = [
"export interface MeterOcrParseResult { reading: string | null; meterMatched: boolean; meterMismatch: boolean; note: string; rawText: string; }",
"const normalizeDigits = (s: string) => s.replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));",
"const onlyDigits = (s: string) => normalizeDigits(s).replace(/\\D/g, '');",
"export function parseMeterOcrText(rawText: string, expectedMeter: string, previousReading: number): MeterOcrParseResult {",
"  const expected = onlyDigits(expectedMeter);",
"  const rows = normalizeDigits(rawText).split(/\\r?\\n/).map(line => ({ line, tokens: line.match(/\\d+(?:[.,]\\d+)?/g) || [], serial: /(?:رقم\\s*العداد|meter\\s*(?:no|number)|serial|s\\/n)/i.test(line) }));",
"  const meterMatched = Boolean(expected && rows.some(row => row.tokens.some(token => onlyDigits(token) === expected)));",
"  const serialCandidates = rows.filter(row => row.serial).flatMap(row => row.tokens.map(onlyDigits));",
"  const meterMismatch = Boolean(expected && !meterMatched && serialCandidates.some(n => n.length >= Math.max(2, expected.length - 1) && n.length <= expected.length + 1));",
"  const candidates = rows.flatMap(row => row.serial ? row.tokens.slice(1) : row.tokens).filter(token => onlyDigits(token) !== expected).map(token => ({ token, value: Number(token.replace(',', '.')), length: onlyDigits(token).length })).filter(x => Number.isFinite(x.value) && x.length > 0 && x.length <= 10 && x.value >= previousReading);",
"  const previousLength = onlyDigits(String(previousReading)).length;",
"  candidates.sort((a,b) => Math.abs(a.length-previousLength)-Math.abs(b.length-previousLength) || a.value-b.value);",
"  const reading = meterMismatch ? null : (candidates[0]?.token || null);",
"  let note = 'راجع القراءة المقترحة يدوياً وقارنها بشاشة العداد قبل الاعتماد.';",
"  if (meterMatched) note = 'تم العثور على رقم العداد المسجل. راجع القراءة المقترحة قبل الاعتماد.';",
"  if (meterMismatch) note = 'الصورة تحمل على الأرجح رقماً تسلسلياً مختلفاً. أعد التصوير للعداد الصحيح.';",
"  if (!reading && !meterMismatch) note = 'لم تُستخرج قراءة متوافقة مع القراءة السابقة. أدخلها يدوياً بعد التحقق.';",
"  return { reading, meterMatched, meterMismatch, note, rawText };",
"}"
].join('\n');
write('src/utils/meter-ocr.ts', utility);

const tests = [
"import test from 'node:test';",
"import assert from 'node:assert/strict';",
"import {parseMeterOcrText} from '../src/utils/meter-ocr';",
"test('normalizes Arabic digits and matches the meter', () => { const r=parseMeterOcrText('رقم العداد: ١٢٣٤\\nالقراءة: ١٥٦٧','1234',1200); assert.equal(r.meterMatched,true); assert.equal(r.reading,'1567'); });",
"test('rejects lower-than-previous candidates', () => { const r=parseMeterOcrText('القراءة\\n120\\n150','9999',130); assert.equal(r.reading,'150'); });",
"test('blocks a clearly labelled different meter', () => { const r=parseMeterOcrText('رقم العداد: 7788\\nالقراءة: 450','1234',400); assert.equal(r.meterMismatch,true); assert.equal(r.reading,null); });",
"test('does not use the registered serial as the reading', () => { const r=parseMeterOcrText('1234\\nقراءة العداد\\n1400','1234',1300); assert.equal(r.reading,'1400'); });",
"test('extracts a reading when serial and reading share a line', () => { const r=parseMeterOcrText('رقم العداد: 1234 القراءة: 1450','1234',1400); assert.equal(r.meterMatched,true); assert.equal(r.reading,'1450'); });"
].join('\n');
write('tests/meter-ocr.test.ts', tests);

const scannerPath='src/components/MeterCameraScanner.tsx';
let scanner=read(scannerPath);
if (!scanner.includes("from '../utils/meter-ocr'")) scanner=scanner.replace("import {formatNumber} from '../utils/format';","import {formatNumber} from '../utils/format';\nimport {parseMeterOcrText} from '../utils/meter-ocr';");
const start=scanner.indexOf('interface OcrResult');
const end=scanner.indexOf('\n\nexport const MeterCameraScanner',start);
if(start<0||end<0) throw new Error('OCR parser block not found');
scanner=scanner.slice(0,start)+"type OcrResult = ReturnType<typeof parseMeterOcrText>;\ntype Stage = 'camera'|'review';\nconst digits = (s: string) => s.replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));\nconst resize = async (file: File): Promise<{dataUrl:string;base64:string;mimeType:string}> => {\n  const sourceUrl = URL.createObjectURL(file);\n  try {\n    const image = new Image(); image.src = sourceUrl; await image.decode();\n    const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));\n    const canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round(image.naturalWidth * scale)); canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));\n    const context = canvas.getContext('2d'); if (!context) throw new Error('تعذر تجهيز الصورة للتحليل');\n    context.drawImage(image, 0, 0, canvas.width, canvas.height);\n    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);\n    return {dataUrl, base64:dataUrl.slice(dataUrl.indexOf(',') + 1), mimeType:'image/jpeg'};\n  } finally { URL.revokeObjectURL(sourceUrl); }\n}\n"+scanner.slice(end);
scanner=scanner.replace("const parsed=parseText(found.text||'',meterNumber);setResult(parsed);","const parsed=parseMeterOcrText(found.text||'',meterNumber,oldReading);setResult(parsed);setMismatch(parsed.meterMismatch);");
scanner=scanner.replace("if(parsed.reading){setValue(parsed.reading);if(!parsed.meterNumber)setError('لم يتأكد الرقم التسلسلي. افحص رقم العداد بنفسك قبل اعتماد القراءة.');}","if(parsed.reading){setValue(parsed.reading);if(!parsed.meterMatched)setError('لم يتأكد رقم العداد؛ راجع الصورة يدوياً قبل الاعتماد.');}");
scanner=scanner.replace("{result.confidence==='high'?'وضوح عالٍ':result.confidence==='medium'?'وضوح متوسط — تحقق':'وضوح منخفض'}","{result.meterMismatch?'رقم عداد غير مطابق':result.meterMatched?'تمت مطابقة رقم العداد':'قراءة مقترحة — تحقق يدوياً'}");
scanner=scanner.replace("{error&&<div className=","{mismatch&&<div className=\"rounded-xl bg-red-50 border border-red-200 p-3 text-red-800 text-xs font-bold\">تم إيقاف اعتماد القراءة لأن رقم العداد الظاهر لا يطابق العداد المحدد.</div>}\n          {error&&<div className=");
write(scannerPath,scanner);

let css=read('src/index.css');
css += [
"/* Invoice print correction: A6 landscape, preserving the supplied artwork ratio. */",
"@page invoiceA6 { size: 148mm 105mm; margin: 0; }",
".invoice-paper { page: invoiceA6; print-color-adjust: exact; -webkit-print-color-adjust: exact; }",
"@media print {",
" body.printing-a6 { width:auto !important; min-width:0 !important; margin:0 !important; padding:0 !important; }",
" body.printing-a6 .print-only-root { width:100% !important; max-width:none !important; margin:0 !important; padding:0 !important; border:0 !important; border-radius:0 !important; box-shadow:none !important; overflow:visible !important; background:#fff !important; }",
" body.printing-a6 .invoice-paper { width:140mm !important; max-width:none !important; height:auto !important; aspect-ratio:1536 / 987 !important; margin:auto !important; overflow:hidden !important; page:invoiceA6; print-color-adjust:exact !important; -webkit-print-color-adjust:exact !important; }",
" body.printing-a6 .p-2, body.printing-a6 .sm\\:p-4 { padding:0 !important; background:#fff !important; }",
"}"
].join('\n');
write('src/index.css',css);

let readme=read('README.md');
readme=readme.replace('سعر 500','سعر 800');
readme=readme.replace(/# أضف GEMINI_API_KEY[^\n]*\n/,'');
readme=readme.replace(/- دعم `VITE_OCR_API_BASE_URL`[^\n]*\n/,'');
readme=readme.replace(/ملاحظة: هذه التعديلات المصدرية لم تحصل[\s\S]*?لا يعادل فحص الأنواع أو اختبار التطبيق\.\n/,'');
readme += '\n\n## ملاحظات التشغيل الحالية\n- سعر وحدة المياه الافتراضي 800 ريال يمني وقابل للتعديل من الإعدادات.\n- تُرحّل التعرفة الافتراضية القديمة من 500 إلى 800 مرة واحدة فقط؛ وبعد ذلك تبقى التعرفة التي يحددها المالك كما هي.\n- لا توجد رسوم اشتراك شهري في النسخة الحالية.\n- التعرف على القراءة يعمل محلياً على Android عبر ML Kit؛ والويب يتيح الإدخال اليدوي.\n- راجع القراءة المستخرجة ورقم العداد قبل الحفظ.\n- الطباعة المستهدفة A6 أفقي، ويلزم التحقق من القياس على الطابعة الفعلية.\n';
write('README.md',readme);
write('BUILD_ANDROID_APK.md', [
'# بناء تطبيق أكرم وهاس للمياه على Android',
'',
'> يعتمد البناء الحالي على GitHub Actions في `.github/workflows/build-apk.yml` وينتج APK إصداراً موقعاً عند توفر أسرار التوقيع. إذا لم تتوفر، يستخدم البناء الاحتياطي APK تجريبياً وفق إعدادات سير العمل.',
'',
'## البناء من GitHub Actions',
'1. افتح مستودع المشروع في GitHub ثم تبويب Actions.',
'2. شغّل سير العمل Build Akram Wahas Water APK أو ادفع تحديثاً إلى الفرع المخصص للبناء.',
'3. انتظر نجاح جميع خطوات الفحص والبناء والتحقق من وجود APK.',
'4. نزّل artifact الخاص بإصدار Android من صفحة تشغيل سير العمل.',
'',
'## البناء المحلي',
'المتطلبات: Node.js 22، Java 21، Android SDK 35، وGradle عبر مشروع Capacitor.',
'',
'```bash',
'npm install',
'npm run lint',
'npm test',
'npm run build',
'npx cap sync android',
'```',
'',
'## التعرف على قراءة العداد',
'- على Android يستخدم التطبيق Google ML Kit محلياً، ولا يحتاج إلى Gemini أو خادم OCR خارجي.',
'- في نسخة الويب/PWA يمكن التقاط الصورة ومراجعتها ثم إدخال القراءة يدوياً؛ لا يوجد اتصال OCR خارجي.',
'- يجب مراجعة القراءة المقترحة ومطابقة رقم العداد مع العداد الفعلي قبل الاعتماد.',
'',
'## الطباعة والاختبار الميداني',
'- قالب الفاتورة يستهدف A6 أفقي مع الحفاظ على نسبة صورة النموذج الأصلية.',
'- إعدادات الطباعة تختلف باختلاف المتصفح والطابعة؛ تحقق من المقاس والهوامش والطباعة الملونة على الجهاز المستهدف.',
'- يجب اختبار OCR على صور عدادات حقيقية، والتحقق من القراءة يدوياً قبل اعتمادها.',
'- نجاح البناء الآلي لا يغني عن اختبار تثبيت التطبيق واستخدام الكاميرا والطباعة على هاتف فعلي.',
''
].join('\n'));

const tariffMigration = [
"export function migrateLegacyTariff<T extends {unitPrice: number; tariffMigrationVersion?: number}>(settings: T): T & {tariffMigrationVersion: number} {",
"  if (settings.tariffMigrationVersion === 1) return settings as T & {tariffMigrationVersion: number};",
"  return {...settings, unitPrice: settings.unitPrice === 500 ? 800 : settings.unitPrice, tariffMigrationVersion: 1} as T & {tariffMigrationVersion: number};",
"}"
].join('\n');
write('src/utils/tariff-migration.ts', tariffMigration);
let types = read('src/types.ts');
if (!types.includes('tariffMigrationVersion?: number')) {
  if (!types.includes('  unitPrice: number;')) throw new Error('Settings unitPrice field not found');
  types = types.replace('  unitPrice: number;', '  unitPrice: number;\n  tariffMigrationVersion?: number; // one-time migration marker; preserves future owner-selected tariffs');
  write('src/types.ts', types);
}
let storage = read('src/db/storage.ts');
if (!storage.includes("migrateLegacyTariff")) {
  storage = storage.replace("import {generateId, getNextDocumentSequence, todayDateStr} from '../utils/format';",
    "import {generateId, getNextDocumentSequence, todayDateStr} from '../utils/format';\nimport {migrateLegacyTariff} from '../utils/tariff-migration';");
  const oldMigration = "  // Migrate former default tariff to 800 YER. Historical readings retain their snapshots.\n  if (state.settings.unitPrice === 500) {\n    state = {...state, settings: {...state.settings, unitPrice: 800}};\n    await putStateStores(state, ['settings']);\n  }";
  if (!storage.includes(oldMigration)) throw new Error('Legacy tariff migration block not found');
  storage = storage.replace(oldMigration,
    "  // Apply the legacy default migration once. Later owner-selected tariffs (including 500) remain unchanged.\n  const migratedSettings = migrateLegacyTariff(state.settings);\n  if (migratedSettings !== state.settings) {\n    state = {...state, settings: migratedSettings};\n    await putStateStores(state, ['settings']);\n  }");
  write('src/db/storage.ts', storage);
}
let testFile = read('tests/meter-ocr.test.ts');
if (!testFile.includes('migrateLegacyTariff')) {
  testFile += "\nimport {migrateLegacyTariff} from '../src/utils/tariff-migration';\n" +
    "test('migrates the former default tariff only once', () => { const r=migrateLegacyTariff({unitPrice:500}); assert.equal(r.unitPrice,800); assert.equal(r.tariffMigrationVersion,1); });\n" +
    "test('preserves a later owner-selected tariff of 500', () => { const r=migrateLegacyTariff({unitPrice:500,tariffMigrationVersion:1}); assert.equal(r.unitPrice,500); });\n" +
    "test('preserves non-default tariffs during migration', () => { const r=migrateLegacyTariff({unitPrice:650}); assert.equal(r.unitPrice,650); assert.equal(r.tariffMigrationVersion,1); });";
  write('tests/meter-ocr.test.ts', testFile);
}

let metadata=JSON.parse(read('metadata.json'));
metadata.majorCapabilities=[];
write('metadata.json',JSON.stringify(metadata,null,2)+'\n');
console.log('Applied OCR validation, serial mismatch blocking, A6 print corrections and regression tests.');
