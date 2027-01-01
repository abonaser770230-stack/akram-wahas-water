import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve(process.argv[2]||'.');
function patch(file,before,after,label){
  const p=path.join(root,file); let s=fs.readFileSync(p,'utf8');
  if(s.includes(after)) return;
  if(!s.includes(before)) throw new Error('Missing manager-meter-code patch '+file+': '+label);
  fs.writeFileSync(p,s.replace(before,after));
}
patch('src/types.ts',
  '  meterNumber: string;\n  openingReading: number;',
  '  meterNumber: string;\n  managerMeterCode?: string; // private manager-only identifier; never used for OCR or invoices\n  openingReading: number;',
  'customer private meter code type');
patch('src/components/CustomersView.tsx',
  "  const [meterNumber, setMeterNumber] = useState('');\n  const [openingReading, setOpeningReading] = useState('0');",
  "  const [meterNumber, setMeterNumber] = useState('');\n  const [managerMeterCode, setManagerMeterCode] = useState('');\n  const [openingReading, setOpeningReading] = useState('0');",
  'private code state');
patch('src/components/CustomersView.tsx',
  "    setMeterNumber('');\n    setOpeningReading('0');",
  "    setMeterNumber('');\n    setManagerMeterCode('');\n    setOpeningReading('0');",
  'reset private code on add');
patch('src/components/CustomersView.tsx',
  "    setMeterNumber(c.meterNumber);\n    setOpeningReading(String(c.openingReading ?? 0));",
  "    setMeterNumber(c.meterNumber);\n    setManagerMeterCode(c.managerMeterCode || '');\n    setOpeningReading(String(c.openingReading ?? 0));",
  'load private code on edit');
patch('src/components/CustomersView.tsx',
  '          meterNumber: meterTrim,\n          openingReading: openingNum,',
  '          meterNumber: meterTrim,\n          managerMeterCode: managerMeterCode.trim(),\n          openingReading: openingNum,',
  'save private code');
patch('src/components/CustomersView.tsx',
  '              <div>\n                <label className="block text-sm font-semibold text-slate-700 mb-1">\n                  رقم التلفون',
  '              <div>\n                <label className="block text-sm font-semibold text-slate-700 mb-1">\n                  الرمز الداخلي للعداد (سري للمدير فقط)\n                </label>\n                <input type="text" value={managerMeterCode} onChange={(e) => setManagerMeterCode(e.target.value)} placeholder="رمز داخلي اختياري" className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm font-mono tabular-nums focus:border-[#087E8B] focus:outline-none focus:ring-2 focus:ring-[#087E8B]/15" dir="ltr" autoComplete="off" />\n                <p className="mt-1 text-[11px] text-slate-500">لا يُستخدم في قراءة الكاميرا أو الفواتير؛ رقم العداد الخارجي يبقى هو المعتمد للتعرف الضوئي.</p>\n              </div>\n\n              <div>\n                <label className="block text-sm font-semibold text-slate-700 mb-1">\n                  رقم التلفون',
  'private code form field');
console.log('Manager-only meter code patch applied.');
