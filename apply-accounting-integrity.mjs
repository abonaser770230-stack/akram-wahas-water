import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve(process.argv[2]||'.');
function patch(file,before,after,label){const p=path.join(root,file);let s=fs.readFileSync(p,'utf8');if(s.includes(after))return;if(!s.includes(before))throw Error('Missing patch anchor '+file+': '+label);fs.writeFileSync(p,s.replace(before,after));}
patch('src/db/accounting.ts',"import type {Customer, CustomerSummary, Payment, Reading} from '../types';","import type {AppDatabaseState, Customer, CustomerSummary, Payment, Reading} from '../types';\nimport {isSameMonth} from '../utils/format';",'imports');
const helpers=`
export interface MonthlyReportData {
  customerMap: Map<string, Customer>;
  monthReadings: Reading[];
  monthPayments: Payment[];
  standalonePayments: Payment[];
  totalConsumption: number;
  totalBilled: number;
  totalCollected: number;
  totalPaidWithReadings: number;
  totalStandalone: number;
  zeroConsumptionCount: number;
}
export function buildMonthlyReportData(state: AppDatabaseState, selectedMonth: string): MonthlyReportData {
  const customerMap = new Map(state.customers.map(c => [c.id,c]));
  const monthReadings = state.readings.filter(r => r.month === selectedMonth && !r.voidedAt).sort((a,b)=>a.date.localeCompare(b.date));
  const monthPayments = state.payments.filter(p => isSameMonth(p.date,selectedMonth) && !p.voidedAt).sort((a,b)=>a.date.localeCompare(b.date));
  const totalConsumption = monthReadings.reduce((s,r)=>s+(Number(r.consumption)||0),0);
  const totalBilled = monthReadings.reduce((s,r)=>s+(Number(r.consumption)||0)*(Number(r.unitPrice)||0)+(Number(r.monthlySubscriptionAmount)||0),0);
  const totalCollected = monthPayments.reduce((s,p)=>s+(Number(p.amount)||0),0);
  const totalPaidWithReadings = monthReadings.reduce((s,r)=>s+(Number(r.paidNow)||0),0);
  const standalonePayments = monthPayments.filter(p=>!p.readingId);
  const totalStandalone = standalonePayments.reduce((s,p)=>s+(Number(p.amount)||0),0);
  const zeroConsumptionCount = monthReadings.filter(r=>Number(r.consumption)===0).length;
  return {customerMap,monthReadings,monthPayments,standalonePayments,totalConsumption,totalBilled:round2(totalBilled),totalCollected:round2(totalCollected),totalPaidWithReadings:round2(totalPaidWithReadings),totalStandalone:round2(totalStandalone),zeroConsumptionCount};
}
export function voidReadingAndLinkedPayments(readings: Reading[],payments: Payment[],readingId: string,voidedAt: string): {readings:Reading[];payments:Payment[];found:boolean} {
  const found=readings.some(r=>r.id===readingId);
  if(!found)return {readings,payments,found:false};
  const mark=(note:string)=>note.includes('[ملغاة]')?note:note+(note?' ':'')+'[ملغاة]';
  return {
    found:true,
    readings:readings.map(r=>r.id===readingId&&!r.voidedAt?{...r,voidedAt,note:mark(r.note||'')}:r),
    payments:payments.map(p=>p.readingId===readingId&&!p.voidedAt?{...p,voidedAt,note:mark(p.note||'')}:p)
  };
}
`;
patch('src/db/accounting.ts','export function round2(val: number): number {',helpers+'\nexport function round2(val: number): number {','monthly report and cancellation helpers');
patch('src/App.tsx',"import {calculateReadingPreview, getPreviousReading} from './db/accounting';","import {calculateReadingPreview, getPreviousReading, voidReadingAndLinkedPayments} from './db/accounting';",'accounting import');
const old=`  const handleDeleteReading = useCallback(
    async (readingId: string) => {
      const nextReadings = state.readings.map((reading) =>
        reading.id === readingId ? {...reading, voidedAt: new Date().toISOString(), note: \`\${reading.note || ''} [ملغاة]\`} : reading
      );
      const nextState: AppDatabaseState = {...state, readings: nextReadings};
      await putStateStores(nextState, ['readings']);
      setState(nextState);
      notify('تم إلغاء القراءة مع الاحتفاظ بسجلها، وتمت إعادة احتساب الرصيد', 'success');
    },
    [notify, state]
  );`;
