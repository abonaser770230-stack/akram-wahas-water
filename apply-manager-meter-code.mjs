import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve(process.argv[2]||'.');
const dialog=path.resolve('src/components/MeterTransferModal.tsx');
if(fs.existsSync(dialog)) fs.copyFileSync(dialog,path.join(root,'src/components/MeterTransferModal.tsx'));
function patch(file,before,after,label){const p=path.join(root,file);const s=fs.readFileSync(p,'utf8');if(s.includes(after))return;if(!s.includes(before))throw new Error('Missing meter-transfer patch '+file+': '+label);fs.writeFileSync(p,s.replace(before,after));}

patch('src/types.ts',
'  meterNumber: string;\n  openingReading: number;',
'  meterNumber: string;\n  managerMeterCode?: string; // private manager-only identifier; never used for OCR or invoices\n  meterAssigned?: boolean;\n  meterTransferredAt?: string;\n  meterTransfer?: {id: string; fromCustomerId: string; toCustomerId: string; transferredAt: string; meterNumber: string; closingReading: number; openingReading: number; previousBalance: number; note: string};\n  openingReading: number;',
'manager code and ownership metadata');
patch('src/components/CustomersView.tsx',
"  const [meterNumber, setMeterNumber] = useState('');\n  const [openingReading, setOpeningReading] = useState('0');",
"  const [meterNumber, setMeterNumber] = useState('');\n  const [managerMeterCode, setManagerMeterCode] = useState('');\n  const [openingReading, setOpeningReading] = useState('0');",
'manager code state');
patch('src/components/CustomersView.tsx',
"    setMeterNumber('');\n    setOpeningReading('0');",
"    setMeterNumber('');\n    setManagerMeterCode('');\n    setOpeningReading('0');",
'reset manager code');
patch('src/components/CustomersView.tsx',
"    setMeterNumber(c.meterNumber);\n    setOpeningReading(String(c.openingReading ?? 0));",
"    setMeterNumber(c.meterNumber);\n    setManagerMeterCode(c.managerMeterCode || '');\n    setOpeningReading(String(c.openingReading ?? 0));",
'load manager code');
patch('src/components/CustomersView.tsx',
'          meterNumber: meterTrim,\n          openingReading: openingNum,',
'          meterNumber: meterTrim,\n          managerMeterCode: managerMeterCode.trim(),\n          openingReading: openingNum,',
'save manager code');
patch('src/components/CustomersView.tsx',
'              <div>\n                <label className="block text-sm font-semibold text-slate-700 mb-1">\n                  رقم التلفون',
'              <div>\n                <label className="block text-sm font-semibold text-slate-700 mb-1">\n                  الرمز الداخلي للعداد (سري للمدير فقط)\n                </label>\n                <input type="text" value={managerMeterCode} onChange={(e) => setManagerMeterCode(e.target.value)} placeholder="رمز داخلي اختياري" className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm font-mono tabular-nums focus:border-[#087E8B] focus:outline-none focus:ring-2 focus:ring-[#087E8B]/15" dir="ltr" autoComplete="off" />\n                <p className="mt-1 text-[11px] text-slate-500">لا يُستخدم في قراءة الكاميرا أو الفواتير؛ رقم العداد الخارجي يبقى هو المعتمد للتعرف الضوئي.</p>\n              </div>\n\n              <div>\n                <label className="block text-sm font-semibold text-slate-700 mb-1">\n                  رقم التلفون',
'manager code form field');


