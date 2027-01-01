import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve(process.argv[2]||'.');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const write=(file,value)=>fs.writeFileSync(path.join(root,file),value);
function replace(file,before,after,label){
 const source=read(file);
 if(source.includes(after)) return;
 if(!source.includes(before)) throw new Error('Document integrity patch anchor missing in '+file+': '+label);
 write(file,source.replace(before,after));
}
const oldInvoiceHelper = [
"export function generateNextInvoiceNumber(records: Array<{invoiceNumber?: string | null}>): string {",
"  const maxSequence = records.reduce((max, record) => {",
"    const value = String(record.invoiceNumber || '').trim();",
"    const match = value.match(/(?:^|[-/])(\\d+)$/);",
"    return match ? Math.max(max, Number(match[1]) || 0) : max;",
"  }, 150);",
"  return String(maxSequence + 1).padStart(4, '0');",
"}"
].join('\n');
const newInvoiceHelper = [
"export function getNextDocumentSequence(records: Array<{number?: string | null}>, persistedSequence = 150): number {",
"  const maxSequence = records.reduce((max, record) => {",
"    const value = String(record.number || '').trim();",
"    const match = value.match(/(?:^|[-/])(\\d+)$/);",
"    return match ? Math.max(max, Number(match[1]) || 0) : max;",
"  }, Math.max(150, Number(persistedSequence) || 150));",
"  return maxSequence + 1;",
"}",
"export function generateNextInvoiceNumber(records: Array<{invoiceNumber?: string | null}>): string {",
"  return String(getNextDocumentSequence(records.map(record => ({number: record.invoiceNumber})))).padStart(4, '0');",
"}",
"export function generateNextReceiptNumber(records: Array<{receiptNumber?: string | null; invoiceNumber?: string | null}>): string {",
"  return String(getNextDocumentSequence(records.map(record => ({number: record.receiptNumber || record.invoiceNumber})))).padStart(4, '0');",
"}"
].join('\n');
replace('src/utils/format.ts',oldInvoiceHelper,newInvoiceHelper,'replace non-durable invoice sequence helper');
replace('src/db/storage.ts',"const DB_VERSION = 2;","const DB_VERSION = 3;","database sequence store migration");
replace('src/db/storage.ts',"import {generateId, todayDateStr} from '../utils/format';","import {generateId, getNextDocumentSequence, todayDateStr} from '../utils/format';","sequence helper import");
replace('src/db/storage.ts',"        if (!db.objectStoreNames.contains('backups')) {\n          db.createObjectStore('backups', {keyPath: 'id'});\n        }",
"        if (!db.objectStoreNames.contains('backups')) {\n          db.createObjectStore('backups', {keyPath: 'id'});\n        }\n        if (!db.objectStoreNames.contains('sequences')) {\n          db.createObjectStore('sequences', {keyPath: 'key'});\n        }",
'create durable document sequence store');
const reservation = [
'/**',
' * Atomically reserves a monotonically increasing invoice/receipt number.',
' * This store is excluded from backup replacement so restoring an older backup',
' * cannot roll back a number that has already been issued.',
' */',
'export async function reserveNextDocumentNumber(',
"  kind: 'invoice' | 'receipt',",
'  records: Array<{invoiceNumber?: string | null; receiptNumber?: string | null}>',
'): Promise<string> {',
"  const key = 'document-sequence:' + kind;",
'  const numberRecords = records.map((record) => ({',
"    number: kind === 'invoice' ? record.invoiceNumber : (record.receiptNumber || record.invoiceNumber),",
'  }));',
'  const db = await openIDB();',
'  if (!db) {',
'    try {',
'      const persisted = Number(localStorage.getItem(key)) || 150;',
'      const next = getNextDocumentSequence(numberRecords, persisted);',
'      localStorage.setItem(key, String(next));',
"      return String(next).padStart(4, '0');",
'    } catch (error) {',
"      throw new Error('تعذر حفظ تسلسل أرقام المستندات محلياً؛ لم يتم إصدار رقم جديد.', {cause: error});",
'    }',
'  }',
'  return new Promise((resolve, reject) => {',
'    let tx: IDBTransaction;',
"    let reserved = '';",
'    try {',
"      tx = db.transaction(['sequences'], 'readwrite');",
"      const store = tx.objectStore('sequences');",
'      const request = store.get(key);',
'      request.onsuccess = () => {',
'        const persisted = Number((request.result as {value?: number} | undefined)?.value) || 150;',
'        const next = getNextDocumentSequence(numberRecords, persisted);',
"        reserved = String(next).padStart(4, '0');",
'        store.put({key, value: next});',
'      };',
'      request.onerror = () => { try { tx.abort(); } catch {} };',
"      tx.oncomplete = () => reserved ? resolve(reserved) : reject(new Error('تعذر حجز رقم مستند فريد.'));",
"      tx.onerror = () => reject(tx.error || new Error('فشل حفظ تسلسل المستندات.'));",
"      tx.onabort = () => reject(tx.error || new Error('تم إلغاء حجز رقم المستند.'));",
'    } catch (error) {',
'      reject(error);',
'    }',
'  });',
'}'
].join('\n');
const storage=read('src/db/storage.ts');
if(!storage.includes('export async function reserveNextDocumentNumber(')){
 const anchor='export async function replaceAllInIDB(state: AppDatabaseState): Promise<void> {';
 if(!storage.includes(anchor)) throw new Error('Missing storage reservation insertion point');
 write('src/db/storage.ts',storage.replace(anchor,reservation+'\n\n'+anchor));
}
{
 const file='src/types.ts'; let types=read(file);
 if(!types.includes('receiptNumber?: string')){
  const paymentStart=types.indexOf('export interface Payment {');
  if(paymentStart<0) throw new Error('Payment type not found');
  const invoiceLine=types.indexOf('invoiceNumber:',paymentStart);
  if(invoiceLine<0) throw new Error('Payment invoice number field not found');
  const lineEnd=types.indexOf('\n',invoiceLine);
  types=types.slice(0,lineEnd+1)+'  receiptNumber?: string; // independent receipt sequence; legacy invoiceNumber remains readable\n'+types.slice(lineEnd+1);
  write(file,types);
 }
}
replace('src/App.tsx',
"invoiceNumber: await reserveNextDocumentNumber('receipt', state.payments), ...state.payments]),",
"invoiceNumber: await reserveNextDocumentNumber('receipt', state.payments),",
'clean standalone receipt number expression');
replace('src/App.tsx',
"  replaceAllInIDB,\n} from './db/storage';",
"  replaceAllInIDB,\n  reserveNextDocumentNumber,\n} from './db/storage';",
'import durable reservation');
replace('src/App.tsx',
'const invoiceNumber = generateNextInvoiceNumber([...state.readings, ...state.payments]);',
"const invoiceNumber = await reserveNextDocumentNumber('invoice', state.readings);",
'reserve invoice number from invoice history only');
{
 let app=read('src/App.tsx');
 let cursor=0, count=0;
 while(true){
  const start=app.indexOf('const paymentRecord: Payment = {',cursor);
  if(start<0)break;
  const open=app.indexOf('{',start);
  let depth=0,end=-1;
  for(let i=open;i<app.length;i++){if(app[i]==='{')depth++;else if(app[i]==='}'){depth--;if(depth===0){end=i+1;break;}}}
  if(end<0)throw new Error('Unclosed payment record object');
  let block=app.slice(start,end);
  if(!block.includes('receiptNumber')){
   const property=block.match(/invoiceNumber:\s*([^,\n]+),?/);
   if(property) block=block.replace(property[0],"invoiceNumber: await reserveNextDocumentNumber('receipt', state.payments),");
   else if(/\binvoiceNumber,/.test(block)) block=block.replace(/\binvoiceNumber,/, "invoiceNumber: await reserveNextDocumentNumber('receipt', state.payments),");
   else { cursor=end; continue; }
   app=app.slice(0,start)+block+app.slice(end);
   count++;
   cursor=start+block.length;
  } else cursor=end;
 }
 const standalone='invoiceNumber: generateNextInvoiceNumber([...state.readings, ...state.payments]),';
 if(app.includes(standalone)){app=app.replace(standalone,"invoiceNumber: await reserveNextDocumentNumber('receipt', state.payments),");count++;}
 if(count<2)throw new Error('Expected to update reading-linked and standalone payment receipt numbers; found '+count);
 write('src/App.tsx',app);
}
{
 const file='src/db/accounting.ts'; let s=read(file);
 s=s.replaceAll('getCustomerTotalPaid(payments, customer.id)', 'getCustomerTotalPaid(payments, customer.id, readings)');
 write(file,s);
}
{
 const file='tests/invoice-numbering.test.ts'; let s=read(file);
 if(!s.includes('getNextDocumentSequence')){
  s=s.replace("import {generateNextInvoiceNumber} from '../src/utils/format';",
   "import {generateNextInvoiceNumber, getNextDocumentSequence, generateNextReceiptNumber} from '../src/utils/format';");
  s += "\ntest('invoice and receipt sequences are independent', () => { assert.equal(generateNextInvoiceNumber([{invoiceNumber:'0159'}]), '0160'); assert.equal(generateNextReceiptNumber([{invoiceNumber:'0150'}]), '0151'); });\n";
  s += "test('persistent sequence prevents reuse after restoring an older backup', () => { assert.equal(getNextDocumentSequence([{number:'0151'}], 158), 159); });\n";
  s += "test('persistent sequence reserves a number even if its source record is absent', () => { assert.equal(getNextDocumentSequence([], 163), 164); });\n";
  write(file,s);
 }
}
console.log('Durable independent document numbering and legacy voided-payment accounting fixes applied.');
