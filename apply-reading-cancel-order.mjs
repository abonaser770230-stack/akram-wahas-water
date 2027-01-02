import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.argv[2] || '.');
function patch(file, before, after, label) {
  const target = path.join(root, file);
  let source = fs.readFileSync(target, 'utf8');
  if (source.includes(after)) return;
  if (!source.includes(before)) throw new Error(`Missing patch anchor ${file}: ${label}`);
  source = source.replace(before, after);
  fs.writeFileSync(target, source);
}

patch('src/db/accounting.ts',`export function getCustomerReadings(readings: Reading[], customerId: string): Reading[] {
  return sortReadingsChronologically(readings.filter((r) => r.customerId === customerId && !r.voidedAt));
}
`,`export function getCustomerReadings(readings: Reading[], customerId: string): Reading[] {
  return sortReadingsChronologically(readings.filter((r) => r.customerId === customerId && !r.voidedAt));
}

/** True when a later active reading exists for the same customer. */
export function hasLaterActiveReadings(readings: Reading[], readingId: string): boolean {
  const target = readings.find((reading) => reading.id === readingId && !reading.voidedAt);
  if (!target) return false;
  const activeReadings = getCustomerReadings(readings, target.customerId);
  const targetIndex = activeReadings.findIndex((reading) => reading.id === readingId);
  return targetIndex >= 0 && targetIndex < activeReadings.length - 1;
}
`,'later active reading guard helper');

patch('src/App.tsx',`import {calculateReadingPreview, getPreviousReading, voidReadingAndLinkedPayments, getCustomerBalance} from './db/accounting';`,`import {calculateReadingPreview, getPreviousReading, voidReadingAndLinkedPayments, getCustomerBalance, hasLaterActiveReadings} from './db/accounting';`,'import cancellation guard helper');
patch('src/App.tsx',`    async (readingId: string) => {
      const result = voidReadingAndLinkedPayments(state.readings,state.payments,readingId,new Date().toISOString());`,`    async (readingId: string) => {
      if (hasLaterActiveReadings(state.readings, readingId)) {
        notify('لا يمكن إلغاء قراءة قديمة قبل إلغاء القراءات الأحدث أولاً؛ ألغِها بترتيب عكسي للحفاظ على تسلسل الاستهلاك.', 'error');
        return;
      }
      const result = voidReadingAndLinkedPayments(state.readings,state.payments,readingId,new Date().toISOString());`,'prevent cancellation of older readings');
patch('tests/accounting-integrity.test.ts',`import {buildMonthlyReportData,getCustomerBalance,voidReadingAndLinkedPayments} from '../src/db/accounting';`,`import {buildMonthlyReportData,getCustomerBalance,voidReadingAndLinkedPayments,hasLaterActiveReadings} from '../src/db/accounting';`,'import later-reading tests helper');
const testFile = path.join(root, 'tests/accounting-integrity.test.ts');
let tests = fs.readFileSync(testFile, 'utf8');
if (!tests.includes("test('older active reading cannot be canceled while a later active reading exists'")) {
  tests += `

test('older active reading cannot be canceled while a later active reading exists',()=>{
  const older=reading({id:'r-old',month:'2027-01',date:'2027-01-01'});
  const newer=reading({id:'r-new',month:'2027-02',date:'2027-02-01',oldReading:10,newReading:18,consumption:8});
  assert.equal(hasLaterActiveReadings([older,newer],'r-old'),true);
});

test('latest active reading can be canceled',()=>{
  const older=reading({id:'r-old',month:'2027-01',date:'2027-01-01'});
  const newer=reading({id:'r-new',month:'2027-02',date:'2027-02-01',oldReading:10,newReading:18,consumption:8});
  assert.equal(hasLaterActiveReadings([older,newer],'r-new'),false);
});

test('voided later readings do not block cancellation of the latest active reading',()=>{
  const older=reading({id:'r-old',month:'2027-01',date:'2027-01-01'});
  const newerVoided=reading({id:'r-new',month:'2027-02',date:'2027-02-01',voidedAt:'2027-02-03T00:00:00Z'});
  assert.equal(hasLaterActiveReadings([older,newerVoided],'r-old'),false);
});

test('a reading from another customer does not block cancellation',()=>{
  const other=reading({id:'r-other',customerId:'c2',month:'2027-02',date:'2027-02-01'});
  assert.equal(hasLaterActiveReadings([reading(),other],'r1'),false);
});

test('missing or already voided target reading is not treated as having a later reading',()=>{
  const later=reading({id:'r-later',month:'2027-02',date:'2027-02-01'});
  const canceled=reading({id:'r-canceled',voidedAt:'2027-01-02T00:00:00Z'});
  assert.equal(hasLaterActiveReadings([canceled,later],'r-canceled'),false);
  assert.equal(hasLaterActiveReadings([later],'missing'),false);
});
`;
  fs.writeFileSync(testFile, tests);
}
console.log('Older-reading cancellation guard and regression tests applied.');
