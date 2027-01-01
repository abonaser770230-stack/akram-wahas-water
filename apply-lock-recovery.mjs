import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve(process.argv[2]||'.');
function patch(file,before,after,label){const p=path.join(root,file);let s=fs.readFileSync(p,'utf8');if(s.includes(after))return;if(!s.includes(before))throw Error('Missing lock-security patch '+file+': '+label);fs.writeFileSync(p,s.replace(before,after));}
patch('src/types.ts','  managerPattern?: string;','  managerPattern?: string;\n  managerRecoverySalt?: string;\n  managerRecoveryHash?: string;','recovery fields');
const recovery=`const bytesToHex=(bytes:Uint8Array)=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('').toUpperCase();
async function digest(value:string):Promise<string>{
  if(!globalThis.crypto?.subtle)throw new Error('Secure cryptography is unavailable on this device');
  const result=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
  return bytesToHex(new Uint8Array(result));
}
export async function createRecoveryCredential():Promise<{code:string;salt:string;hash:string}>{
  if(!globalThis.crypto?.getRandomValues)throw new Error('Secure random generator is unavailable on this device');
  const codeBytes=new Uint8Array(16),saltBytes=new Uint8Array(16);
  globalThis.crypto.getRandomValues(codeBytes);globalThis.crypto.getRandomValues(saltBytes);
  const code=bytesToHex(codeBytes),salt=bytesToHex(saltBytes);
  return {code,salt,hash:await digest(salt+':'+code)};
}
export async function verifyRecoveryCredential(code:string,salt?:string,expectedHash?:string):Promise<boolean>{
  if(!salt||!expectedHash||!/^[A-F0-9]{32}$/.test(code.trim().toUpperCase()))return false;
  try{const actual=await digest(salt+':'+code.trim().toUpperCase());if(actual.length!==expectedHash.length)return false;let diff=0;for(let i=0;i<actual.length;i++)diff|=actual.charCodeAt(i)^expectedHash.charCodeAt(i);return diff===0;}catch{return false;}
}
`;
fs.writeFileSync(path.join(root,'src/utils/recovery.ts'),recovery);
patch('src/components/LockScreen.tsx',"import type {Settings} from '../types';","import type {Settings} from '../types';\nimport {verifyRecoveryCredential} from '../utils/recovery';",'recovery import');
patch('src/components/LockScreen.tsx',"  const [recoveryCode, setRecoveryCode] = useState('');","  const [recoveryCode, setRecoveryCode] = useState('');\n  const [recoveryBusy, setRecoveryBusy] = useState(false);",'recovery busy state');
patch('src/components/LockScreen.tsx','  const handleDigit = (digit: string) => {',`  const handleRecoverySubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (recoveryBusy) return;
    setRecoveryBusy(true); setError('');
    try {
      const valid = await verifyRecoveryCredential(recoveryCode, settings.managerRecoverySalt, settings.managerRecoveryHash);
      if (!valid) { setError('مفتاح الاسترداد غير صحيح'); return; }
      await onRecoveryUnlock();
      setRecoveryCode('');
    } catch { setError('تعذر التحقق من مفتاح الاسترداد'); }
    finally { setRecoveryBusy(false); }
  };

  const handleDigit = (digit: string) => {`,'recovery verification handler');
