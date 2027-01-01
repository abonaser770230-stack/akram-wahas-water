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
replace('src/utils/format.ts',
"function generateNextSequence(records: Array<{number?: string | null}>, reservedThrough = 150): string {\n  const maxSequence = records.reduce((max, record) => {\n    const value = String(record.number || '').trim();\n    const match = value.match(/(?:^|[-/])(\\\\d+)$/);\n    return match ? Math.max(max, Number(match[1]) || 0) : max;\n  }, reservedThrough);\n  return String(maxSequence + 1).padStart(4, '0');\n}",
"export function getNextDocumentSequence(records: Array<{number?: string | null}>, persistedSequence = 150): number {\n  const maxSequence = records.reduce((max, record) => {\n    const value = String(record.number || '').trim();\n    const match = value.match(/(?:^|[-/])(\\\\d+)$/);\n    return match ? Math.max(max, Number(match[1]) || 0) : max;\n  }, Math.max(150, Number(persistedSequence) || 150));\n  return maxSequence + 1;\n}\nfunction generateNextSequence(records: Array<{number?: string | null}>, reservedThrough = 150): string {\n  return String(getNextDocumentSequence(records, reservedThrough)).padStart(4, '0');\n}",
'export durable sequence calculator');
replace('src/db/storage.ts',"const DB_VERSION = 2;","const DB_VERSION = 3;","database sequence store migration");
replace('src/db/storage.ts',"import {generateId, todayDateStr} from '../utils/format';","import {generateId, getNextDocumentSequence, todayDateStr} from '../utils/format';","sequence helper import");
replace('src/db/storage.ts',"        if (!db.objectStoreNames.contains('backups')) {\n          db.createObjectStore('backups', {keyPath: 'id'});\n        }",
"        if (!db.objectStoreNames.contains('backups')) {\n          db.createObjectStore('backups', {keyPath: 'id'});\n        }\n        if (!db.objectStoreNames.contains('sequences')) {\n          db.createObjectStore('sequences', {keyPath: 'key'});\n        }",
'create durable document sequence store');
const reservation = [
'/**',
' * Atomically reserves a monotonically increasing invoice/receipt number.',
' * The sequences store is intentionally excluded from backup replacement/import,',
' * so restoring an older backup cannot roll a previously issued number backwards.',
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
replace('src/App.tsx',
"  replaceAllInIDB,\n} from './db/storage';",
"  replaceAllInIDB,\n  reserveNextDocumentNumber,\n} from './db/storage';",
'import durable reservation');
replace('src/App.tsx','const invoiceNumber = generateNextInvoiceNumber(state.readings);',"const invoiceNumber = await reserveNextDocumentNumber('invoice', state.readings);",'reserve invoice number');
replace('src/App.tsx',
"        const paymentRecord: Payment = {\n          id: generateId('pay'),",
"        const receiptNumber = await reserveNextDocumentNumber('receipt', nextPayments);\n        const paymentRecord: Payment = {\n          id: generateId('pay'),",
'reserve receipt number with reading');
replace('src/App.tsx',
"          invoiceNumber: generateNextReceiptNumber(nextPayments),\n          receiptNumber: generateNextReceiptNumber(nextPayments),",
"          invoiceNumber: receiptNumber,\n          receiptNumber,",
'use one reserved receipt number');
replace('src/App.tsx',
"      const paymentRecord: Payment = {\n        id: generateId('pay'),\n        customerId: params.customerId,",
"      const receiptNumber = await reserveNextDocumentNumber('receipt', state.payments);\n      const paymentRecord: Payment = {\n        id: generateId('pay'),\n        customerId: params.customerId,",
'reserve standalone receipt');
replace('src/App.tsx',
"        invoiceNumber: generateNextReceiptNumber(state.payments),\n        receiptNumber: generateNextReceiptNumber(state.payments),",
"        invoiceNumber: receiptNumber,\n        receiptNumber,",
'use one standalone receipt number');
{
 const file='src/db/accounting.ts'; let s=read(file);
 s=s.replaceAll('getCustomerTotalPaid(payments, customer.id)', 'getCustomerTotalPaid(payments, customer.id, readings)');
 write(file,s);
}
{
 const file='tests/invoice-numbering.test.ts'; let s=read(file);
 if(!s.includes('getNextDocumentSequence')){
  s=s.replace("import {generateNextInvoiceNumber, generateNextReceiptNumber} from '../src/utils/format';",
   "import {generateNextInvoiceNumber, generateNextReceiptNumber, getNextDocumentSequence} from '../src/utils/format';");
  s += "\ntest('persistent sequence prevents reuse after an older backup is restored', () => { assert.equal(getNextDocumentSequence([{number:'0151'}], 158), 159); });\n";
  s += "test('persistent sequence reserves numbers even when the original record is absent', () => { assert.equal(getNextDocumentSequence([], 163), 164); });\n";
  s += "test('sequence never falls below the legacy reserved floor', () => { assert.equal(getNextDocumentSequence([], 0), 151); });\n";
  write(file,s);
 }
}
console.log('Durable independent document numbering and legacy voided-payment accounting fixes applied.');
