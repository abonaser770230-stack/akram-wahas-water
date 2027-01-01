import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve(process.argv[2]||'.');
const dialogSource=path.resolve('src/components/MeterTransferModal.tsx');
if(fs.existsSync(dialogSource)) fs.copyFileSync(dialogSource,path.join(root,'src/components/MeterTransferModal.tsx'));
function patch(file,before,after,label){const p=path.join(root,file);let s=fs.readFileSync(p,'utf8');if(s.includes(after))return;if(!s.includes(before))throw new Error('Missing meter-transfer patch '+file+': '+label);fs.writeFileSync(p,s.replace(before,after));}
patch('src/types.ts','  meterNumber: string;\n  openingReading: number;','  meterNumber: string;\n  managerMeterCode?: string; // private manager-only identifier; never used for OCR or invoices\n  openingReading: number;','manager-only meter code');
patch('src/components/CustomersView.tsx',"  const [meterNumber, setMeterNumber] = useState('');\n  const [openingReading, setOpeningReading] = useState('0');","  const [meterNumber, setMeterNumber] = useState('');\n  const [managerMeterCode, setManagerMeterCode] = useState('');\n  const [openingReading, setOpeningReading] = useState('0');",'manager code state');
patch('src/components/CustomersView.tsx',"    setMeterNumber('');\n    setOpeningReading('0');","    setMeterNumber('');\n    setManagerMeterCode('');\n    setOpeningReading('0');",'manager code reset');
patch('src/components/CustomersView.tsx',"    setMeterNumber(c.meterNumber);\n    setOpeningReading(String(c.openingReading ?? 0));","    setMeterNumber(c.meterNumber);\n    setManagerMeterCode(c.managerMeterCode || '');\n    setOpeningReading(String(c.openingReading ?? 0));",'manager code load');
patch('src/components/CustomersView.tsx",'          meterNumber: meterTrim,\n          openingReading: openingNum,','          meterNumber: meterTrim,\n          managerMeterCode: managerMeterCode.trim(),\n          openingReading: openingNum,','manager code save');

patch('src/types.ts','  managerMeterCode?: string; // private manager-only identifier; never used for OCR or invoices\n  openingReading: number;','  managerMeterCode?: string; // private manager-only identifier; never used for OCR or invoices\n  meterAssigned?: boolean; // false means this meter is historical only for this customer\n  meterTransferredAt?: string;\n  meterTransfer?: {id: string; fromCustomerId: string; toCustomerId: string; transferredAt: string; meterNumber: string; closingReading: number; openingReading: number; previousBalance: number; note: string};\n  openingReading: number;','transfer metadata');
patch('src/db/storage.ts','const DB_VERSION = 1;','const DB_VERSION = 2;','database version');
patch('src/db/storage.ts',"        if (!db.objectStoreNames.contains('customers')) {\n          const store = db.createObjectStore('customers', {keyPath: 'id'});\n          store.createIndex('meterNumber', 'meterNumber', {unique: true});\n        }","        if (!db.objectStoreNames.contains('customers')) {\n          const store = db.createObjectStore('customers', {keyPath: 'id'});\n          store.createIndex('meterNumber', 'meterNumber', {unique: false});\n        } else {\n          const store = request.transaction.objectStore('customers');\n          if (store.indexNames.contains('meterNumber') && store.index('meterNumber').unique) store.deleteIndex('meterNumber');\n          if (!store.indexNames.contains('meterNumber')) store.createIndex('meterNumber', 'meterNumber', {unique: false});\n        }",'allow duplicate historical meter identifiers');

patch('src/App.tsx',"import {calculateReadingPreview, getPreviousReading, voidReadingAndLinkedPayments} from './db/accounting';","import {calculateReadingPreview, getCustomerBalance, getPreviousReading, voidReadingAndLinkedPayments} from './db/accounting';",'balance helper');
patch('src/App.tsx',"(c) => c.id !== editingId && c.meterNumber.trim() === meterTrim","(c) => c.id !== editingId && c.meterAssigned !== false && c.meterNumber.trim() === meterTrim",'active meter uniqueness');
patch('src/App.tsx',"      const duplicate = state.customers.some(\n        (c) => c.id !== editingId && c.meterAssigned !== false && c.meterNumber.trim() === meterTrim\n      );","      const editingCustomer = editingId ? state.customers.find((c) => c.id === editingId) : undefined;\n      const duplicate = state.customers.some(\n        (c) => c.id !== editingId && c.meterAssigned !== false && c.meterNumber.trim() === meterTrim && meterTrim !== editingCustomer?.meterNumber.trim()\n      );",'former owner edit');
patch('src/App.tsx',"      const {customer, month, newReading, paidNow, note, meterPhotoDataUrl} = params;\n      const preview = calculateReadingPreview({","      const {customer, month, newReading, paidNow, note, meterPhotoDataUrl} = params;\n      const currentOwner = state.customers.find((item) => item.id === customer.id);\n      if (!currentOwner || currentOwner.meterAssigned === false || currentOwner.archivedAt) return {ok: false, error: 'هذا العداد لم يعد مرتبطاً بهذا المشترك؛ اختر المالك الحالي للعداد'};\n      const preview = calculateReadingPreview({",'prevent former owner readings');

const transfer = [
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
"      const nextOld: Customer = {...oldCustomer, meterAssigned: false, meterTransferredAt: now, managerMeterCode: undefined, meterTransfer: transfer, meterHistory: [...(oldCustomer.meterHistory || []), {meterNumber, startReading: oldCustomer.openingReading || 0, endReading: closingReading, installedAt: oldCustomer.meterResetAt || oldCustomer.createdAt, removedAt: now, note: params.note.trim() || 'نقل ملكية العداد'}], note: oldCustomer.note ? oldCustomer.note + ' | تم نقل العداد بتاريخ ' + now : 'تم نقل العداد بتاريخ ' + now};",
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
patch('src/App.tsx','  const handleConfirmReplaceMeter = useCallback(',transfer+'  const handleConfirmReplaceMeter = useCallback(','transfer function');
patch('src/App.tsx',"          c.meterNumber.trim() === params.newMeterNumber.trim()","          c.meterAssigned !== false && c.meterNumber.trim() === params.newMeterNumber.trim()",'replace duplicate active meters');
patch('src/App.tsx',
"      const nextOld: Customer = {...oldCustomer, meterAssigned: false, meterTransferredAt: now, managerMeterCode: undefined, meterTransfer: transfer,",
"      const nextOld: Customer = {...oldCustomer, status: 'stopped', meterAssigned: false, meterTransferredAt: now, managerMeterCode: undefined, meterTransfer: transfer,",
'mark former owner stopped');
patch('src/components/StatementModal.tsx',
'              <button\n                type="button"\n                onClick={() => onOpenReplaceMeter(customer)}\n                className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"\n              >\n                <RefreshCw className="h-3.5 w-3.5" />\n                <span>استبدال عداد</span>\n              </button>',
'              {customer.meterAssigned !== false && <button\n                type="button"\n                onClick={() => onOpenReplaceMeter(customer)}\n                className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"\n              >\n                <RefreshCw className="h-3.5 w-3.5" />\n                <span>استبدال عداد</span>\n              </button>}',
'hide former-owner replacement button');

patch('src/components/ReplaceMeterModal.tsx',"    if (state.customers.some((c) => c.id !== customer.id && c.meterNumber.trim() === meterTrim)) {","    if (state.customers.some((c) => c.id !== customer.id && c.meterAssigned !== false && c.meterNumber.trim() === meterTrim)) {",'replace modal duplicate check');

patch('src/components/CustomersView.tsx','  onOpenReplaceMeter: (customer: Customer) => void;\n}','  onOpenReplaceMeter: (customer: Customer) => void;\n  onTransferMeter: (customer: Customer) => void;\n}','transfer prop');
patch('src/components/CustomersView.tsx','  onOpenReplaceMeter,\n}) => {','  onOpenReplaceMeter,\n  onTransferMeter,\n}) => {','transfer callback');
patch('src/components/CustomersView.tsx',"(c) => c.id !== editingCustomer?.id && c.meterNumber.trim() === meterTrim","(c) => c.id !== editingCustomer?.id && c.meterAssigned !== false && c.meterNumber.trim() === meterTrim",'form active meter check');
patch('src/components/CustomersView.tsx',"    const meterExists = state.customers.some(\n      (c) => c.id !== editingCustomer?.id && c.meterAssigned !== false && c.meterNumber.trim() === meterTrim\n    );","    const meterExists = state.customers.some(\n      (c) => c.id !== editingCustomer?.id && c.meterAssigned !== false && c.meterNumber.trim() === meterTrim && meterTrim !== editingCustomer?.meterNumber.trim()\n    );",'allow former owner edit');
patch('src/components/CustomersView.tsx','                    {!isArchived && <button\n                      type="button"\n                      onClick={() => onAddReadingForCustomer(c.id)}','                    {!isArchived && c.meterAssigned !== false && <button\n                      type="button"\n                      onClick={() => onAddReadingForCustomer(c.id)}','hide reading action for former owner');
patch('src/components/CustomersView.tsx','                      <button\n                        type="button"\n                        onClick={() => onOpenReplaceMeter(c)}','                      {c.meterAssigned !== false && <button\n                        type="button"\n                        onClick={() => onTransferMeter(c)}\n                        title="نقل العداد إلى مالك جديد"\n                        aria-label="نقل العداد إلى مالك جديد"\n                        className="min-h-[38px] rounded-lg border border-amber-200 bg-amber-50 px-3 text-xs font-semibold text-amber-800 hover:bg-amber-100"\n                      >نقل العداد</button>}\n                      {c.meterAssigned !== false && <button\n                        type="button"\n                        onClick={() => onOpenReplaceMeter(c)','transfer button');
patch('src/components/CustomersView.tsx','                        <RefreshCw className="h-4 w-4" />\n                      </button>','                        <RefreshCw className="h-4 w-4" />\n                      </button>}','close conditional replace');
patch('src/components/CustomersView.tsx',"                        · {isArchived ? 'مؤرشف' : isStopped ? 'متوقف' : 'نشط'}\n                      </span>","                        · {isArchived ? 'مؤرشف' : isStopped ? 'متوقف' : 'نشط'}\n                      </span>\n                      {c.meterAssigned === false && <span className=\"rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600\">العداد منقول</span>}",'former owner badge');
patch('src/components/AddReadingView.tsx','    const list = state.customers.filter((c) => {\n      if (!q) return true;','    const list = state.customers.filter((c) => {\n      if (c.meterAssigned === false || c.archivedAt) return false;\n      if (!q) return true;','only current owners can be selected for readings');

const modal = [
"import React, {useState} from 'react';",
"import {ArrowLeftRight, AlertTriangle, Loader2, X} from 'lucide-react';",
"import type {Customer} from '../types';",
"interface Props {open: boolean; customer: Customer | null; onClose: () => void; onConfirm: (data: {oldCustomerId: string; fullName: string; phone: string; address: string; openingReading: number; note: string}) => Promise<{ok: boolean; error?: string}>;}",
"export const MeterTransferModal: React.FC<Props> = ({open, customer, onClose, onConfirm}) => {",
" const [fullName,setFullName]=useState(''); const [phone,setPhone]=useState(''); const [address,setAddress]=useState(''); const [openingReading,setOpeningReading]=useState('0'); const [note,setNote]=useState(''); const [error,setError]=useState(''); const [saving,setSaving]=useState(false);",
" if(!open||!customer)return null;",
" const submit=async(e:React.FormEvent)=>{e.preventDefault();if(!fullName.trim()){setError('أدخل اسم المالك الجديد');return;}const n=Number(openingReading);if(!Number.isFinite(n)||n<0){setError('أدخل قراءة افتتاحية صحيحة');return;}setSaving(true);setError('');try{const result=await onConfirm({oldCustomerId:customer.id,fullName,phone,address,openingReading:n,note});if(!result.ok){setError(result.error||'تعذر نقل العداد');return;}setFullName('');setPhone('');setAddress('');setOpeningReading('0');setNote('');onClose();}finally{setSaving(false);}};",
" return <div className=\"fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4\" role=\"dialog\" aria-modal=\"true\"><div className=\"w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl\"><div className=\"flex items-center justify-between border-b border-slate-100 pb-3\"><div className=\"flex items-center gap-2\"><ArrowLeftRight className=\"h-5 w-5 text-amber-700\"/><h2 className=\"font-extrabold text-slate-900\">نقل العداد إلى مالك جديد</h2></div><button type=\"button\" onClick={onClose} className=\"rounded-lg p-2 text-slate-400 hover:bg-slate-100\" aria-label=\"إغلاق\"><X className=\"h-4 w-4\"/></button></div><div className=\"mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm\"><p className=\"font-bold\">المالك السابق: {customer.fullName}</p><p>العداد: <b dir=\"ltr\">{customer.meterNumber}</b></p><p className=\"mt-1 flex items-start gap-2 text-amber-900\"><AlertTriangle className=\"mt-0.5 h-4 w-4 shrink-0\"/>سيبقى دين المالك السابق وملفاته كما هي. سيبدأ المالك الجديد حساباً مستقلاً دون ترحيل أي رصيد.</p></div><form onSubmit={(e)=>void submit(e)} className=\"mt-4 space-y-3\"><label className=\"block text-sm font-semibold\">اسم المالك الجديد *<input value={fullName} onChange={e=>setFullName(e.target.value)} className=\"mt-1 w-full rounded-xl border border-slate-300 px-3 py-3 font-normal\" required autoFocus/></label><div className=\"grid grid-cols-1 sm:grid-cols-2 gap-3\"><label className=\"block text-sm font-semibold\">رقم الهاتف<input value={phone} onChange={e=>setPhone(e.target.value)} className=\"mt-1 w-full rounded-xl border border-slate-300 px-3 py-3 font-normal\" dir=\"ltr\"/></label><label className=\"block text-sm font-semibold\">القراءة الافتتاحية *<input type=\"number\" min=\"0\" step=\"any\" value={openingReading} onChange={e=>setOpeningReading(e.target.value)} className=\"mt-1 w-full rounded-xl border border-slate-300 px-3 py-3 font-normal\" dir=\"ltr\" required/></label></div><label className=\"block text-sm font-semibold\">العنوان<input value={address} onChange={e=>setAddress(e.target.value)} className=\"mt-1 w-full rounded-xl border border-slate-300 px-3 py-3 font-normal\"/></label><label className=\"block text-sm font-semibold\">ملاحظة النقل<textarea value={note} onChange={e=>setNote(e.target.value)} rows={2} className=\"mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-normal\"/></label>{error&&<p className=\"rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-700\">{error}</p>}<div className=\"flex justify-end gap-2 pt-2\"><button type=\"button\" onClick={onClose} disabled={saving} className=\"rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold\">إلغاء</button><button type=\"submit\" disabled={saving} className=\"inline-flex items-center gap-2 rounded-xl bg-amber-700 px-5 py-3 text-sm font-bold text-white disabled:opacity-60\">{saving&&<Loader2 className=\"h-4 w-4 animate-spin\"/>}{saving?'جارٍ النقل...':'تأكيد نقل العداد'}</button></div></form></div></div>;",
"};"
].join('\n');
const create=await tools.mcp__GitHub__fetch_file({repository_full_name:repo,path:"src/components/MeterTransferModal.tsx",ref:branch}).catch(()=>null);
if(!create){
  await tools.mcp__GitHub__create_file({repository_full_name:repo,path:"src/components/MeterTransferModal.tsx",branch,message:"Add meter ownership transfer dialog",content:modal});
}
patch('src/App.tsx',"import {ReplaceMeterModal} from './components/ReplaceMeterModal';","import {ReplaceMeterModal} from './components/ReplaceMeterModal';\nimport {MeterTransferModal} from './components/MeterTransferModal';",'modal import');
patch('src/App.tsx','  const [replaceMeterCustomer, setReplaceMeterCustomer] = useState<Customer | null>(null);','  const [replaceMeterCustomer, setReplaceMeterCustomer] = useState<Customer | null>(null);\n  const [transferMeterCustomer, setTransferMeterCustomer] = useState<Customer | null>(null);','modal state');
patch('src/App.tsx','            onOpenReplaceMeter={(c) => setReplaceMeterCustomer(c)}\n          />','            onOpenReplaceMeter={(c) => setReplaceMeterCustomer(c)}\n            onTransferMeter={(c) => setTransferMeterCustomer(c)}\n          />','wire transfer callback');
patch('src/App.tsx','      <MonthlyReportModal\n        open={monthlyReportOpen}','      <MeterTransferModal open={Boolean(transferMeterCustomer)} customer={transferMeterCustomer} onClose={() => setTransferMeterCustomer(null)} onConfirm={handleTransferMeter} />\n\n      <MonthlyReportModal\n        open={monthlyReportOpen}','render transfer modal');
patch('src/db/storage.ts','    customerMapById.set(c.id, c);\n    customerIdByMeter.set(c.meterNumber.trim(), c.id);','    customerMapById.set(c.id, c);\n    if (c.meterAssigned !== false) customerIdByMeter.set(c.meterNumber.trim(), c.id);','current import map');
patch('src/db/storage.ts','    const existingByMeter = customerIdByMeter.get(meterKey);','    const existingByMeter = ic.meterAssigned === false ? undefined : customerIdByMeter.get(meterKey);','incoming import map');
patch('src/db/storage.ts','    customerMapById.set(ic.id, ic);\n    customerIdByMeter.set(meterKey, ic.id);','    customerMapById.set(ic.id, ic);\n    if (ic.meterAssigned !== false) customerIdByMeter.set(meterKey, ic.id);','import active meter map');
console.log('Meter ownership transfer patch applied.');


// Guard customer edits after meter ownership transfer. Historical ownership is immutable.
const transferHelper = `import type {Customer} from '../types';

export function mergeCustomerEditPreservingMeterOwnership(existing: Customer, updates: Omit<Customer, 'id' | 'createdAt'>): Customer {
  const transferred = existing.meterAssigned === false;
  return {
    ...existing,
    ...updates,
    meterNumber: transferred ? existing.meterNumber : updates.meterNumber,
    managerMeterCode: transferred ? undefined : updates.managerMeterCode,
    openingReading: transferred ? existing.openingReading : updates.openingReading,
    meterAssigned: existing.meterAssigned,
    meterTransferredAt: existing.meterTransferredAt,
    meterTransfer: existing.meterTransfer,
  };
}
`;
const helperPath = path.join(root, 'src/db/meter-transfer.ts');
if (!fs.existsSync(helperPath)) fs.writeFileSync(helperPath, transferHelper);
patch('src/App.tsx',
  "import {calculateReadingPreview, getCustomerBalance, getPreviousReading, voidReadingAndLinkedPayments} from './db/accounting';\\n",
  "import {calculateReadingPreview, getCustomerBalance, getPreviousReading, voidReadingAndLinkedPayments} from './db/accounting';\\nimport {mergeCustomerEditPreservingMeterOwnership} from './db/meter-transfer';\\n",
  'transfer-safe edit helper import');
patch('src/App.tsx',
  "c.id === editingId ? {...c, ...data, meterNumber: meterTrim} : c",
  "c.id === editingId ? mergeCustomerEditPreservingMeterOwnership(c, {...data, meterNumber: meterTrim}) : c",
  'preserve ownership and transfer audit on edit');
patch('src/components/CustomersView.tsx',
  '                    placeholder="مثال: 111"\\n                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm font-mono tabular-nums focus:border-[#087E8B] focus:outline-none focus:ring-2 focus:ring-[#087E8B]/15"\\n                    dir="ltr"',
  '                    placeholder="مثال: 111"\\n                    disabled={editingCustomer?.meterAssigned === false}\\n                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm font-mono tabular-nums focus:border-[#087E8B] focus:outline-none focus:ring-2 focus:ring-[#087E8B]/15 disabled:bg-slate-100 disabled:text-slate-500"\\n                    dir="ltr"',
  'lock historical meter number');
patch('src/components/CustomersView.tsx',
  '                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm font-bold tabular-nums focus:border-[#087E8B] focus:outline-none focus:ring-2 focus:ring-[#087E8B]/15"\\n                    dir="ltr"\\n                  />',
  '                    disabled={editingCustomer?.meterAssigned === false}\\n                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm font-bold tabular-nums focus:border-[#087E8B] focus:outline-none focus:ring-2 focus:ring-[#087E8B]/15 disabled:bg-slate-100 disabled:text-slate-500"\\n                    dir="ltr"\\n                  />',
  'lock historical opening reading');
patch('src/components/CustomersView.tsx',
  '                <input type="text" value={managerMeterCode} onChange={(e) => setManagerMeterCode(e.target.value)} placeholder="رمز داخلي اختياري" className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm font-mono tabular-nums focus:border-[#087E8B] focus:outline-none focus:ring-2 focus:ring-[#087E8B]/15" dir="ltr" autoComplete="off" />',
  '                <input type="text" value={managerMeterCode} onChange={(e) => setManagerMeterCode(e.target.value)} placeholder="رمز داخلي اختياري" disabled={editingCustomer?.meterAssigned === false} className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm font-mono tabular-nums focus:border-[#087E8B] focus:outline-none focus:ring-2 focus:ring-[#087E8B]/15 disabled:bg-slate-100 disabled:text-slate-500" dir="ltr" autoComplete="off" />',
  'lock transferred meter internal code');
const transferTests = `import test from 'node:test';
import assert from 'node:assert/strict';
import type {Customer, Reading, Payment} from '../src/types';
import {getCustomerBalance, getPreviousReading} from '../src/db/accounting';
import {mergeCustomerEditPreservingMeterOwnership} from '../src/db/meter-transfer';

const base = (overrides: Partial<Customer> = {}): Customer => ({
  id: 'old-owner', fullName: 'المالك السابق', phone: '', address: '', meterNumber: 'M-100',
  managerMeterCode: 'SECRET-100', openingReading: 120, openingBalance: 5000,
  status: 'active', createdAt: '2026-01-01T00:00:00.000Z', note: '', ...overrides,
});

test('editing a transferred former owner cannot reactivate or rewrite the transferred meter', () => {
  const transfer = {id:'t1',fromCustomerId:'old-owner',toCustomerId:'new-owner',transferredAt:'2027-01-01T10:00:00.000Z',meterNumber:'M-100',closingReading:180,openingReading:25,previousBalance:9000,note:''};
  const old = base({meterAssigned:false,meterTransferredAt:transfer.transferredAt,meterTransfer:transfer,managerMeterCode:undefined});
  const edited = mergeCustomerEditPreservingMeterOwnership(old, {
    fullName:'اسم معدل', phone:'777', address:'عنوان جديد', meterNumber:'M-999', managerMeterCode:'LEAK',
    openingReading:999, openingBalance:9000, status:'active', note:'تعديل بيانات',
    oldMeterNumber:undefined,lastOldReading:undefined,meterResetAt:undefined,archivedAt:undefined,meterHistory:old.meterHistory,
  });
  assert.equal(edited.fullName, 'اسم معدل');
  assert.equal(edited.meterAssigned, false);
  assert.equal(edited.meterNumber, 'M-100');
  assert.equal(edited.managerMeterCode, undefined);
  assert.equal(edited.openingReading, 120);
  assert.deepEqual(edited.meterTransfer, transfer);
});

test('new owner starts a separate account while old owner retains all historic debt and payments', () => {
  const old = base({meterAssigned:false, meterTransferredAt:'2027-01-01T10:00:00.000Z'});
  const next = base({id:'new-owner',fullName:'المالك الجديد',meterAssigned:true,managerMeterCode:'SECRET-100',openingReading:25,openingBalance:0});
  const readings: Reading[] = [{id:'r1',customerId:'old-owner',month:'2026-12',oldReading:120,newReading:180,consumption:60,unitPrice:800,oldBalance:5000,totalDue:53000,paidNow:10000,newBalance:43000,date:'2026-12-31',note:''}];
  const payments: Payment[] = [{id:'p1',customerId:'old-owner',amount:10000,date:'2026-12-31',note:'',invoiceNumber:'INV-1',readingId:'r1'}];
  assert.equal(getCustomerBalance(readings,payments,old.id,old.openingBalance), 43000);
  assert.equal(getCustomerBalance(readings,payments,next.id,next.openingBalance), 0);
  assert.equal(getPreviousReading(next, readings), 25);
  assert.equal(readings[0].customerId, old.id);
  assert.equal(payments[0].customerId, old.id);
});
`;
const testPath = path.join(root, 'tests/meter-transfer.test.ts');
if (!fs.existsSync(testPath)) fs.writeFileSync(testPath, transferTests);
console.log('Meter transfer ownership integrity patch applied.');
