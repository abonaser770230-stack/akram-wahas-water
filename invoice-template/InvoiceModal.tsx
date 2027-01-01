import React, {useEffect, useRef, useState} from 'react';
import {toBlob} from 'html-to-image';
import {Capacitor} from '@capacitor/core';
import {Directory, Filesystem} from '@capacitor/filesystem';
import {Share} from '@capacitor/share';
import {FileDown, ImageDown, MessageCircle, Printer, X} from 'lucide-react';
import type {Customer, Payment, Reading, Settings} from '../types';
import {buildWhatsAppInvoiceUrl, formatArabicDate, formatCurrency, formatMonthLabel, formatNumber, formatYemeniPhoneDisplay} from '../utils/format';

interface InvoiceModalProps {
  open: boolean;
  reading: Reading | null;
  customer: Customer | null;
  payments: Payment[];
  settings: Settings;
  onClose: () => void;
}

export const InvoiceModal: React.FC<InvoiceModalProps> = ({open, reading, customer, payments, settings, onClose}) => {
  const invoiceRef = useRef<HTMLDivElement>(null);
  const [savingImage, setSavingImage] = useState(false);
  const [printedAt, setPrintedAt] = useState<Date | null>(null);
  const [imageMessage, setImageMessage] = useState('');

  useEffect(() => {
    if (!open) return;
    document.body.classList.add('printing-modal', 'printing-a6');
    return () => document.body.classList.remove('printing-modal', 'printing-a6');
  }, [open]);

  if (!open || !reading || !customer) return null;

  const customerPayments = payments.filter(p => p.customerId === customer.id && !p.voidedAt);
  const paidCumulative = customerPayments.filter(p => p.readingId === reading.id || p.date <= reading.date).reduce((sum, p) => sum + p.amount, 0);
  const displayTotalPaid = typeof reading.totalPaidBeforeSnapshot === 'number'
    ? Math.max(reading.totalPaidBeforeSnapshot + reading.paidNow, paidCumulative)
    : paidCumulative;
  const consumptionValue = reading.consumption * reading.unitPrice;
  const whatsappUrl = buildWhatsAppInvoiceUrl(settings, customer, reading, displayTotalPaid);
  const smsBody = [settings.companyName + ' - إشعار سداد', 'الزبون: ' + customer.fullName, 'المبلغ المدفوع: ' + formatCurrency(reading.paidNow), 'المتبقي عليكم: ' + formatCurrency(reading.newBalance), 'شكراً لتعاونكم معنا.'].join('\n');
  const smsUrl = 'sms:' + (customer.phone || '') + '?body=' + encodeURIComponent(smsBody);

  const handlePrint = () => {
    const oldTitle = document.title;
    document.title = `فاتورة_${customer.fullName}_${reading.month}`;
    setPrintedAt(new Date());
    window.setTimeout(() => {
      window.print();
      window.setTimeout(() => { document.title = oldTitle; }, 400);
    }, 100);
  };

  const handleSaveImage = async () => {
    if (!invoiceRef.current || savingImage) return;
    setSavingImage(true);
    setImageMessage('');
    try {
      await document.fonts.ready;
      await Promise.all(Array.from(invoiceRef.current.querySelectorAll('img')).map(img => img.decode().catch(() => undefined)));
      const blob = await toBlob(invoiceRef.current, {pixelRatio: 3, backgroundColor: '#fff', cacheBust: true});
      if (!blob) throw new Error('Image creation failed');
      const safeName = customer.fullName.replace(/[\\/:*?"<>|]/g, '-');
      const fileName = `فاتورة-${safeName}-${reading.month}.png`;
      if (Capacitor.isNativePlatform()) {
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onerror = () => reject(new Error('File read failed'));
          reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
          reader.readAsDataURL(blob);
        });
        const saved = await Filesystem.writeFile({path: fileName, data: base64, directory: Directory.Cache});
        await Share.share({title: 'فاتورة المياه', text: 'فاتورة المياه', files: [saved.uri], dialogTitle: 'حفظ أو مشاركة الفاتورة'});
        setImageMessage('اختر تطبيق الصور أو المعرض من قائمة المشاركة لحفظ الفاتورة.');
      } else {
        const file = new File([blob], fileName, {type: 'image/png'});
        if (navigator.canShare?.({files: [file]}) && navigator.share) {
          await navigator.share({files: [file], title: 'فاتورة المياه'});
          setImageMessage('تم فتح قائمة المشاركة لصورة الفاتورة.');
        } else {
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = fileName;
          document.body.appendChild(link);
          link.click();
          link.remove();
          window.setTimeout(() => URL.revokeObjectURL(url), 2000);
          setImageMessage('تم تنزيل صورة PNG. افتحها من التنزيلات واحفظها في الاستوديو.');
        }
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') setImageMessage('أُلغيت المشاركة.');
      else {
        console.error('Invoice image export failed:', error);
        setImageMessage('تعذر تجهيز الصورة. أعد المحاولة أو استخدم الطباعة/PDF.');
      }
    } finally {
      setSavingImage(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-start justify-center overflow-y-auto p-3 sm:p-6 print-only-root" role="dialog" aria-modal="true">
      <div className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-auto print-only-root">
        <div className="flex items-center justify-between px-4 py-3 border-b bg-slate-50 no-print">
          <h2 className="text-sm font-bold">معاينة الفاتورة</h2>
          <button type="button" onClick={onClose} aria-label="إغلاق" className="min-h-9 min-w-9 flex items-center justify-center"><X className="h-4 w-4"/></button>
        </div>
        <div className="p-3 sm:p-5 bg-slate-100 print:bg-white">
          <div ref={invoiceRef} className="print-a6 mx-auto bg-white text-slate-900 border-2 border-[#244d7d] p-3 sm:p-4" dir="rtl">
            <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 border-b-2 border-[#244d7d] pb-3 text-center text-[#244d7d]">
              <div className="leading-relaxed">
                <p className="text-[12px] font-black">{settings.companyName || 'مشروع المياه النقية'}</p>
                <p className="text-[10px] font-bold">للمياه وخدماتها</p>
                <p className="text-[10px] font-bold">المدير: {settings.managerName || 'أكرم وهاس'}</p>
                {settings.companyPhone && <p className="text-[10px]" dir="ltr">{settings.companyPhone}</p>}
                {settings.companyAddress && <p className="text-[9px]">{settings.companyAddress}</p>}
              </div>
              <div className="flex flex-col items-center gap-1">
                <img src="/icon.svg" alt="شعار المؤسسة" className="w-[68px] h-[68px] object-contain" crossOrigin="anonymous"/>
                <span className="bg-[#244d7d] text-white text-[10px] font-black px-3 py-1">فاتورة مياه</span>
              </div>
              <div className="text-[10px] leading-relaxed">
                <b className="block text-[12px]">التاريخ</b>
                <span className="text-slate-800">{formatArabicDate(reading.date)}</span>
                {printedAt && <><b className="block mt-1">تاريخ الطباعة</b><span className="text-slate-800">{new Intl.DateTimeFormat('ar-YE', {dateStyle: 'short', timeStyle: 'short'}).format(printedAt)}</span></>}
                <b className="block mt-1">رقم الفاتورة</b>
                <strong className="block text-red-700 text-[16px]" dir="ltr">{reading.invoiceNumber || '—'}</strong>
              </div>
            </header>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 py-2 text-[11px] border-b border-dotted border-[#244d7d]">
              <p><b className="text-[#244d7d]">اسم المشترك:</b> {customer.fullName}</p>
              <p><b className="text-[#244d7d]">رقم العداد:</b> {reading.meterNumberSnapshot || customer.meterNumber}</p>
              <p><b className="text-[#244d7d]">الشهر:</b> {formatMonthLabel(reading.month)}</p>
              <p><b className="text-[#244d7d]">المطلوب من الأخ:</b> {customer.fullName}</p>
            </div>
            <div className="mt-2 overflow-hidden border border-[#244d7d]">
              <table className="w-full table-fixed border-collapse text-center text-[9px] leading-tight">
                <thead className="bg-[#eaf0f7] text-[#244d7d] font-black"><tr>
                  {['رقم العداد','القراءة السابقة','القراءة الحالية','فارق القراءة','سعر الوحدة','المتأخرات','الإجمالي'].map(label => <th key={label} className="border border-[#244d7d] px-0.5 py-2 align-middle">{label}</th>)}
                </tr></thead>
                <tbody><tr className="font-bold text-[10px]">
                  <td className="border border-[#244d7d] px-0.5 py-3 break-words">{reading.meterNumberSnapshot || customer.meterNumber}</td>
                  <td className="border border-[#244d7d] px-0.5 py-3">{formatNumber(reading.oldReading)}</td>
                  <td className="border border-[#244d7d] px-0.5 py-3">{formatNumber(reading.newReading)}</td>
                  <td className="border border-[#244d7d] px-0.5 py-3">{formatNumber(reading.consumption)}</td>
                  <td className="border border-[#244d7d] px-0.5 py-3">{formatCurrency(reading.unitPrice)}</td>
                  <td className="border border-[#244d7d] px-0.5 py-3">{formatCurrency(reading.oldBalance)}</td>
                  <td className="border border-[#244d7d] px-0.5 py-3 text-red-700">{formatCurrency(reading.totalDue)}</td>
                </tr></tbody>
              </table>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2 text-[10px]">
              <div className="border border-[#244d7d] p-2 space-y-1">
                <p className="flex justify-between"><span>قيمة الاستهلاك</span><b>{formatCurrency(consumptionValue)}</b></p>
                {reading.monthlySubscriptionAmount !== undefined && <p className="flex justify-between"><span>الاشتراك الشهري</span><b>{formatCurrency(reading.monthlySubscriptionAmount)}</b></p>}
                <p className="flex justify-between"><span>إجمالي المدفوع سابقاً</span><b>{formatCurrency(displayTotalPaid)}</b></p>
                <p className="flex justify-between"><span>المدفوع الآن</span><b>{formatCurrency(reading.paidNow)}</b></p>
              </div>
              <div className="border-2 border-[#244d7d] p-2 flex flex-col justify-center text-center">
                <b className="text-[#244d7d]">المبلغ المطلوب سداده</b>
                <strong className="text-[17px] text-red-700">{formatCurrency(reading.totalDue)}</strong>
                <span className="border-t border-dotted border-[#244d7d] mt-1 pt-1">المتبقي: <b>{formatCurrency(reading.newBalance)}</b></span>
              </div>
            </div>
            {reading.note && <p className="mt-2 border-t border-dotted border-[#244d7d] pt-2 text-[10px]"><b className="text-[#244d7d]">ملاحظات:</b> {reading.note}</p>}
            <footer className="mt-3 pt-2 border-t border-[#244d7d] text-[9px]">
              <p className="font-bold text-center text-[#244d7d] mb-3">يرجى سرعة التسديد (فوراً) · المشروع غير مسؤول عن أي مبالغ تُسلم بدون سندات رسمية.</p>
              <div className="grid grid-cols-2 gap-6 text-center">
                <div><p>اسم المستلم: __________________</p><p className="mt-3">التوقيع: __________________</p></div>
                <div><p>المحاسب: __________________</p><p className="mt-3">الختم: __________________</p></div>
              </div>
            </footer>
          </div>
        </div>
        <div className="px-4 sm:px-5 pb-5 space-y-2.5 no-print">
          {customer.phone && <p className="text-[11px] text-slate-500 text-center">رقم الواتساب: <b dir="ltr">{formatYemeniPhoneDisplay(customer.phone)}</b></p>}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <button type="button" onClick={handlePrint} className="min-h-[44px] rounded-xl bg-[#0B6E99] text-white text-xs font-bold flex flex-col items-center justify-center gap-1"><Printer className="h-4 w-4"/><span>طباعة ورقي</span></button>
            <button type="button" onClick={handlePrint} className="min-h-[44px] rounded-xl border text-xs font-bold flex flex-col items-center justify-center gap-1"><FileDown className="h-4 w-4"/><span>حفظ PDF</span></button>
            <button type="button" onClick={handleSaveImage} disabled={savingImage} className="min-h-[44px] rounded-xl bg-[#244d7d] text-white text-xs font-bold disabled:opacity-60 flex flex-col items-center justify-center gap-1"><ImageDown className="h-4 w-4"/><span>{savingImage ? 'جارٍ تجهيز الصورة...' : 'حفظ صورة'}</span></button>
            <a href={smsUrl} className="min-h-[44px] rounded-xl bg-indigo-600 text-white text-xs font-bold flex flex-col items-center justify-center gap-1"><MessageCircle className="h-4 w-4"/><span>إرسال SMS</span></a>
            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="min-h-[44px] rounded-xl bg-emerald-600 text-white text-xs font-bold flex flex-col items-center justify-center gap-1"><MessageCircle className="h-4 w-4"/><span>إرسال واتساب</span></a>
          </div>
          {imageMessage && <p role="status" className="text-[11px] text-center text-slate-600">{imageMessage}</p>}
        </div>
      </div>
    </div>
  );
};