const replacement=`  const handleDeleteReading = useCallback(
    async (readingId: string) => {
      const result = voidReadingAndLinkedPayments(state.readings,state.payments,readingId,new Date().toISOString());
      if(!result.found){notify('تعذر العثور على القراءة المطلوب إلغاؤها','error');return;}
      const nextState: AppDatabaseState = {...state,readings:result.readings,payments:result.payments};
      await putStateStores(nextState,['readings','payments']);
      setState(nextState);
      notify('تم إلغاء القراءة والدفعة المرتبطة بها مع الاحتفاظ بسجلاتهما وإعادة احتساب الرصيد','success');
    },
    [notify,state]
  );`;
patch('src/App.tsx',old,replacement,'atomic cancellation of reading and linked payment');
patch('src/components/MonthlyReportModal.tsx',`import {
  currentMonthStr,
  formatArabicDate,
  formatCurrency,
  formatMonthLabel,
  formatNumber,
  isSameMonth,
} from '../utils/format';`,`import {buildMonthlyReportData} from '../db/accounting';
import {
  currentMonthStr,
  formatArabicDate,
  formatCurrency,
  formatMonthLabel,
  formatNumber,
} from '../utils/format';`,'monthly report imports');
const oldReport=`  const report = useMemo(() => {
    const customerMap = new Map(state.customers.map((c) => [c.id, c]));
    const monthReadings = state.readings
      .filter((r) => r.month === selectedMonth)
      .sort((a, b) => a.date.localeCompare(b.date));
    const monthPayments = state.payments
      .filter((p) => isSameMonth(p.date, selectedMonth))
      .sort((a, b) => a.date.localeCompare(b.date));

    const totalConsumption = monthReadings.reduce((s, r) => s + r.consumption, 0);
    const totalBilled = monthReadings.reduce((s, r) => s + r.consumption * r.unitPrice + (Number(r.monthlySubscriptionAmount) || 0), 0);
    const totalCollected = monthPayments.reduce((s, p) => s + p.amount, 0);
    const totalPaidWithReadings = monthReadings.reduce((s, r) => s + r.paidNow, 0);
    const standalonePayments = monthPayments.filter((p) => !p.readingId);
    const totalStandalone = standalonePayments.reduce((s, p) => s + p.amount, 0);
    const totalRemainingOnReadings = monthReadings.reduce((s, r) => s + Math.max(0, r.newBalance), 0);
    const zeroConsumptionCount = monthReadings.filter((r) => r.consumption === 0).length;

    return {
      customerMap,
      monthReadings,
      monthPayments,
      standalonePayments,
      totalConsumption,
      totalBilled,
      totalCollected,
      totalPaidWithReadings,
      totalStandalone,
      totalRemainingOnReadings,
      zeroConsumptionCount,
    };
  }, [selectedMonth, state.customers, state.payments, state.readings]);`;