const oldSubmit='onSubmit={(e) => { e.preventDefault(); if (recoveryCode === "771303316") void onRecoveryUnlock(); else setError("رمز الاسترداد غير صحيح"); }}';
const newSubmit='onSubmit={(e) => void handleRecoverySubmit(e)}';
let lock=fs.readFileSync(path.join(root,'src/components/LockScreen.tsx'),'utf8');
if(!lock.includes(newSubmit)){if(!lock.includes(oldSubmit))throw Error('Hard-coded recovery submit handler not found');lock=lock.replaceAll(oldSubmit,newSubmit);}
const oldInput='type="password" inputMode="numeric" value={recoveryCode} onChange={(e) => setRecoveryCode(e.target.value.replace(/\\D/g, "").slice(0,9))}';
const newInput='type="text" autoCapitalize="characters" maxLength={32} value={recoveryCode} onChange={(e) => setRecoveryCode(e.target.value.replace(/[^a-fA-F0-9]/g, "").toUpperCase().slice(0,32))}';
if(lock.includes(oldInput))lock=lock.replaceAll(oldInput,newInput);
if(lock.includes('recoveryCode === "771303316"'))throw Error('Hard-coded recovery code remains in LockScreen');
lock=lock.replaceAll('recoveryOpen && <form','recoveryOpen && settings.managerRecoveryHash && settings.managerRecoverySalt && <form');
const noKey='<p className="mt-3 text-center text-xs text-amber-800">لم يتم إعداد مفتاح استرداد لهذا الجهاز. إذا كان التطبيق مفتوحاً، أنشئ مفتاحاً من صفحة الإعدادات أولاً.</p>';
lock=lock.replaceAll('            {recoveryOpen && settings.managerRecoveryHash && settings.managerRecoverySalt && <form', '            {recoveryOpen && (!settings.managerRecoveryHash || !settings.managerRecoverySalt) && '+noKey+'}\n            {recoveryOpen && settings.managerRecoveryHash && settings.managerRecoverySalt && <form');
lock=lock.replaceAll('                {recoveryOpen && settings.managerRecoveryHash && settings.managerRecoverySalt && <form', '                {recoveryOpen && (!settings.managerRecoveryHash || !settings.managerRecoverySalt) && '+noKey+'}\n                {recoveryOpen && settings.managerRecoveryHash && settings.managerRecoverySalt && <form');
fs.writeFileSync(path.join(root,'src/components/LockScreen.tsx'),lock);
patch('src/components/SettingsView.tsx',"import {PWAInstallButton} from './PWAInstallButton';","import {PWAInstallButton} from './PWAInstallButton';\nimport {createRecoveryCredential} from '../utils/recovery';",'settings recovery import');
patch('src/components/SettingsView.tsx',"  const [confirmPattern, setConfirmPattern] = useState('');","  const [confirmPattern, setConfirmPattern] = useState('');\n  const [recoveryPin, setRecoveryPin] = useState('');\n  const [recoveryCode, setRecoveryCode] = useState('');\n  const [generatingRecovery, setGeneratingRecovery] = useState(false);",'recovery setup state');
patch('src/components/SettingsView.tsx','  const handleRunTest = () => {',`  const handleGenerateRecovery = async () => {
    if (recoveryPin !== settings.managerPin) { setPinError('أدخل رمز PIN الحالي الصحيح لتأكيد إنشاء مفتاح الاسترداد'); return; }
    setGeneratingRecovery(true); setPinError(''); setRecoveryCode('');
    try {
      const credential = await createRecoveryCredential();
      await onUpdateSettings({managerRecoverySalt: credential.salt, managerRecoveryHash: credential.hash});
      setRecoveryCode(credential.code); setRecoveryPin('');
      onNotify('تم إنشاء مفتاح الاسترداد. احفظه خارج الهاتف الآن؛ لن يُعرض مرة أخرى بعد مغادرة الصفحة.', 'success');
    } catch { onNotify('تعذر إنشاء مفتاح الاسترداد على هذا الجهاز', 'error'); }
    finally { setGeneratingRecovery(false); }
  };

  const handleRunTest = () => {`,'generate recovery handler');
const anchor=`        <form onSubmit={(e) => void handleSavePattern(e)} className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-3">
          <h2 className="text-base font-extrabold text-slate-900">إعداد نمط القفل</h2>
          <p className="text-xs text-slate-500">أدخل ترتيب نقاط من 4 إلى 9 أرقام مختلفة (1 إلى 9)، ويلزم رمز PIN الحالي للتغيير.</p>
          <input type="password" inputMode="numeric" value={patternValue} onChange={(e) => setPatternValue(e.target.value.replace(/[^1-9]/g, "").slice(0,9))} placeholder="مثال: 13579" className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-center font-bold tracking-widest" dir="ltr" />
          <input type="password" inputMode="numeric" value={confirmPattern} onChange={(e) => setConfirmPattern(e.target.value.replace(/[^1-9]/g, "").slice(0,9))} placeholder="تأكيد النمط" className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-center font-bold tracking-widest" dir="ltr" />
          <button type="submit" disabled={savingPin} className="min-h-[44px] w-full rounded-xl bg-[#087E8B] text-white text-sm font-bold">حفظ وتفعيل النمط</button>
        </form>`;
