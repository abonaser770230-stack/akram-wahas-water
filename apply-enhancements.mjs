import fs from 'node:fs';
const root = process.argv[2] || '.';
function edit(file, changes) {
  const path = root + '/' + file;
  let source = fs.readFileSync(path, 'utf8');
  for (const [before, after, label] of changes) {
    if (!source.includes(before)) throw new Error('Patch target missing in ' + file + ': ' + label);
    source = source.replace(before, after);
  }
  fs.writeFileSync(path, source);
}
edit('src/types.ts', [
  ['  openingReading: number;\n', '  openingReading: number;\n  openingBalance?: number; // positive = debt, negative = credit\n', 'opening balance type']
]);
edit('src/db/accounting.ts', [
  ['  customerId: string\n): number {\n  const charges = getCustomerTotalCharges(readings, customerId);\n  const paid = getCustomerTotalPaid(payments, customerId);\n  return round2(charges - paid);',
   '  customerId: string,\n  openingBalance = 0\n): number {\n  const charges = getCustomerTotalCharges(readings, customerId);\n  const paid = getCustomerTotalPaid(payments, customerId);\n  return round2((Number(openingBalance) || 0) + charges - paid);', 'balance engine'],
  ['  const balance = round2(totalCharges - totalPaid);', '  const balance = round2((Number(customer.openingBalance) || 0) + totalCharges - totalPaid);', 'summary balance'],
  ['  const oldBalance = getCustomerBalance(readings, payments, customer.id);', '  const oldBalance = getCustomerBalance(readings, payments, customer.id, customer.openingBalance || 0);', 'reading rollover']
]);
edit('src/components/ReplaceMeterModal.tsx', [
  ['getCustomerBalance(state.readings, state.payments, customer.id)', 'getCustomerBalance(state.readings, state.payments, customer.id, customer.openingBalance || 0)', 'meter replacement balance']
]);
edit('src/components/CustomersView.tsx', [
  ["  const [openingReading, setOpeningReading] = useState('0');", "  const [openingReading, setOpeningReading] = useState('0');\n  const [openingBalance, setOpeningBalance] = useState('0');", 'opening balance state'],
  [".sort((a, b) => a.customer.fullName.localeCompare(b.customer.fullName, 'ar'));", ".sort((a, b) => (b.lastReadingDate || b.customer.createdAt).localeCompare(a.lastReadingDate || a.customer.createdAt) || a.customer.fullName.localeCompare(b.customer.fullName, 'ar'));", 'recent customer order'],
  ["    setOpeningReading('0');\n    setNote('');", "    setOpeningReading('0');\n    setOpeningBalance('0');\n    setNote('');", 'new customer default'],
  ["    setOpeningReading(String(c.openingReading ?? 0));\n    setNote(c.note || '');", "    setOpeningReading(String(c.openingReading ?? 0));\n    setOpeningBalance(String(c.openingBalance ?? 0));\n    setNote(c.note || '');", 'edit customer default'],
  ['    const openingNum = Number(openingReading);', '    const openingNum = Number(openingReading);\n    const openingBalanceNum = Number(openingBalance);', 'parse opening balance'],
  ['          openingReading: openingNum,\n          status:', '          openingReading: openingNum,\n          openingBalance: openingBalanceNum,\n          status:', 'save opening balance'],
  ['                      <h3 className="text-base font-extrabold text-slate-900">\n                        {c.fullName}\n                      </h3>', '                      <button type="button" onClick={() => onOpenStatement(c.id)} className="text-right flex items-center gap-2.5 group">\n                        <span className="h-10 w-10 rounded-full bg-gradient-to-br from-[#0B6E99] to-[#0A947F] text-white flex items-center justify-center font-extrabold shadow-sm">{(c.fullName.trim()[0] || \'؟\')}</span>\n                        <span className="text-base font-extrabold text-slate-900 group-hover:text-[#0B6E99]">{c.fullName}</span>\n                      </button>', 'customer shortcut'],
  ['                    {/* Required Metrics Grid */}', '                    {(Number(c.openingBalance) || 0) !== 0 && (\n                      <div className="text-xs font-semibold text-slate-600">\n                        الرصيد الافتتاحي: <span className={Number(c.openingBalance) > 0 ? \'text-red-600\' : \'text-emerald-700\'}>{formatCurrency(Math.abs(Number(c.openingBalance)))} {Number(c.openingBalance) > 0 ? \'عليه\' : \'له\'}</span>\n                      </div>\n                    )}\n                    {/* Required Metrics Grid */}', 'opening balance display'],
  // Add the signed opening balance field beside the opening meter reading.
]);
{
  const file = root + '/src/components/CustomersView.tsx';
  let source = fs.readFileSync(file, 'utf8');
  const anchor = '                </div>\n              </div>\n\n              <div>\n                <label className="block text-sm font-semibold text-slate-700 mb-1">\n                  رقم التلفون';
  const field = '                </div>\n                <div>\n                  <label className="block text-sm font-semibold text-slate-700 mb-1">\n                    الرصيد السابق (موجب عليه، سالب له)\n                  </label>\n                  <input type="number" step="any" value={openingBalance} onChange={(e) => setOpeningBalance(e.target.value)} placeholder="مثال: 15000 أو -5000" className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm font-bold tabular-nums focus:border-[#0B6E99] focus:outline-none focus:ring-2 focus:ring-[#0B6E99]/15" dir="ltr" />\n                </div>\n              </div>\n\n              <div>\n                <label className="block text-sm font-semibold text-slate-700 mb-1">\n                  رقم التلفون';
  if (!source.includes(anchor)) throw new Error('Opening balance form anchor missing');
  source = source.replace(anchor, field);
  fs.writeFileSync(file, source);
}

