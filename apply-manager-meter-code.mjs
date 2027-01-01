import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(process.argv[2] || '.');
function patch(file, before, after, label) {
  const target = path.join(root, file);
  let source = fs.readFileSync(target, 'utf8');
  if (source.includes(after)) return;
  if (!source.includes(before)) throw new Error(`Missing meter-transfer integrity anchor in ${file}: ${label}`);
  fs.writeFileSync(target, source.replace(before, after));
}

// The project ZIP already contains the transfer workflow. This patch prevents later edits
// from reactivating the former owner or changing the historical meter identity/reading.
const helper = `import type {Customer} from '../types';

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
if (!fs.existsSync(helperPath)) fs.writeFileSync(helperPath, helper);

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

const testSource = `import test from 'node:test';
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
if (!fs.existsSync(testPath)) fs.writeFileSync(testPath, testSource);
console.log('Meter transfer ownership integrity patch applied.');