const add=anchor+`
        <section className="lg:col-span-12 rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:p-6 space-y-3">
          <h2 className="text-base font-extrabold text-amber-950">مفتاح استرداد القفل الآمن</h2>
          <p className="text-xs leading-6 text-amber-900">أنشئ مفتاحاً عشوائياً خاصاً بك من 32 خانة. يُحفظ بصمة مشفرة فقط، ويُعرض المفتاح مرة واحدة. اكتبه في مكان آمن خارج الهاتف ولا تشاركه مع أحد.</p>
          <div className="flex flex-col sm:flex-row gap-2">
            <input type="password" inputMode="numeric" maxLength={4} value={recoveryPin} onChange={e=>setRecoveryPin(e.target.value.replace(/\\D/g,'').slice(0,4))} placeholder="رمز PIN الحالي" className="min-h-[44px] flex-1 rounded-xl border border-amber-300 bg-white px-3 text-center font-bold tracking-widest" dir="ltr"/>
            <button type="button" disabled={generatingRecovery||!recoveryPin} onClick={()=>void handleGenerateRecovery()} className="min-h-[44px] rounded-xl bg-amber-800 px-5 text-sm font-bold text-white disabled:opacity-50">{generatingRecovery?'جاري الإنشاء...':settings.managerRecoveryHash?'إنشاء مفتاح جديد':'إنشاء مفتاح استرداد'}</button>
          </div>
          {recoveryCode && <div className="rounded-xl border border-amber-300 bg-white p-3"><p className="text-xs font-bold text-amber-900">احفظ هذا المفتاح الآن. لن يمكن استرجاعه من التطبيق بعد إغلاق هذه الصفحة:</p><p dir="ltr" className="mt-2 break-all select-all text-center font-mono text-lg font-extrabold tracking-wider text-slate-900">{recoveryCode}</p></div>}
          {settings.managerRecoveryHash && !recoveryCode && <p className="text-xs font-semibold text-emerald-800">تم إعداد مفتاح استرداد. لا يمكن عرض المفتاح المحفوظ؛ يمكنك إنشاء مفتاح جديد بعد تأكيد PIN الحالي.</p>}
        </section>`;
patch('src/components/SettingsView.tsx',anchor,add,'recovery key settings card');
patch('src/components/SettingsView.tsx',"await onUpdateSettings({managerPin: newPin, lockMode: 'pin'});","await onUpdateSettings({managerPin: newPin, lockMode: 'pin', lockEnabled: true});",'re-enable lock after PIN reset');
patch('src/components/SettingsView.tsx',"await onUpdateSettings({lockMode: 'pattern', managerPattern: patternValue});","await onUpdateSettings({lockMode: 'pattern', managerPattern: patternValue, lockEnabled: true});",'re-enable lock after pattern reset');
patch('src/App.tsx',"notify('تم تعطيل القفل بعد التحقق من رمز الاسترداد', 'success');","notify('تم التحقق من مفتاح الاسترداد. عيّن رمز PIN جديداً من الإعدادات لإعادة تفعيل القفل.', 'success');",'recovery next step');

const recoveryTest=`import test from 'node:test';
import assert from 'node:assert/strict';
import {createRecoveryCredential,verifyRecoveryCredential} from '../src/utils/recovery';
test('recovery key is random, 128-bit hex, and validates only the matching key',async()=>{const a=await createRecoveryCredential();const b=await createRecoveryCredential();assert.match(a.code,/^[A-F0-9]{32}$/);assert.notEqual(a.code,b.code);assert.equal(await verifyRecoveryCredential(a.code,a.salt,a.hash),true);assert.equal(await verifyRecoveryCredential(b.code,a.salt,a.hash),false);assert.equal(await verifyRecoveryCredential('771303316',a.salt,a.hash),false);});
`;
fs.writeFileSync(path.join(root,'tests/recovery.test.ts'),recoveryTest);
console.log('Replaced public hard-coded recovery bypass with one-time random 128-bit recovery key.');
