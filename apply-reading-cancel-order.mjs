import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve(process.argv[2]||'.');
function edit(file,fn){const p=path.join(root,file);let s=fs.readFileSync(p,'utf8');const next=fn(s);if(next!==s)fs.writeFileSync(p,next);}
edit('src/db/accounting.ts',s=>{
 if(!s.includes('export function hasLaterActiveReadings(')){
  const anchor='export function getCustomerReadings(readings: Reading[], customerId: string): Reading[] {';
  const start=s.indexOf(anchor);if(start<0)throw Error('Cannot locate getCustomerReadings');
  const end=s.indexOf('\n}',start)+2;if(end<2)throw Error('Cannot locate end of getCustomerReadings');
  s=s.slice(0,end)+`\n\n/** True when a later active reading exists for the same customer. */
export function hasLaterActiveReadings(readings: Reading[], readingId: string): boolean {
  const target = readings.find((reading) => reading.id === readingId && !reading.voidedAt);
  if (!target) return false;
  const activeReadings = getCustomerReadings(readings, target.customerId);
  const targetIndex = activeReadings.findIndex((reading) => reading.id === readingId);
  return targetIndex >= 0 && targetIndex < activeReadings.length - 1;
}
`+s.slice(end);
 }
 return s;
});
edit('src/App.tsx',s=>{
 s=s.replace(/import\s*\{([^}]+)\}\s*from\s*['"]\.\/db\/accounting['"];?/, (whole,names)=>whole.includes('hasLaterActiveReadings')?whole:`import {${names.trim()}, hasLaterActiveReadings} from './db/accounting';`);
 if(!s.includes('hasLaterActiveReadings(state.readings, readingId)')){
  const anchor='const result = voidReadingAndLinkedPayments(state.readings,state.payments,readingId,new Date().toISOString());';
  if(!s.includes(anchor))throw Error('Cannot locate reading cancellation operation');
  s=s.replace(anchor,`if (hasLaterActiveReadings(state.readings, readingId)) {
        notify('لا يمكن إلغاء قراءة قديمة قبل إلغاء القراءات الأحدث أولاً؛ ألغِها بترتيب عكسي للحفاظ على تسلسل الاستهلاك.', 'error');
        return;
      }
      ${anchor}`);
 }
 return s;
});
edit('tests/accounting-integrity.test.ts',s=>{
 s=s.replace(/import\s*\{([^}]+)\}\s*from\s*['"]\.\.\/src\/db\/accounting['"];?/, (whole,names)=>whole.includes('hasLaterActiveReadings')?whole:`import {${names.trim()},hasLaterActiveReadings} from '../src/db/accounting';`);
 const marker="test('older active reading cannot be canceled while a later active reading exists'";
 if(!s.includes(marker))s+=`
\ntest('older active reading cannot be canceled while a later active reading exists',()=>{const older=reading({id:'r-old',month:'2027-01',date:'2027-01-01'});const newer=reading({id:'r-new',month:'2027-02',date:'2027-02-01',oldReading:10,newReading:18,consumption:8});assert.equal(hasLaterActiveReadings([older,newer],'r-old'),true);});
test('latest active reading can be canceled',()=>{const older=reading({id:'r-old',month:'2027-01',date:'2027-01-01'});const newer=reading({id:'r-new',month:'2027-02',date:'2027-02-01',oldReading:10,newReading:18,consumption:8});assert.equal(hasLaterActiveReadings([older,newer],'r-new'),false);});
test('voided later readings do not block cancellation',()=>{const older=reading({id:'r-old',month:'2027-01',date:'2027-01-01'});const newer=reading({id:'r-new',month:'2027-02',date:'2027-02-01',voidedAt:'2027-02-03T00:00:00Z'});assert.equal(hasLaterActiveReadings([older,newer],'r-old'),false);});
test('another customer does not block cancellation',()=>{const other=reading({id:'r-other',customerId:'c2',month:'2027-02',date:'2027-02-01'});assert.equal(hasLaterActiveReadings([reading(),other],'r1'),false);});
test('missing or voided target does not block cancellation',()=>{const later=reading({id:'r-later',month:'2027-02',date:'2027-02-01'});const canceled=reading({id:'r-canceled',voidedAt:'2027-01-02T00:00:00Z'});assert.equal(hasLaterActiveReadings([canceled,later],'r-canceled'),false);assert.equal(hasLaterActiveReadings([later],'missing'),false);});
`;
 return s;
});
console.log('Older-reading cancellation guard and five regression tests applied.');
