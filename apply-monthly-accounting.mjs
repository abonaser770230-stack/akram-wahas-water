import fs from 'node:fs';
const root = process.argv[2] || '.';
function patch(file, before, after, label) {
  const path = root + '/' + file;
  let source = fs.readFileSync(path, 'utf8');
  if (source.includes(after)) return;
  if (!source.includes(before)) throw new Error('Patch target missing in ' + file + ': ' + label);
  fs.writeFileSync(path, source.replace(before, after));
}
patch('src/types.ts', '  unitPrice: number;\n  oldBalance: number;', '  unitPrice: number;\n  monthlySubscriptionAmount?: number;\n  oldBalance: number;', 'reading subscription');
patch('src/types.ts', '  unitPrice: number;\n  companyPhone: string;', '  unitPrice: number;\n  monthlySubscriptionAmount?: number;\n  companyPhone: string;', 'settings subscription');
patch('src/db/storage.ts', '  unitPrice: 500,', '  unitPrice: 800,\n  monthlySubscriptionAmount: 0,', 'default tariff');
patch('src/db/storage.ts', '  // Daily automatic backup when opening the app on a new day (only if configured and has data)', "  // Migrate former default tariff to 800 YER. Historical readings retain their snapshots.\n  if (state.settings.unitPrice === 500) {\n    state = {...state, settings: {...state.settings, unitPrice: 800}};\n    await putStateStores(state, ['settings']);\n  }\n\n  // Daily automatic backup when opening the app on a new day (only if configured and has data)", 'tariff migration');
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
const newNumberFn = oldNumberFn + "\nexport function generateNextInvoiceNumber(records: Array<{invoiceNumber?: string | null}>): string {\n  const now = new Date();\n  const y = String(now.getFullYear()).slice(-2);\n  const m = String(now.getMonth() + 1).padStart(2, '0');\n  const maxSequence = records.reduce((max, record) => {\n    const match = String(record.invoiceNumber || '').match(/-(\\d+)$/);\n    return match ? Math.max(max, Number(match[1]) || 0) : max;\n  }, 0);\n  return 'AW-' + y + m + '-' + String(maxSequence + 1).padStart(4, '0');\n}\n";
patch('src/utils/format.ts', oldNumberFn, newNumberFn, 'sequential invoice number');
patch('src/db/accounting.ts', '    .reduce((sum, r) => sum + (Number(r.consumption) || 0) * (Number(r.unitPrice) || 0), 0);', '    .reduce((sum, r) => sum + (Number(r.consumption) || 0) * (Number(r.unitPrice) || 0) + (Number(r.monthlySubscriptionAmount) || 0), 0);', 'customer charges');
patch('src/db/accounting.ts', '    (sum, r) => sum + (Number(r.consumption) || 0) * (Number(r.unitPrice) || 0),', '    (sum, r) => sum + (Number(r.consumption) || 0) * (Number(r.unitPrice) || 0) + (Number(r.monthlySubscriptionAmount) || 0),', 'summary charges');
patch('src/db/accounting.ts', '  consumptionValue: number;\n  oldBalance: number;', '  consumptionValue: number;\n  monthlySubscriptionAmount: number;\n  oldBalance: number;', 'preview subscription property');
patch('src/db/accounting.ts', '  unitPrice: number;\n}): ReadingPreview {\n  const {customer, readings, payments, month, newReading, paidNow, unitPrice} = params;', '  unitPrice: number;\n  monthlySubscriptionAmount?: number;\n}): ReadingPreview {\n  const {customer, readings, payments, month, newReading, paidNow, unitPrice} = params;\n  const monthlySubscriptionAmount = Math.max(0, Number(params.monthlySubscriptionAmount) || 0);', 'preview subscription input');
patch('src/db/accounting.ts', '  const totalDue = round2(oldBalance + consumptionValue);', '  const totalDue = round2(oldBalance + consumptionValue + monthlySubscriptionAmount);', 'invoice total');
patch('src/db/accounting.ts', '    consumptionValue,\n    oldBalance,', '    consumptionValue,\n    monthlySubscriptionAmount,\n    oldBalance,', 'preview result');
patch('src/App.tsx', 'generateId, generateInvoiceNumber, todayDateStr', 'generateId, generateNextInvoiceNumber, todayDateStr', 'invoice import');
patch('src/App.tsx', '        unitPrice: state.settings.unitPrice,\n      });', '        unitPrice: state.settings.unitPrice,\n        monthlySubscriptionAmount: state.settings.monthlySubscriptionAmount || 0,\n      });', 'calculate subscription');
patch('src/App.tsx', 'const invoiceNumber = generateInvoiceNumber(state.readings.length);', 'const invoiceNumber = generateNextInvoiceNumber([...state.readings, ...state.payments]);', 'invoice sequence');
patch('src/App.tsx', '        unitPrice: preview.unitPrice,\n        oldBalance:', '        unitPrice: preview.unitPrice,\n        monthlySubscriptionAmount: preview.monthlySubscriptionAmount,\n        oldBalance:', 'save subscription snapshot');
patch('src/App.tsx', 'invoiceNumber: generateInvoiceNumber(state.payments.length + state.readings.length),', 'invoiceNumber: generateNextInvoiceNumber([...state.readings, ...state.payments]),', 'global sequence');
patch('src/components/SettingsView.tsx', "  const [unitPrice, setUnitPrice] = useState(String(settings.unitPrice));", "  const [unitPrice, setUnitPrice] = useState(String(settings.unitPrice));\n  const [monthlySubscriptionAmount, setMonthlySubscriptionAmount] = useState(String(settings.monthlySubscriptionAmount ?? 0));", 'subscription state');
patch('src/components/SettingsView.tsx', '    const priceNum = Number(unitPrice);', '    const priceNum = Number(unitPrice);\n    const subscriptionNum = Number(monthlySubscriptionAmount);', 'subscription value');
patch('src/components/SettingsView.tsx', '    setSavingMain(true);', "    if (!Number.isFinite(subscriptionNum) || subscriptionNum < 0) {\n      onNotify('قيمة الاشتراك الشهري يجب ألا تكون سالبة', 'error');\n      return;\n    }\n    setSavingMain(true);", 'subscription validation');
patch('src/components/SettingsView.tsx', '        unitPrice: priceNum,\n        companyPhone:', '        unitPrice: priceNum,\n        monthlySubscriptionAmount: subscriptionNum,\n        companyPhone:', 'save subscription');
patch('src/components/SettingsView.tsx', '            <div>\n              <label className="block text-sm font-semibold text-slate-700 mb-1">\n                اسم المدير', '            <div>\n              <label className="block text-sm font-semibold text-slate-700 mb-1">\n                الاشتراك الشهري داخل الفاتورة (ر.ي)\n              </label>\n              <input type="number" min="0" step="any" value={monthlySubscriptionAmount} onChange={(e) => setMonthlySubscriptionAmount(e.target.value)} className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm font-extrabold text-[#0B6E99] tabular-nums focus:border-[#0B6E99] focus:outline-none focus:ring-2 focus:ring-[#0B6E99]/15" dir="ltr" />\n              <p className="mt-1 text-[11px] text-slate-500">صفر يعني عدم إضافة اشتراك. تحفظ قيمة كل فاتورة وقت إصدارها.</p>\n            </div>\n            <div>\n              <label className="block text-sm font-semibold text-slate-700 mb-1">\n                اسم المدير', 'subscription setting control');
patch('src/components/AddReadingView.tsx', '      unitPrice: state.settings.unitPrice,\n    });', '      unitPrice: state.settings.unitPrice,\n      monthlySubscriptionAmount: state.settings.monthlySubscriptionAmount || 0,\n    });', 'reading preview');
patch('src/components/AddReadingView.tsx', "    state.settings.unitPrice,\n  ]);", "    state.settings.unitPrice,\n    state.settings.monthlySubscriptionAmount,\n  ]);", 'preview dependency');
const previewRow = ['                <PreviewRow','                  label="قيمة الاستهلاك"',"                  value={hasValidNewReading ? formatCurrency(preview.consumptionValue) : '—'}",'                />'].join('\n');
patch('src/components/AddReadingView.tsx', previewRow, previewRow + '\n                <PreviewRow label="الاشتراك الشهري" value={formatCurrency(preview.monthlySubscriptionAmount)} />', 'preview subscription row');
patch('src/components/StatementModal.tsx', 'const val = r.consumption * r.unitPrice;', 'const val = r.consumption * r.unitPrice + (Number(r.monthlySubscriptionAmount) || 0);', 'statement charges');
{
  const path = root + '/src/components/MonthlyReportModal.tsx';
  let source = fs.readFileSync(path, 'utf8');
  source = source.replaceAll('r.consumption * r.unitPrice', 'r.consumption * r.unitPrice + (Number(r.monthlySubscriptionAmount) || 0)');
  fs.writeFileSync(path, source);
}
patch('src/utils/exportExcel.ts', "      'قيمة الاستهلاك': r.consumption * r.unitPrice,", "      'قيمة الاستهلاك': r.consumption * r.unitPrice,\n      'الاشتراك الشهري': Number(r.monthlySubscriptionAmount) || 0,", 'Excel subscription');
patch('src/utils/exportExcel.ts', 'sum + r.consumption * r.unitPrice, 0)', 'sum + r.consumption * r.unitPrice + (Number(r.monthlySubscriptionAmount) || 0), 0)', 'Excel total');
console.log('Monthly subscription, 800 YER tariff, and sequential invoice numbering applied.');
