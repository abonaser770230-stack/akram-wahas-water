import fs from 'node:fs';
const root = process.argv[2] || '.';
function edit(file, changes) {
  const path = root + '/' + file;
  let source = fs.readFileSync(path, 'utf8');
  for (const [before, after, label] of changes) {
    if (!source.includes(before)) throw new Error('Missing ' + label + ' in ' + file);
    source = source.replace(before, after);
  }
  fs.writeFileSync(path, source);
}
edit('src/types.ts', [
  ['  managerPin: string;\n', "  managerPin: string;\n  lockEnabled?: boolean;\n  lockMode?: 'pin' | 'pattern';\n  managerPattern?: string;\n", 'lock settings']
]);
edit('src/db/storage.ts', [
  ["  managerPin: '',\n", "  managerPin: '',\n  lockEnabled: true,\n  lockMode: 'pin',\n  managerPattern: '',\n", 'default lock settings']
]);
edit('src/App.tsx', [
  ['        setState(loaded);', '        setState(loaded);\n        if (loaded.settings.lockEnabled === false) setUnlocked(true);', 'restore disabled lock state'],
  ['          onUnlock={() => setUnlocked(true)}\n        />', '          onUnlock={() => setUnlocked(true)}\n          onRecoveryUnlock={handleRecoveryUnlock}\n        />', 'recovery callback prop']
]);
{
  const path = root + '/src/App.tsx';
  let source = fs.readFileSync(path, 'utf8');
  const marker = '  const handleSaveCustomer = useCallback(';
  const handler = "  const handleRecoveryUnlock = useCallback(async () => {\n    const nextState: AppDatabaseState = { ...state, settings: {...state.settings, lockEnabled: false, managerPin: '', managerPattern: ''} };\n    await putStateStores(nextState, ['settings']);\n    setState(nextState);\n    setUnlocked(true);\n    notify('تم تعطيل القفل بعد التحقق من رمز الاسترداد', 'success');\n  }, [notify, state]);\n\n";
  if (!source.includes(marker)) throw new Error('App recovery handler insertion point missing');
  source = source.replace(marker, handler + marker);
  fs.writeFileSync(path, source);
}
edit('src/components/LockScreen.tsx', [
  ['  onUnlock: () => void;\n}', '  onUnlock: () => void;\n  onRecoveryUnlock: () => Promise<void>;\n}', 'recovery prop type'],
  ['  onUnlock,\n}) => {', '  onUnlock,\n  onRecoveryUnlock,\n}) => {', 'recovery prop'],
  ["  const [enteredPin, setEnteredPin] = useState('');", "  const [enteredPin, setEnteredPin] = useState('');\n  const [enteredPattern, setEnteredPattern] = useState('');\n  const isPatternMode = settings.lockMode === 'pattern' && Boolean(settings.managerPattern);\n  const [recoveryOpen, setRecoveryOpen] = useState(false);\n  const [recoveryCode, setRecoveryCode] = useState('');", 'pattern and recovery state'],
  ['    if (isFirstRun) return;\n    const handleKeyDown', '    if (isFirstRun || isPatternMode) return;\n    const handleKeyDown', 'disable PIN keyboard in pattern mode'],
  ['  }, [isFirstRun]);', '  }, [isFirstRun, isPatternMode]);', 'keyboard dependencies'],
  ['    if (isFirstRun || enteredPin.length !== 4) return;', '    if (isFirstRun || isPatternMode || enteredPin.length !== 4) return;', 'PIN effect mode guard'],
  ['  }, [enteredPin, isFirstRun, onUnlock, settings.managerPin]);', "  }, [enteredPin, isFirstRun, isPatternMode, onUnlock, settings.managerPin]);\n\n  useEffect(() => {\n    if (isFirstRun || !isPatternMode || enteredPattern.length !== settings.managerPattern?.length) return;\n    const timer = window.setTimeout(() => {\n      if (enteredPattern === settings.managerPattern) { setError(''); onUnlock(); }\n      else { setError('النمط غير صحيح، حاول مرة أخرى'); setEnteredPattern(''); }\n    }, 120);\n    return () => window.clearTimeout(timer);\n  }, [enteredPattern, isFirstRun, isPatternMode, onUnlock, settings.managerPattern]);", 'pattern verification effect'],
  ['          <div className="mt-7">\n            <div className="flex items-center justify-center gap-4" dir="ltr">', '          <div className="mt-7">\n            {isPatternMode ? (\n              <div className="mt-2">\n                <p className="text-xs text-slate-500 text-center mb-4">المس نقاط النمط بالترتيب</p>\n                <div className="grid grid-cols-3 gap-4 max-w-[230px] mx-auto" dir="ltr">\n                  {["1","2","3","4","5","6","7","8","9"].map((d) => (\n                    <button key={d} type="button" onClick={() => { if (!enteredPattern.includes(d)) setEnteredPattern((v) => v + d); setError(""); }} className={"h-14 w-14 rounded-full border-2 font-bold text-lg transition " + (enteredPattern.includes(d) ? "bg-[#0B6E99] text-white border-[#0B6E99]" : "bg-slate-50 border-slate-300 text-slate-700")}>{d}</button>\n                  ))}\n                </div>\n                <button type="button" onClick={() => { setEnteredPattern(""); setError(""); }} className="block mx-auto mt-4 text-xs font-semibold text-slate-500">مسح النمط</button>\n                {error && <p className="text-xs font-semibold text-red-600 text-center mt-3">{error}</p>}\n                <button type="button" onClick={() => setRecoveryOpen((v) => !v)} className="block mx-auto mt-3 text-xs font-semibold text-[#0B6E99] underline">نسيت النمط؟ استرداد القفل</button>\n                {recoveryOpen && <form onSubmit={(e) => { e.preventDefault(); if (recoveryCode === "771303316") void onRecoveryUnlock(); else setError("رمز الاسترداد غير صحيح"); }} className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 space-y-2"><input type="password" inputMode="numeric" value={recoveryCode} onChange={(e) => setRecoveryCode(e.target.value.replace(/\\D/g, "").slice(0,9))} placeholder="رمز الاسترداد" className="w-full min-h-[42px] rounded-lg border border-amber-300 bg-white px-3 text-center font-bold tracking-widest" dir="ltr" /><button type="submit" className="w-full min-h-[40px] rounded-lg bg-amber-700 text-white text-xs font-bold">تعطيل القفل</button></form>}\n              </div>\n            ) : <>\n            <div className="flex items-center justify-center gap-4" dir="ltr">', 'pattern lock interface'],
  ['            </div>\n          </div>\n        )}', '            </div>\n            <button type="button" onClick={() => setRecoveryOpen((v) => !v)} className="block mx-auto mt-3 text-xs font-semibold text-[#0B6E99] underline">نسيت الرمز؟ استرداد القفل</button>\n            {recoveryOpen && <form onSubmit={(e) => { e.preventDefault(); if (recoveryCode === "771303316") void onRecoveryUnlock(); else setError("رمز الاسترداد غير صحيح"); }} className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 space-y-2"><input type="password" inputMode="numeric" value={recoveryCode} onChange={(e) => setRecoveryCode(e.target.value.replace(/\\D/g, "").slice(0,9))} placeholder="رمز الاسترداد" className="w-full min-h-[42px] rounded-lg border border-amber-300 bg-white px-3 text-center font-bold tracking-widest" dir="ltr" /><button type="submit" className="w-full min-h-[40px] rounded-lg bg-amber-700 text-white text-xs font-bold">التحقق وتعطيل القفل</button></form>}\n            </>}\n          </div>\n        )}', 'PIN recovery interface']
]);
edit('src/components/SettingsView.tsx', [
  ["  const [savingPin, setSavingPin] = useState(false);", "  const [savingPin, setSavingPin] = useState(false);\n  const [patternValue, setPatternValue] = useState(settings.managerPattern || '');\n  const [confirmPattern, setConfirmPattern] = useState('');", 'pattern form state'],
  ['      await onUpdateSettings({managerPin: newPin});', "      await onUpdateSettings({managerPin: newPin, lockMode: 'pin'});", 'switch back to PIN'],
  ['  const handleRunTest = () => {', "  const handleSavePattern = async (e: React.FormEvent) => {\n    e.preventDefault();\n    if (oldPin !== settings.managerPin) { setPinError('رمز PIN الحالي غير صحيح لتأكيد التغيير'); return; }\n    if (!/^[1-9]{4,9}$/.test(patternValue) || new Set(patternValue).size !== patternValue.length) { setPinError('النمط يجب أن يتكون من 4 إلى 9 نقاط مختلفة'); return; }\n    if (patternValue !== confirmPattern) { setPinError('النمط وتأكيده غير متطابقين'); return; }\n    setSavingPin(true); setPinError('');\n    try { await onUpdateSettings({lockMode: 'pattern', managerPattern: patternValue}); setOldPin(''); setPatternValue(''); setConfirmPattern(''); onNotify('تم تفعيل نمط الدخول بنجاح', 'success'); }\n    finally { setSavingPin(false); }\n  };\n\n  const handleRunTest = () => {", 'save pattern handler'],
  ['        </form>\n      </div>\n\n      {/* Accounting Rollover Verification Test */}', '        </form>\n        <form onSubmit={(e) => void handleSavePattern(e)} className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-3">\n          <h2 className="text-base font-extrabold text-slate-900">إعداد نمط القفل</h2>\n          <p className="text-xs text-slate-500">أدخل ترتيب نقاط من 4 إلى 9 أرقام مختلفة (1 إلى 9)، ويلزم رمز PIN الحالي للتغيير.</p>\n          <input type="password" inputMode="numeric" value={patternValue} onChange={(e) => setPatternValue(e.target.value.replace(/[^1-9]/g, "").slice(0,9))} placeholder="مثال: 13579" className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-center font-bold tracking-widest" dir="ltr" />\n          <input type="password" inputMode="numeric" value={confirmPattern} onChange={(e) => setConfirmPattern(e.target.value.replace(/[^1-9]/g, "").slice(0,9))} placeholder="تأكيد النمط" className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-center font-bold tracking-widest" dir="ltr" />\n          <button type="submit" disabled={savingPin} className="min-h-[44px] w-full rounded-xl bg-[#0B6E99] text-white text-sm font-bold">حفظ وتفعيل النمط</button>\n        </form>\n      </div>\n\n      {/* Accounting Rollover Verification Test */}', 'pattern settings form']
]);
edit('src/components/StatementModal.tsx', [
  ["  const [savingPay, setSavingPay] = useState(false);", "  const [savingPay, setSavingPay] = useState(false);\n  const [receiptPayment, setReceiptPayment] = useState<Payment | null>(null);", 'receipt state'],
  ['                            <button\n                              type="button"\n                              onClick={() =>\n                                setConfirmDelete({', '                            <button type="button" onClick={() => setReceiptPayment(p)} title="عرض سند القبض" className="min-h-[32px] px-2 rounded-lg bg-emerald-100 text-emerald-800 text-[11px] font-bold">سند قبض</button>\n                            <button\n                              type="button"\n                              onClick={() =>\n                                setConfirmDelete({', 'receipt action']
]);
{
  const path = root + '/src/components/StatementModal.tsx';
  let source = fs.readFileSync(path, 'utf8');
  const marker = '      <ConfirmModal\n';
  const receipt = '      {receiptPayment && (\n        <div className="fixed inset-0 z-[70] bg-slate-900/60 flex items-center justify-center p-4" role="dialog" aria-modal="true">\n          <div className="w-full max-w-sm bg-white rounded-2xl shadow-2xl p-5">\n            <div className="border-2 border-emerald-700 rounded-xl p-5 text-center space-y-3">\n              <div className="text-emerald-800 font-extrabold text-lg">{state.settings.companyName}</div>\n              <div className="text-sm font-bold border-y border-dashed border-slate-300 py-2">سند قبض</div>\n              <div className="text-right text-sm space-y-2"><p>استلمنا من: <strong>{customer?.fullName}</strong></p><p>المبلغ: <strong className="text-emerald-700">{formatCurrency(receiptPayment.amount)}</strong></p><p>التاريخ: <strong>{formatArabicDate(receiptPayment.date)}</strong></p><p>رقم السند: <strong>{receiptPayment.invoiceNumber}</strong></p>{receiptPayment.note && <p>البيان: {receiptPayment.note}</p>}</div>\n              <div className="text-xs text-slate-500 pt-2 border-t border-dashed">شكراً لثقتكم وتعاونكم معنا</div>\n            </div>\n            <div className="grid grid-cols-2 gap-2 mt-4 no-print"><button type="button" onClick={() => window.print()} className="min-h-[42px] rounded-xl bg-emerald-700 text-white text-sm font-bold">طباعة السند</button><button type="button" onClick={() => setReceiptPayment(null)} className="min-h-[42px] rounded-xl border border-slate-300 text-slate-700 text-sm font-bold">رجوع</button></div>\n          </div>\n        </div>\n      )}\n\n';
  if (!source.includes(marker)) throw new Error('Receipt modal insertion point missing');
  source = source.replace(marker, receipt + marker);
  fs.writeFileSync(path, source);
}
edit('src/App.tsx', [
  ['onLock={() => setUnlocked(false)}', 'onLock={() => { if (state.settings.lockEnabled !== false) setUnlocked(false); }}', 'respect disabled lock'],
  ['onLock={() => setUnlocked(false)}', 'onLock={() => { if (state.settings.lockEnabled !== false) setUnlocked(false); }}', 'respect disabled lock in settings']
]);
edit('src/components/StatementModal.tsx', [
  ['<div className="grid grid-cols-2 gap-2 mt-4 no-print">', '<div className="grid grid-cols-3 gap-2 mt-4 no-print">', 'receipt SMS layout'],
  ['<button type="button" onClick={() => setReceiptPayment(null)}', '<a href={\'sms:\' + (customer?.phone || \'\') + \'?body=\' + encodeURIComponent(\'تم استلام \' + formatCurrency(receiptPayment.amount) + \' منكم. المتبقي عليكم: \' + formatCurrency(summary?.balance || 0) + \'. شكراً لتعاونكم معنا.\')} className="min-h-[42px] rounded-xl bg-indigo-600 text-white text-sm font-bold flex items-center justify-center">إرسال SMS</a><button type="button" onClick={() => setReceiptPayment(null)}', 'receipt SMS action']
]);
console.log('Pattern lock, recovery code, and payment receipt added.');
