import React, {useState} from 'react';
import {ArrowLeftRight, AlertTriangle, Loader2, X} from 'lucide-react';
import type {Customer} from '../types';

interface Props {
  open: boolean;
  customer: Customer | null;
  onClose: () => void;
  onConfirm: (data: {oldCustomerId: string; fullName: string; phone: string; address: string; openingReading: number; note: string}) => Promise<{ok: boolean; error?: string}>;
}

export const MeterTransferModal: React.FC<Props> = ({open, customer, onClose, onConfirm}) => {
  const [fullName,setFullName]=useState('');
  const [phone,setPhone]=useState('');
  const [address,setAddress]=useState('');
  const [openingReading,setOpeningReading]=useState('0');
  const [note,setNote]=useState('');
  const [error,setError]=useState('');
  const [saving,setSaving]=useState(false);
  if(!open||!customer)return null;
  const submit=async(e:React.FormEvent)=>{
    e.preventDefault();
    if(!fullName.trim()){setError('أدخل اسم المالك الجديد');return;}
    const n=Number(openingReading);
    if(!Number.isFinite(n)||n<0){setError('أدخل قراءة افتتاحية صحيحة');return;}
    setSaving(true);setError('');
    try {
      const result=await onConfirm({oldCustomerId:customer.id,fullName,phone,address,openingReading:n,note});
      if(!result.ok){setError(result.error||'تعذر نقل العداد');return;}
      setFullName('');setPhone('');setAddress('');setOpeningReading('0');setNote('');onClose();
    } finally {setSaving(false);}
  };
  return <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4" role="dialog" aria-modal="true">
    <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2"><ArrowLeftRight className="h-5 w-5 text-amber-700"/><h2 className="font-extrabold text-slate-900">نقل العداد إلى مالك جديد</h2></div>
        <button type="button" onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100" aria-label="إغلاق"><X className="h-4 w-4"/></button>
      </div>
      <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm">
        <p className="font-bold">المالك السابق: {customer.fullName}</p><p>العداد: <b dir="ltr">{customer.meterNumber}</b></p>
        <p className="mt-1 flex items-start gap-2 text-amber-900"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0"/>سيبقى دين المالك السابق وملفاته كما هي. سيبدأ المالك الجديد حساباً مستقلاً دون ترحيل أي رصيد.</p>
      </div>
      <form onSubmit={(e)=>void submit(e)} className="mt-4 space-y-3">
        <label className="block text-sm font-semibold">اسم المالك الجديد *<input value={fullName} onChange={e=>setFullName(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3 font-normal" required autoFocus/></label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block text-sm font-semibold">رقم الهاتف<input value={phone} onChange={e=>setPhone(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3 font-normal" dir="ltr"/></label>
          <label className="block text-sm font-semibold">القراءة الافتتاحية *<input type="number" min="0" step="any" value={openingReading} onChange={e=>setOpeningReading(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3 font-normal" dir="ltr" required/></label>
        </div>
        <label className="block text-sm font-semibold">العنوان<input value={address} onChange={e=>setAddress(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3 font-normal"/></label>
        <label className="block text-sm font-semibold">ملاحظة النقل<textarea value={note} onChange={e=>setNote(e.target.value)} rows={2} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-normal"/></label>
        {error&&<p className="rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}
        <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={onClose} disabled={saving} className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold">إلغاء</button><button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-amber-700 px-5 py-3 text-sm font-bold text-white disabled:opacity-60">{saving&&<Loader2 className="h-4 w-4 animate-spin"/>}{saving?'جارٍ النقل...':'تأكيد نقل العداد'}</button></div>
      </form>
    </div>
  </div>;
};
