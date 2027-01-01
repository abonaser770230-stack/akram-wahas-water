import fs from 'node:fs';
const root = process.argv[2] || '.';
function patch(file, before, after, label) {
  const path = root + '/' + file;
  let source = fs.readFileSync(path, 'utf8');
  if (source.includes(after)) return;
  if (!source.includes(before)) throw new Error('Patch target missing in ' + file + ': ' + label);
  fs.writeFileSync(path, source.replace(before, after));
}
patch('src/db/storage.ts', '  unitPrice: 500,', '  unitPrice: 800,', 'default water tariff');
patch('src/db/storage.ts', "  // Daily automatic backup when opening the app on a new day (only if configured and has data)", "  // Migrate former default tariff to 800 YER. Historical readings retain their snapshots.\n  if (state.settings.unitPrice === 500) {\n    state = {...state, settings: {...state.settings, unitPrice: 800}};\n    await putStateStores(state, ['settings']);\n  }\n\n  // Daily automatic backup when opening the app on a new day (only if configured and has data)", 'tariff migration');
const tick = String.fromCharCode(96);
const oldNumberFn = [
  "export function generateInvoiceNumber(existingCount: number): string {",
  "  const now = new Date();",
  "  const y = String(now.getFullYear()).slice(-2);",
  "  const m = String(now.getMonth() + 1).padStart(2, '0');",
  "  const seq = String(existingCount + 1).padStart(4, '0');",
  "  return " + tick + "AW-${y}${m}-${seq}" + tick + ";",
  "}"
].join("\n") + "\n";
const newNumberFn = oldNumberFn + "\nexport function generateNextInvoiceNumber(records: Array<{invoiceNumber?: string | null}>): string {\n  const maxSequence = records.reduce((max, record) => {\n    const value = String(record.invoiceNumber || '').trim();\n    const match = value.match(/(?:^|[-/])(\\d+)$/);\n    return match ? Math.max(max, Number(match[1]) || 0) : max;\n  }, 150);\n  return String(maxSequence + 1).padStart(4, '0');\n}\n";
patch('src/utils/format.ts', oldNumberFn, newNumberFn, 'sequential invoice numbering');
console.log('Water tariff and sequential invoice numbering applied.');
