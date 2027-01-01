import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.argv[2] || '.');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const write = (file, content) => fs.writeFileSync(path.join(root, file), content);

function replaceOnce(file, before, after, label) {
  const source = read(file);
  if (source.includes(after)) return;
  if (!source.includes(before)) {
    throw new Error('Invoice numbering patch target missing in ' + file + ': ' + label);
  }
  write(file, source.replace(before, after));
}

replaceOnce(
  'src/App.tsx',
  "import {generateId, generateInvoiceNumber, todayDateStr} from './utils/format';",
  "import {generateId, generateNextInvoiceNumber, todayDateStr} from './utils/format';",
  'use monotonic invoice sequence helper'
);

replaceOnce(
  'src/App.tsx',
  'const invoiceNumber = generateInvoiceNumber(state.readings.length);',
  'const invoiceNumber = generateNextInvoiceNumber([...state.readings, ...state.payments]);',
  'new reading invoice number'
);

replaceOnce(
  'src/App.tsx',
  'invoiceNumber: generateInvoiceNumber(state.payments.length + state.readings.length),',
  'invoiceNumber: generateNextInvoiceNumber([...state.readings, ...state.payments]),',
  'standalone payment receipt number'
);

const testPath = path.join(root, 'tests/invoice-numbering.test.ts');
if (!fs.existsSync(testPath)) {
  fs.mkdirSync(path.dirname(testPath), {recursive: true});
  fs.writeFileSync(testPath, `import test from 'node:test';
import assert from 'node:assert/strict';
import {generateNextInvoiceNumber} from '../src/utils/format';

test('first new invoice follows the reserved historical sequence through 0150', () => {
  assert.equal(generateNextInvoiceNumber([]), '0151');
});

test('next invoice uses the highest suffix across invoices and receipts', () => {
  const records = [
    {invoiceNumber: 'AW-2612-0150'},
    {invoiceNumber: 'AW-2701-0152'},
    {invoiceNumber: '0151'},
  ];
  assert.equal(generateNextInvoiceNumber(records), '0153');
});

test('canceled records still reserve their invoice numbers', () => {
  const records = [
    {invoiceNumber: 'AW-2701-0151', voidedAt: '2027-01-01T00:00:00Z'},
    {invoiceNumber: 'AW-2701-0152', voidedAt: '2027-01-01T00:00:00Z'},
  ];
  assert.equal(generateNextInvoiceNumber(records), '0153');
});

test('legacy or malformed invoice identifiers do not lower the sequence', () => {
  const records = [
    {invoiceNumber: 'old-format'},
    {invoiceNumber: 'AW-2701-0188'},
    {invoiceNumber: 'AW-2701-0007'},
  ];
  assert.equal(generateNextInvoiceNumber(records), '0189');
});
`);
}

console.log('Monotonic invoice and receipt numbering patch applied.');