const helper=[
"import type {Customer} from '../types';",
"export function mergeCustomerEditPreservingMeterOwnership(existing: Customer, updates: Omit<Customer, 'id' | 'createdAt'>): Customer {",
" const transferred = existing.meterAssigned === false;",
" return {...existing, ...updates, meterNumber: transferred ? existing.meterNumber : updates.meterNumber, managerMeterCode: transferred ? undefined : updates.managerMeterCode, openingReading: transferred ? existing.openingReading : updates.openingReading, openingBalance: transferred ? existing.openingBalance : updates.openingBalance, meterAssigned: existing.meterAssigned, meterTransferredAt: existing.meterTransferredAt, meterTransfer: existing.meterTransfer};",
"}",""
].join('\n');
const helperPath=path.join(root,'src/db/meter-transfer.ts');if(!fs.existsSync(helperPath))fs.writeFileSync(helperPath,helper);

const appPath = path.join(root, 'src/App.tsx');
let appSource = fs.readFileSync(appPath, 'utf8');
if (!appSource.includes("import {mergeCustomerEditPreservingMeterOwnership} from './db/meter-transfer';")) {
  const match = appSource.match(/^import \{([^}]+)\} from ['"]\.\/db\/accounting['"];?$/m);
  if (!match) throw new Error('Missing accounting import in src/App.tsx');
  const names = match[1].split(',').map((name) => name.trim()).filter(Boolean);
  for (const required of ['getCustomerBalance', 'getPreviousReading', 'voidReadingAndLinkedPayments']) {
    if (!names.includes(required)) names.push(required);
  }
  const nextImport = "import {" + names.join(', ') + "} from './db/accounting';";
  appSource = appSource.replace(match[0], nextImport + "\nimport {mergeCustomerEditPreservingMeterOwnership} from './db/meter-transfer';");
  fs.writeFileSync(appPath, appSource);
}
patch('src/App.tsx',
"c.id === editingId ? {...c, ...data, meterNumber: meterTrim} : c",
"c.id === editingId ? mergeCustomerEditPreservingMeterOwnership(c, {...data, meterNumber: meterTrim}) : c",
'preserve former owner record when editing');

patch('src/db/storage.ts','const DB_VERSION = 1;','const DB_VERSION = 2;','database version');
patch('src/db/storage.ts',
"        if (!db.objectStoreNames.contains('customers')) {\n          const store = db.createObjectStore('customers', {keyPath: 'id'});\n          store.createIndex('meterNumber', 'meterNumber', {unique: true});\n        }",
"        if (!db.objectStoreNames.contains('customers')) {\n          const store = db.createObjectStore('customers', {keyPath: 'id'});\n          store.createIndex('meterNumber', 'meterNumber', {unique: false});\n        } else {\n          const store = request.transaction!.objectStore('customers');\n          if (store.indexNames.contains('meterNumber') && store.index('meterNumber').unique) store.deleteIndex('meterNumber');\n          if (!store.indexNames.contains('meterNumber')) store.createIndex('meterNumber', 'meterNumber', {unique: false});\n        }",
'non-unique meter index');
patch('src/db/storage.ts',
"          const store = request.transaction.objectStore('customers');",
"          const upgradeTransaction = request.transaction;\\n          if (!upgradeTransaction) throw new Error('IndexedDB upgrade transaction is unavailable');\\n          const store = upgradeTransaction.objectStore('customers');",
'guard nullable IndexedDB upgrade transaction');
patch('src/db/storage.ts',
'    customerMapById.set(c.id, c);\n    customerIdByMeter.set(c.meterNumber.trim(), c.id);',
'    customerMapById.set(c.id, c);\n    if (c.meterAssigned !== false) customerIdByMeter.set(c.meterNumber.trim(), c.id);',
'current active meter import map');
patch('src/db/storage.ts',
'    const existingByMeter = customerIdByMeter.get(meterKey);',
'    const existingByMeter = ic.meterAssigned === false ? undefined : customerIdByMeter.get(meterKey);',
'incoming historical owner import');
patch('src/db/storage.ts',
'    customerMapById.set(ic.id, ic);\n    customerIdByMeter.set(meterKey, ic.id);',
'    customerMapById.set(ic.id, ic);\n    if (ic.meterAssigned !== false) customerIdByMeter.set(meterKey, ic.id);',
'active imported meter map');

patch('src/App.tsx',
"      const duplicate = state.customers.some(\n        (c) => c.id !== editingId && c.meterNumber.trim() === meterTrim\n      );",
"      const editingCustomer = editingId ? state.customers.find((c) => c.id === editingId) : undefined;\n      const duplicate = state.customers.some(\n        (c) => c.id !== editingId && c.meterAssigned !== false && c.meterNumber.trim() === meterTrim && meterTrim !== editingCustomer?.meterNumber.trim()\n      );",
'active meter uniqueness');
patch('src/App.tsx',
"      const {customer, month, newReading, paidNow, note, meterPhotoDataUrl} = params;\n      const preview = calculateReadingPreview({",
"      const {customer, month, newReading, paidNow, note, meterPhotoDataUrl} = params;\n      const currentOwner = state.customers.find((item) => item.id === customer.id);\n      if (!currentOwner || currentOwner.meterAssigned === false || currentOwner.archivedAt) return {ok: false, error: 'هذا العداد لم يعد مرتبطاً بهذا المشترك؛ اختر المالك الحالي للعداد'};\n      const preview = calculateReadingPreview({",
'block readings for former owner');

const transfer=[
"  const handleTransferMeter = useCallback(",
"    async (params: {oldCustomerId: string; fullName: string; phone: string; address: string; openingReading: number; note: string}): Promise<{ok: boolean; error?: string}> => {",
"      const oldCustomer = state.customers.find((c) => c.id === params.oldCustomerId);",
"      if (!oldCustomer || oldCustomer.meterAssigned === false || oldCustomer.archivedAt) return {ok: false, error: 'المشترك الحالي غير صالح أو أن العداد منقول مسبقاً'};",
"      const name = params.fullName.trim();",
"      if (!name) return {ok: false, error: 'أدخل اسم المالك الجديد'};",
"      if (!Number.isFinite(params.openingReading) || params.openingReading < 0) return {ok: false, error: 'القراءة الافتتاحية غير صحيحة'};",
"      const meterNumber = oldCustomer.meterNumber.trim();",
"      if (!meterNumber) return {ok: false, error: 'رقم العداد الحالي غير صالح'};",
"      const now = new Date().toISOString();",
"      const closingReading = getPreviousReading(oldCustomer, state.readings);",
"      const previousBalance = getCustomerBalance(state.readings, state.payments, oldCustomer.id, oldCustomer.openingBalance || 0);",
"      const transfer = {id: generateId('transfer'), fromCustomerId: oldCustomer.id, toCustomerId: generateId('cust'), transferredAt: now, meterNumber, closingReading, openingReading: params.openingReading, previousBalance, note: params.note.trim()};",
"      const nextOld: Customer = {...oldCustomer, status: 'stopped', meterAssigned: false, meterTransferredAt: now, managerMeterCode: undefined, meterTransfer: transfer, meterHistory: [...(oldCustomer.meterHistory || []), {meterNumber, startReading: oldCustomer.openingReading || 0, endReading: closingReading, installedAt: oldCustomer.meterResetAt || oldCustomer.createdAt, removedAt: now, note: params.note.trim() || 'نقل ملكية العداد'}], note: oldCustomer.note ? oldCustomer.note + ' | تم نقل العداد بتاريخ ' + now : 'تم نقل العداد بتاريخ ' + now};",
"      const newCustomer: Customer = {id: transfer.toCustomerId, fullName: name, phone: params.phone.trim(), address: params.address.trim(), meterNumber, managerMeterCode: oldCustomer.managerMeterCode, meterAssigned: true, meterTransferredAt: now, meterTransfer: transfer, openingReading: params.openingReading, openingBalance: 0, status: 'active', createdAt: now, note: params.note.trim() ? 'استلام عداد من مشترك سابق: ' + params.note.trim() : 'استلام عداد من مشترك سابق'};",
"      const nextCustomers = state.customers.map((c) => c.id === oldCustomer.id ? nextOld : c).concat(newCustomer);",
"      const nextState: AppDatabaseState = {...state, customers: nextCustomers};",
"      await putStateStores(nextState, ['customers']);",
"      setState(nextState);",
"      notify('تم نقل العداد. بقي رصيد المشترك السابق في حسابه وبدأ حساب المالك الجديد مستقلاً.', 'success');",
"      return {ok: true};",
"    },",
"    [notify, state]",
"  );",
""
].join('\n');
patch('src/App.tsx','  const handleConfirmReplaceMeter = useCallback(',transfer+'  const handleConfirmReplaceMeter = useCallback(','transfer operation');
patch('src/App.tsx',"          c.meterNumber.trim() === params.newMeterNumber.trim()","          c.meterAssigned !== false && c.meterNumber.trim() === params.newMeterNumber.trim()",'replace meter uniqueness');
patch('src/components/ReplaceMeterModal.tsx',
"    if (state.customers.some((c) => c.id !== customer.id && c.meterNumber.trim() === meterTrim)) {",
"    if (state.customers.some((c) => c.id !== customer.id && c.meterAssigned !== false && c.meterNumber.trim() === meterTrim)) {",
'replace modal uniqueness');

patch('src/components/CustomersView.tsx','  onOpenReplaceMeter: (customer: Customer) => void;\n}','  onOpenReplaceMeter: (customer: Customer) => void;\n  onTransferMeter: (customer: Customer) => void;\n}','transfer prop');
patch('src/components/CustomersView.tsx','  onOpenReplaceMeter,\n}) => {','  onOpenReplaceMeter,\n  onTransferMeter,\n}) => {','transfer callback');
patch('src/components/CustomersView.tsx',
"    const meterExists = state.customers.some(\n      (c) => c.id !== editingCustomer?.id && c.meterNumber.trim() === meterTrim\n    );",
"    const meterExists = state.customers.some(\n      (c) => c.id !== editingCustomer?.id && c.meterAssigned !== false && c.meterNumber.trim() === meterTrim && meterTrim !== editingCustomer?.meterNumber.trim()\n    );",
'active meter form validation');
patch('src/components/CustomersView.tsx',
'                    {!isArchived && <button\n                      type="button"\n                      onClick={() => onAddReadingForCustomer(c.id)}',
'                    {!isArchived && c.meterAssigned !== false && <button\n                      type="button"\n                      onClick={() => onAddReadingForCustomer(c.id)}',
'hide old owner reading action');
patch('src/components/CustomersView.tsx',
'                      <button\n                        type="button"\n                        onClick={() => onOpenReplaceMeter(c)}',
'                      {c.meterAssigned !== false && <button\n                        type="button"\n                        onClick={() => onTransferMeter(c)}\n                        title="نقل العداد إلى مالك جديد"\n                        aria-label="نقل العداد إلى مالك جديد"\n                        className="min-h-[38px] rounded-lg border border-amber-200 bg-amber-50 px-3 text-xs font-semibold text-amber-800 hover:bg-amber-100"\n                      >نقل العداد</button>}\n                      {c.meterAssigned !== false && <button\n                        type="button"\n                        onClick={() => onOpenReplaceMeter(c)}',
'transfer action');
patch('src/components/CustomersView.tsx',
'                        <RefreshCw className="h-4 w-4" />\n                      </button>',
'                        <RefreshCw className="h-4 w-4" />\n                      </button>}',
'conditional replace action');
const customerViewPath = path.join(root, 'src/components/CustomersView.tsx');
let customerViewSource = fs.readFileSync(customerViewPath, 'utf8');
customerViewSource = customerViewSource.replace(/onClick=\{\(\) => onOpenReplaceMeter\(c\)(?!\})/g, 'onClick={() => onOpenReplaceMeter(c)}');
fs.writeFileSync(customerViewPath, customerViewSource);
patch('src/components/AddReadingView.tsx',
'    const list = state.customers.filter((c) => {\n      if (!q) return true;',
'    const list = state.customers.filter((c) => {\n      if (c.meterAssigned === false || c.archivedAt) return false;\n      if (!q) return true;',
'only active meter owners in reading picker');
patch('src/components/StatementModal.tsx',
'              <button\n                type="button"\n                onClick={() => onOpenReplaceMeter(customer)}\n                className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"\n              >\n                <RefreshCw className="h-3.5 w-3.5" />\n                <span>استبدال عداد</span>\n              </button>',
'              {customer.meterAssigned !== false && <button\n                type="button"\n                onClick={() => onOpenReplaceMeter(customer)}\n                className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"\n              >\n                <RefreshCw className="h-3.5 w-3.5" />\n                <span>استبدال عداد</span>\n              </button>}',
'hide former owner replace button');

patch('src/App.tsx',
"import {ReplaceMeterModal} from './components/ReplaceMeterModal';",
"import {ReplaceMeterModal} from './components/ReplaceMeterModal';\nimport {MeterTransferModal} from './components/MeterTransferModal';",
'transfer modal import');
patch('src/App.tsx',
'  const [replaceMeterCustomer, setReplaceMeterCustomer] = useState<Customer | null>(null);',
'  const [replaceMeterCustomer, setReplaceMeterCustomer] = useState<Customer | null>(null);\n  const [transferMeterCustomer, setTransferMeterCustomer] = useState<Customer | null>(null);',
'transfer modal state');
patch('src/App.tsx',
'            onOpenReplaceMeter={(c) => setReplaceMeterCustomer(c)}\n          />',
'            onOpenReplaceMeter={(c) => setReplaceMeterCustomer(c)}\n            onTransferMeter={(c) => setTransferMeterCustomer(c)}\n          />',
'transfer callback');
patch('src/App.tsx',
'      <MonthlyReportModal\n        open={monthlyReportOpen}',
'      <MeterTransferModal open={Boolean(transferMeterCustomer)} customer={transferMeterCustomer} onClose={() => setTransferMeterCustomer(null)} onConfirm={handleTransferMeter} />\n\n      <MonthlyReportModal\n        open={monthlyReportOpen}',
'render transfer modal');

const testSource=[
"import test from 'node:test';",
"import assert from 'node:assert/strict';",
"import type {Customer} from '../src/types';",
"import {mergeCustomerEditPreservingMeterOwnership} from '../src/db/meter-transfer';",
"const old: Customer = {id:'old',fullName:'السابق',phone:'',address:'',meterNumber:'M1',openingReading:100,openingBalance:45000,status:'stopped',createdAt:'2026-01-01',note:'',meterAssigned:false,meterTransferredAt:'2027-01-01',meterTransfer:{id:'t1',fromCustomerId:'old',toCustomerId:'new',transferredAt:'2027-01-01',meterNumber:'M1',closingReading:150,openingReading:20,previousBalance:45000,note:''}};",
"test('former owner edits cannot change meter, opening reading or transfer history',()=>{const next=mergeCustomerEditPreservingMeterOwnership(old,{fullName:'اسم جديد',phone:'777',address:'',meterNumber:'M2',openingReading:999,openingBalance:45000,status:'active',note:'',managerMeterCode:'LEAK'});assert.equal(next.fullName,'اسم جديد');assert.equal(next.meterNumber,'M1');assert.equal(next.openingReading,100);assert.equal(next.openingBalance,45000);assert.equal(next.meterAssigned,false);assert.equal(next.managerMeterCode,undefined);assert.equal(next.meterTransfer?.id,'t1');});",
""
].join('\n');
const testPath=path.join(root,'tests/meter-transfer.test.ts');if(!fs.existsSync(testPath))fs.writeFileSync(testPath,testSource);
console.log('Meter ownership transfer patch applied.');