patch('src/components/MonthlyReportModal.tsx',oldReport,'  const report = useMemo(() => buildMonthlyReportData(state, selectedMonth), [selectedMonth, state]);','monthly report uses shared active-only calculation');
patch('src/components/DashboardView.tsx','.filter((p) => isSameDay(p.date, today))','.filter((p) => isSameDay(p.date, today) && !p.voidedAt)','daily collections exclude canceled');
patch('src/components/DashboardView.tsx','.filter((p) => isSameMonth(p.date, thisMonth))','.filter((p) => isSameMonth(p.date, thisMonth) && !p.voidedAt)','monthly collections exclude canceled');
patch('src/utils/exportExcel.ts',"      'ملاحظة': r.note || '',","      'الحالة': r.voidedAt ? 'ملغاة' : 'فعالة',\n      'تاريخ الإلغاء': r.voidedAt ? formatArabicDate(r.voidedAt) : '',\n      'ملاحظة': r.note || '',",'reading export status');
patch('src/utils/exportExcel.ts',"      'النوع': p.readingId ? 'مع قراءة' : 'دفعة مستقلة',\n      'ملاحظة': p.note || '',","      'النوع': p.readingId ? 'مع قراءة' : 'دفعة مستقلة',\n      'الحالة': p.voidedAt ? 'ملغاة' : 'فعالة',\n      'تاريخ الإلغاء': p.voidedAt ? formatArabicDate(p.voidedAt) : '',\n      'ملاحظة': p.note || '',",'payment export status');
patch('src/utils/exportExcel.ts','  const totalCharges = state.readings.reduce((sum, r) => sum + r.consumption * r.unitPrice + (Number(r.monthlySubscriptionAmount) || 0), 0);\n  const totalPaid = state.payments.reduce((sum, p) => sum + p.amount, 0);','  const totalCharges = state.readings.filter(r => !r.voidedAt).reduce((sum, r) => sum + r.consumption * r.unitPrice + (Number(r.monthlySubscriptionAmount) || 0), 0);\n  const totalPaid = state.payments.filter(p => !p.voidedAt).reduce((sum, p) => sum + p.amount, 0);','Excel totals exclude canceled');
patch('src/utils/exportExcel.ts',"{'البند': 'إجمالي القراءات', 'القيمة': state.readings.length},\n    {'البند': 'إجمالي الدفعات', 'القيمة': state.payments.length},","{'البند': 'إجمالي القراءات الفعالة', 'القيمة': state.readings.filter(r => !r.voidedAt).length},\n    {'البند': 'إجمالي القراءات الملغاة', 'القيمة': state.readings.filter(r => Boolean(r.voidedAt)).length},\n    {'البند': 'إجمالي الدفعات الفعالة', 'القيمة': state.payments.filter(p => !p.voidedAt).length},\n    {'البند': 'إجمالي الدفعات الملغاة', 'القيمة': state.payments.filter(p => Boolean(p.voidedAt)).length},",'Excel summary active/canceled counts');
const tests=`import test from 'node:test';
import assert from 'node:assert/strict';
import {buildMonthlyReportData,getCustomerBalance,voidReadingAndLinkedPayments} from '../src/db/accounting';
import type {AppDatabaseState,Customer,Payment,Reading} from '../src/types';
const customer:Customer={id:'c1',fullName:'مشترك اختبار',phone:'',address:'',meterNumber:'M-1',openingReading:0,openingBalance:0,status:'active',createdAt:'2027-01-01',note:''};
const reading=(o:Partial<Reading>={}):Reading=>({id:'r1',customerId:'c1',month:'2027-01',oldReading:0,newReading:10,consumption:10,unitPrice:800,monthlySubscriptionAmount:100,oldBalance:0,totalDue:8100,paidNow:1000,newBalance:7100,date:'2027-01-01',note:'',invoiceNumber:'AW-2701-0001',...o});
const payment=(o:Partial<Payment>={}):Payment=>({id:'p1',customerId:'c1',amount:1000,date:'2027-01-01',note:'',invoiceNumber:'AW-2701-0001',readingId:'r1',...o});
const state=(readings:Reading[],payments:Payment[]):AppDatabaseState=>({customers:[customer],readings,payments,settings:{companyName:'اختبار',unitPrice:800,monthlySubscriptionAmount:100,companyPhone:'',companyAddress:'',managerName:'أكرم وهاس',managerPin:''},backups:[]});
test('monthly report excludes voided transactions and includes monthly subscription',()=>{const r=buildMonthlyReportData(state([reading(),reading({id:'r2',voidedAt:'2027-01-03T00:00:00Z',consumption:99})],[payment(),payment({id:'p2',readingId:null,amount:500,voidedAt:'2027-01-04T00:00:00Z'})]),'2027-01');assert.equal(r.monthReadings.length,1);assert.equal(r.monthPayments.length,1);assert.equal(r.totalConsumption,10);assert.equal(r.totalBilled,8100);assert.equal(r.totalCollected,1000);});
test('canceling a reading cancels its linked payment but not unrelated payments',()=>{const unrelated=payment({id:'p2',readingId:null,amount:250});const r=voidReadingAndLinkedPayments([reading()],[payment(),unrelated],'r1','2027-01-05T12:00:00.000Z');assert.equal(r.found,true);assert.ok(r.readings[0].voidedAt);assert.ok(r.payments.find(p=>p.id==='p1')?.voidedAt);assert.equal(r.payments.find(p=>p.id==='p2')?.voidedAt,undefined);});
test('cancel operation preserves the first cancellation timestamp',()=>{const a=voidReadingAndLinkedPayments([reading()],[payment()],'r1','2027-01-05T12:00:00.000Z');const b=voidReadingAndLinkedPayments(a.readings,a.payments,'r1','2027-01-06T12:00:00.000Z');assert.equal(b.readings[0].voidedAt,'2027-01-05T12:00:00.000Z');assert.equal(b.payments[0].voidedAt,'2027-01-05T12:00:00.000Z');});
test('customer balance excludes canceled charges and payments',()=>{assert.equal(getCustomerBalance([reading(),reading({id:'r2',voidedAt:'2027-01-02T00:00:00Z',consumption:20})],[payment(),payment({id:'p2',readingId:null,amount:700,voidedAt:'2027-01-02T00:00:00Z'})],'c1',0),7100);});
test('legacy payment linked to a canceled reading is excluded even without its own voidedAt',()=>{const canceled=reading({voidedAt:'2027-01-02T00:00:00Z'});assert.equal(getCustomerBalance([canceled],[payment()],'c1',0),0);const report=buildMonthlyReportData(state([canceled],[payment()]),'2027-01');assert.equal(report.monthPayments.length,0);});
`;
const testPath=path.join(root,'tests/accounting-integrity.test.ts');fs.mkdirSync(path.dirname(testPath),{recursive:true});fs.writeFileSync(testPath,tests);
const pkgPath=path.join(root,'package.json');const pkg=JSON.parse(fs.readFileSync(pkgPath,'utf8'));pkg.scripts.test='tsx --test tests/*.test.ts';fs.writeFileSync(pkgPath,JSON.stringify(pkg,null,2)+'\n');