edit('src/components/InvoiceModal.tsx', [
  ['  const whatsappUrl = buildWhatsAppInvoiceUrl(settings, customer, reading, displayTotalPaid);',
   "  const whatsappUrl = buildWhatsAppInvoiceUrl(settings, customer, reading, displayTotalPaid);\n  const smsBody = [settings.companyName + ' - إشعار سداد', 'الزبون: ' + customer.fullName, 'المبلغ المدفوع: ' + formatCurrency(reading.paidNow), 'المتبقي عليكم: ' + formatCurrency(reading.newBalance), 'شكراً لتعاونكم معنا.'].join('\\n');\n  const smsUrl = 'sms:' + (customer.phone || '') + '?body=' + encodeURIComponent(smsBody);", 'SMS message'],
  ['<div className="grid grid-cols-3 gap-2">', '<div className="grid grid-cols-2 sm:grid-cols-4 gap-2">', 'invoice buttons layout'],
  ['            <a\n              href={whatsappUrl}', '            <a\n              href={smsUrl}\n              className="min-h-[44px] rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 transition-colors flex flex-col items-center justify-center gap-0.5 py-2"\n            >\n              <MessageCircle className="h-4 w-4" />\n              <span>إرسال SMS</span>\n            </a>\n            <a\n              href={whatsappUrl}', 'SMS button']
]);
edit('src/index.css', [
  ['--color-brand: #0B6E99;', '--color-brand: #087E8B;', 'brand color'],
  ['--color-brand-dark: #085577;', '--color-brand-dark: #075B67;', 'brand dark'],
  ['--color-brand-light: #E8F4F9;', '--color-brand-light: #E6F5F3;', 'brand light'],
  ['background-color: #F3F6F9;', 'background-color: #F1F7F7;', 'page background']
]);
const icon = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#06172f"/><stop offset="1" stop-color="#075b78"/></linearGradient><linearGradient id="drop" x1=".2" y1="0" x2=".8" y2="1"><stop stop-color="#a7f3ff"/><stop offset=".42" stop-color="#20c5ed"/><stop offset="1" stop-color="#0755b8"/></linearGradient><linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff0a6"/><stop offset=".5" stop-color="#e9ae38"/><stop offset="1" stop-color="#a86b13"/></linearGradient><linearGradient id="wave" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#0877cf"/><stop offset=".5" stop-color="#23d4e8"/><stop offset="1" stop-color="#0877cf"/></linearGradient></defs><rect width="512" height="512" rx="112" fill="url(#bg)"/><circle cx="256" cy="238" r="178" fill="none" stroke="url(#gold)" stroke-width="12"/><circle cx="256" cy="238" r="148" fill="#09284c" stroke="#6ddff5" stroke-width="5"/><path d="M256 72 C225 127 154 194 154 278a102 102 0 0 0 204 0C358 194 287 127 256 72Z" fill="url(#drop)" stroke="#b9f6ff" stroke-width="7"/><path d="M206 252a51 51 0 0 1 100-8" fill="none" stroke="#eafcff" stroke-width="13" stroke-linecap="round"/><path d="M256 267l63-57" stroke="#06234b" stroke-width="13" stroke-linecap="round"/><circle cx="256" cy="267" r="13" fill="#fff5c4" stroke="#073d75" stroke-width="5"/><path d="M107 347c52-42 99-42 149 0s98 42 149 0" fill="none" stroke="url(#gold)" stroke-width="17" stroke-linecap="round"/><path d="M58 389c66-45 127-45 190 0s126 45 206 0" fill="none" stroke="url(#wave)" stroke-width="29" stroke-linecap="round"/><path d="M75 431c59-28 112-28 164 0s112 28 198 0" fill="none" stroke="#31d9ee" stroke-width="13" stroke-linecap="round"/><path d="M382 127h45v22h-45zM404 149v28h-16v-28" fill="url(#gold)" stroke="#fff0b0" stroke-width="4"/><path d="M396 179c-16 22-19 31-19 40a19 19 0 0 0 38 0c0-9-3-18-19-40Z" fill="#43d9f4" stroke="#c5fbff" stroke-width="4"/></svg>';
fs.writeFileSync(root + '/public/icon.svg', icon);
console.log('Enhancements applied.');
