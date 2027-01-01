import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(process.argv[2] || '.');
const read = p => fs.readFileSync(path.join(root,p),'utf8');
const write = (p,s) => fs.writeFileSync(path.join(root,p),s);

const utility = String.raw\`export interface MeterOcrParseResult {
  reading: string | null;
  meterMatched: boolean;
  meterMismatch: boolean;
  confidence: 'high' | 'medium' | 'low';
  note: string;
  rawText: string;
}

const normalizeDigits = (value: string) =>
  value.replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));

const digitsOnly = (value: string) => normalizeDigits(value).replace(/\\D/g, '');

export function parseMeterOcrText(rawText: string, expectedMeter: string, previousReading: number): MeterOcrParseResult {
  const expected = digitsOnly(expectedMeter);
  const lines = normalizeDigits(rawText).split(/\\r?\\n/).map(line => line.trim()).filter(Boolean);
  const rows = lines.map(line => ({
    line,
    tokens: (line.match(/\\d+(?:[.,]\\d+)?/g) || []).map(token => token.replace(',', '.')),
    isSerialLine: /(?:رقم\\s*(?:العداد)?|عداد|meter\\s*(?:no|number)?|serial|s\\/n)/i.test(line),
  }));
  const meterMatched = Boolean(expected && rows.some(row => row.tokens.some(token => digitsOnly(token) === expected)));
  const serialCandidates = rows.filter(row => row.isSerialLine).flatMap(row => row.tokens.map(digitsOnly)).filter(Boolean);
  const meterMismatch = Boolean(expected && !meterMatched && serialCandidates.some(candidate => candidate.length >= Math.max(2, expected.length - 1) && candidate.length <= expected.length + 1));

  const candidates = rows.flatMap(row => row.isSerialLine ? [] : row.tokens)
    .filter(token => digitsOnly(token) !== expected)
    .map(token => ({ token, numeric: Number(token), length: digitsOnly(token).length }))
    .filter(item => Number.isFinite(item.numeric) && item.length >= 1 && item.length <= 10 && item.numeric >= 0);

  const previous = Number.isFinite(previousReading) ? Math.max(0, previousReading) : 0;
  const plausible = candidates.filter(item => item.numeric >= previous);
  const pool = plausible.length ? plausible : (previous === 0 ? candidates : []);
  pool.sort((a,b) => {
    const previousLength = digitsOnly(String(previous)).length;
    const lengthDelta = Math.abs(a.length - previousLength) - Math.abs(b.length - previousLength);
    if (lengthDelta) return lengthDelta;
    return a.numeric - b.numeric;
  });
  const reading = meterMismatch ? null : (pool[0]?.token || null);
  const confidence = reading && meterMatched ? 'high' : reading ? 'low' : 'low';
  let note = 'راجع الرقم المقترح يدوياً وقارنه بشاشة العداد قبل الاعتماد.';
  if (meterMatched) note = 'تم العثور على رقم العداد المسجل. القراءة المقترحة تحتاج مراجعتك قبل الاعتماد.';
  if (meterMismatch) note = 'يبدو أن الصورة تحمل رقماً تسلسلياً مختلفاً عن العداد المحدد. أعد التصوير للعداد الصحيح.';
  if (!reading && !meterMismatch) note = 'لم تُستخرج قراءة متوافقة بوضوح مع القراءة السابقة. أدخلها يدوياً بعد التحقق.';
  return { reading, meterMatched, meterMismatch, confidence, note, rawText };
}
\`;

const utilityPath = 'src/utils/meter-ocr.ts';
write(utilityPath, utility);

const test = String.raw\`import test from 'node:test';
import assert from 'node:assert/strict';
import {parseMeterOcrText} from '../src/utils/meter-ocr';

test('normalizes Arabic digits and matches the registered meter number', () => {
  const result = parseMeterOcrText('رقم العداد: ١٢٣٤\\nالقراءة: ١٥٦٧', '1234', 1200);
  assert.equal(result.meterMatched, true);
  assert.equal(result.meterMismatch, false);
  assert.equal(result.reading, '١٥٦٧');
});

test('does not suggest a lower reading than the previous reading', () => {
  const result = parseMeterOcrText('القراءة\\n120\\n150', '9999', 130);
  assert.equal(result.reading, '150');
});

test('flags a clearly labelled different meter serial', () => {
  const result = parseMeterOcrText('رقم العداد: 7788\\nالقراءة: 450', '1234', 400);
  assert.equal(result.meterMismatch, true);
  assert.equal(result.reading, null);
});

test('does not treat the registered meter serial as the reading', () => {
  const result = parseMeterOcrText('1234\\nقراءة العداد\\n1400', '1234', 1300);
  assert.equal(result.reading, '1400');
});
\`;
write('tests/meter-ocr.test.ts', test);

const scannerPath = 'src/components/MeterCameraScanner.tsx';
let scanner = read(scannerPath);
if (!scanner.includes("from '../utils/meter-ocr'")) {
  scanner = scanner.replace("import {formatNumber} from '../utils/format';", "import {formatNumber} from '../utils/format';\\nimport {parseMeterOcrText} from '../utils/meter-ocr';");
}
const start = scanner.indexOf('interface OcrResult');
const end = scanner.indexOf('\\n\\nexport const MeterCameraScanner', start);
if (start < 0 || end < 0) throw new Error('Could not locate OCR result/parser block');
scanner = scanner.slice(0,start) + \`type OcrResult = ReturnType<typeof parseMeterOcrText>;
type Stage = 'camera'|'review';

const digits = (s: string) => s.replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
\` + scanner.slice(end);
scanner = scanner.replace("const parsed=parseText(found.text||'',meterNumber);setResult(parsed);", "const parsed=parseMeterOcrText(found.text||'',meterNumber,oldReading);setResult(parsed);setMismatch(parsed.meterMismatch);");
scanner = scanner.replace("if(parsed.reading){setValue(parsed.reading);if(!parsed.meterNumber)setError('لم يتأكد الرقم التسلسلي. افحص رقم العداد بنفسك قبل اعتماد القراءة.');}", "if(parsed.reading){setValue(parsed.reading);if(!parsed.meterMatched)setError('لم يتأكد رقم العداد؛ راجع الصورة ورقم العداد يدوياً قبل الاعتماد.');}");
scanner = scanner.replace("{result.confidence==='high'?'وضوح عالٍ':result.confidence==='medium'?'وضوح متوسط — تحقق':'وضوح منخفض'}", "{result.meterMismatch?'رقم عداد غير مطابق':result.meterMatched?'تمت مطابقة رقم العداد':'قراءة مقترحة — تحقق يدوياً'}");
scanner = scanner.replace("{error&&<div className=", "{mismatch&&<div className=\\"rounded-xl bg-red-50 border border-red-200 p-3 text-red-800 text-xs font-bold\\">تم إيقاف اعتماد القراءة لأن رقم العداد الظاهر لا يطابق العداد المحدد.</div>}\\n          {error&&<div className=");
write(scannerPath, scanner);

const cssPath = 'src/index.css';
let css = read(cssPath);
css += String.raw\`

/* Invoice print correction: A6 landscape, preserving the supplied paper artwork ratio. */
@page invoiceA6 {
  size: 148mm 105mm;
  margin: 0;
}
.invoice-paper {
  page: invoiceA6;
  print-color-adjust: exact;
  -webkit-print-color-adjust: exact;
}
@media print {
  body.printing-a6 {
    width: auto !important;
    min-width: 0 !important;
    margin: 0 !important;
    padding: 0 !important;
  }
  body.printing-a6 .print-only-root {
    width: 100% !important;
    max-width: none !important;
    margin: 0 !important;
    padding: 0 !important;
    border: 0 !important;
    border-radius: 0 !important;
    box-shadow: none !important;
    overflow: visible !important;
    background: #fff !important;
  }
  body.printing-a6 .invoice-paper {
    width: 140mm !important;
    max-width: none !important;
    height: auto !important;
    aspect-ratio: 1536 / 987 !important;
    margin: auto !important;
    overflow: hidden !important;
    page: invoiceA6;
    print-color-adjust: exact !important;
    -webkit-print-color-adjust: exact !important;
  }
  body.printing-a6 .p-2,
  body.printing-a6 .sm\\\\:p-4 {
    padding: 0 !important;
    background: #fff !important;
  }
}
\`;
write(cssPath, css);

const readmePath = 'README.md';
let readme = read(readmePath);
readme = readme.replace(/500\\s*ريال/g, '800 ريال');
readme = readme.replace(/Gemini[^\\n]*OCR[^\\n]*/gi, 'التعرف على قراءة العداد محلياً على Android باستخدام Google ML Kit، دون إرسال الصور إلى خادم OCR خارجي.');
readme = readme.replace(/GEMINI_API_KEY[^\\n]*/g, 'لا يحتاج التعرف المحلي على قراءة العداد إلى GEMINI_API_KEY.');
readme += \`

## ملاحظات التشغيل الحالية
- سعر وحدة المياه الافتراضي: 800 ريال يمني، ويمكن تعديله من إعدادات التطبيق.
- لا توجد رسوم اشتراك شهري مضافة في النسخة الحالية.
- التعرف الآلي على قراءة العداد يعمل محلياً داخل تطبيق Android عبر ML Kit؛ أما الويب فيتيح إدخال القراءة يدوياً بعد مراجعة الصورة.
- لا تُرسل صور العدادات إلى خدمة OCR خارجية.
- يجب مراجعة القراءة المستخرجة ومقارنتها بشاشة العداد قبل حفظها.
- الفاتورة تعتمد صورة النموذج الورقي المرفقة، والطباعة المستهدفة A6 أفقي. يجب التحقق من القياس النهائي على الطابعة الفعلية.
\`;
write(readmePath, readme);

console.log('Applied OCR candidate validation, mismatch blocking, A6 landscape print rules, OCR regression tests, and current README notes.');