patch('src/db/accounting.ts',"export function getCustomerPayments(payments: Payment[], customerId: string): Payment[] {\n  return [...payments]\n    .filter((p) => p.customerId === customerId && !p.voidedAt)","export function getCustomerPayments(payments: Payment[], customerId: string, readings: Reading[] = []): Payment[] {\n  const voidedReadingIds = new Set(readings.filter((r) => Boolean(r.voidedAt)).map((r) => r.id));\n  return [...payments]\n    .filter((p) => p.customerId === customerId && !p.voidedAt && (!p.readingId || !voidedReadingIds.has(p.readingId)))",'exclude payments linked to voided readings');
patch('src/db/accounting.ts',"export function getCustomerTotalPaid(payments: Payment[], customerId: string): number {\n  return payments\n    .filter((p) => p.customerId === customerId && !p.voidedAt)","export function getCustomerTotalPaid(payments: Payment[], customerId: string, readings: Reading[] = []): number {\n  const voidedReadingIds = new Set(readings.filter((r) => Boolean(r.voidedAt)).map((r) => r.id));\n  return payments\n    .filter((p) => p.customerId === customerId && !p.voidedAt && (!p.readingId || !voidedReadingIds.has(p.readingId)))",'paid total excludes orphaned linked payments');
patch('src/db/accounting.ts','getCustomerTotalPaid(payments, customerId);','getCustomerTotalPaid(payments, customerId, readings);','balance total paid includes reading state');
patch('src/db/accounting.ts','getCustomerTotalPaid(payments, customer.id);','getCustomerTotalPaid(payments, customer.id, readings);','migration test paid total uses readings');
patch('src/db/accounting.ts','getCustomerTotalPaid(payments, customer.id);','getCustomerTotalPaid(payments, customer.id, readings);','final migration test paid total uses readings');
patch('src/db/accounting.ts','getCustomerTotalPaid(payments, customer.id);','getCustomerTotalPaid(payments, customer.id, readings);','reading preview paid total uses readings');
patch('src/db/accounting.ts','getCustomerPayments(payments, customer.id);','getCustomerPayments(payments, customer.id, readings);','customer summary payment list uses readings');
patch('src/components/StatementModal.tsx','getCustomerPayments(state.payments, customer.id)','getCustomerPayments(state.payments, customer.id, state.readings)','statement excludes payments linked to voided readings');
patch('src/db/accounting.ts',"  const monthPayments = state.payments.filter(p => isSameMonth(p.date,selectedMonth) && !p.voidedAt).sort((a,b)=>a.date.localeCompare(b.date));","  const voidedReadingIds = new Set(state.readings.filter(r => Boolean(r.voidedAt)).map(r => r.id));\n  const monthPayments = state.payments.filter(p => isSameMonth(p.date,selectedMonth) && !p.voidedAt && (!p.readingId || !voidedReadingIds.has(p.readingId))).sort((a,b)=>a.date.localeCompare(b.date));",'monthly report excludes legacy linked payment');
patch('src/components/DashboardView.tsx','    const totalCustomers = state.customers.length;','    const voidedReadingIds = new Set(state.readings.filter((r) => Boolean(r.voidedAt)).map((r) => r.id));\n    const totalCustomers = state.customers.length;','dashboard canceled-reading set');
patch('src/components/DashboardView.tsx','.filter((p) => isSameDay(p.date, today) && !p.voidedAt)','.filter((p) => isSameDay(p.date, today) && !p.voidedAt && (!p.readingId || !voidedReadingIds.has(p.readingId)))','daily orphaned payment filter');
patch('src/components/DashboardView.tsx','.filter((p) => isSameMonth(p.date, thisMonth) && !p.voidedAt)','.filter((p) => isSameMonth(p.date, thisMonth) && !p.voidedAt && (!p.readingId || !voidedReadingIds.has(p.readingId)))','monthly orphaned payment filter');
patch('src/components/DashboardView.tsx','[state.customers.length, state.payments, summaries, thisMonth, today]','[state.customers.length, state.payments, state.readings, summaries, thisMonth, today]','dashboard readings dependency');
patch('src/utils/exportExcel.ts','  const customerById = new Map(state.customers.map((c) => [c.id, c]));','  const customerById = new Map(state.customers.map((c) => [c.id, c]));\n  const voidedReadingIds = new Set(state.readings.filter((r) => Boolean(r.voidedAt)).map((r) => r.id));\n  const voidedReadingAtById = new Map(state.readings.filter((r) => Boolean(r.voidedAt)).map((r) => [r.id, r.voidedAt as string]));','Excel cancellation lookup');
patch('src/utils/exportExcel.ts',"'الحالة': p.voidedAt ? 'ملغاة' : 'فعالة',\n      'تاريخ الإلغاء': p.voidedAt ? formatArabicDate(p.voidedAt) : '',","'الحالة': p.voidedAt || (p.readingId && voidedReadingIds.has(p.readingId)) ? 'ملغاة' : 'فعالة',\n      'تاريخ الإلغاء': p.voidedAt ? formatArabicDate(p.voidedAt) : (p.readingId && voidedReadingAtById.has(p.readingId) ? formatArabicDate(voidedReadingAtById.get(p.readingId) as string) : ''),",'Excel linked cancellation status');
patch('src/utils/exportExcel.ts','state.payments.filter(p => !p.voidedAt).reduce((sum, p) => sum + p.amount, 0)','state.payments.filter(p => !p.voidedAt && (!p.readingId || !voidedReadingIds.has(p.readingId))).reduce((sum, p) => sum + p.amount, 0)','Excel active payments exclude voided reading links');
console.log('Accounting integrity fixes and regression tests applied.');
