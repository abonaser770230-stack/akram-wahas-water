import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.argv[2] || '.');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const write = (file, value) => fs.writeFileSync(path.join(root, file), value);
function replaceOnce(source, before, after, label) {
  if (source.includes(after)) return source;
  const first = source.indexOf(before);
  if (first < 0 || source.indexOf(before, first + before.length) >= 0) {
    throw new Error(\`Expected one exact match for \${label}; refusing an unsafe partial patch.\`);
  }
  return source.slice(0, first) + after + source.slice(first + before.length);
}

const addPath = 'src/components/AddReadingView.tsx';
let add = read(addPath);
add = replaceOnce(add,
  '    meterPhotoDataUrl?: string;\n  })',
  '    meterPhotoDataUrl?: string;\n    meterPhotoRecordedAt?: string;\n  })',
  'save callback timestamp type');
add = replaceOnce(add,
  '  const [meterPhotoDataUrl, setMeterPhotoDataUrl] = useState<string | null>(null);',
  '  const [meterPhotoDataUrl, setMeterPhotoDataUrl] = useState<string | null>(null);\n  const [meterPhotoRecordedAt, setMeterPhotoRecordedAt] = useState<string | null>(null);',
  'reading form timestamp state');
add = replaceOnce(add,
  '        meterPhotoDataUrl: meterPhotoDataUrl || undefined,',
  '        meterPhotoDataUrl: meterPhotoDataUrl || undefined,\n        meterPhotoRecordedAt: meterPhotoDataUrl ? (meterPhotoRecordedAt || undefined) : undefined,',
  'save timestamp payload');
add = add.replace(/(setMeterPhotoDataUrl\(null\);)(?!\s*setMeterPhotoRecordedAt\(null\);)/g, '$1\n      setMeterPhotoRecordedAt(null);');
add = replaceOnce(add,
  'onAcceptReading={(val, photoDataUrl) => {\n            setNewReadingInput(val);\n            setMeterPhotoDataUrl(photoDataUrl);',
  'onAcceptReading={(val, photoDataUrl, photoRecordedAt) => {\n            setNewReadingInput(val);\n            setMeterPhotoDataUrl(photoDataUrl);\n            setMeterPhotoRecordedAt(photoRecordedAt);',
  'scanner to reading form timestamp handoff');
add = replaceOnce(add,
  '<span className="text-xs font-semibold text-emerald-800">ستُحفظ صورة العداد مع القراءة عند تأكيد الحفظ</span>',
  '<span className="text-xs font-semibold text-emerald-800">ستُحفظ صورة العداد مع القراءة عند تأكيد الحفظ{meterPhotoRecordedAt ? \` · وقت تسجيل الصورة: \${new Date(meterPhotoRecordedAt).toLocaleString(\'ar-YE\')}\` : \'\'}</span>',
  'evidence timestamp display');
write(addPath, add);

const appPath = 'src/App.tsx';
let app = read(appPath);
app = replaceOnce(app,
  '      meterPhotoDataUrl?: string;\n    }): Promise<{ok: boolean; error?: string; reading?: Reading}> => {\n      const {customer, month, newReading, paidNow, note, meterPhotoDataUrl} = params;',
  '      meterPhotoDataUrl?: string;\n      meterPhotoRecordedAt?: string;\n    }): Promise<{ok: boolean; error?: string; reading?: Reading}> => {\n      const {customer, month, newReading, paidNow, note, meterPhotoDataUrl, meterPhotoRecordedAt} = params;',
  'app save timestamp parameter');
app = replaceOnce(app,
  '        ...(meterPhotoDataUrl ? {meterPhotoDataUrl} : {}),',
  '        ...(meterPhotoDataUrl ? {meterPhotoDataUrl, ...(meterPhotoRecordedAt ? {meterPhotoRecordedAt} : {})} : {}),',
  'reading evidence timestamp persistence');
write(appPath, app);

const typesPath = 'src/types.ts';
let types = read(typesPath);
types = replaceOnce(types,
  '  meterPhotoDataUrl?: string; // compressed evidence photo captured with this reading',
  '  meterPhotoDataUrl?: string; // compressed evidence photo captured with this reading\n  meterPhotoRecordedAt?: string; // local ISO timestamp when the photo was captured or attached',
  'reading evidence timestamp type');
write(typesPath, types);

console.log('Meter photo timestamp propagation applied.');
