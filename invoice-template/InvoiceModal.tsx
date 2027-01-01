import React, {useEffect, useRef, useState} from 'react';
import {toBlob} from 'html-to-image';
import {Capacitor} from '@capacitor/core';
import {Directory, Filesystem} from '@capacitor/filesystem';
import {Share} from '@capacitor/share';
import {FileDown, ImageDown, MessageCircle, Printer, X} from 'lucide-react';
import type {Customer, Payment, Reading, Settings} from '../types';
import {buildWhatsAppInvoiceUrl, formatArabicDate, formatCurrency, formatNumber, formatYemeniPhoneDisplay} from '../utils/format';

interface InvoiceModalProps {
  open: boolean;
  reading: Reading | null;
  customer: Customer | null;
  payments: Payment[];
  settings: Settings;
  onClose: () => void;
}

const paperStyle: React.CSSProperties = {
  position: 'relative',
  width: '100%',
  aspectRatio: '1536 / 987',
  backgroundImage: 'url(/water_invoice_design.png)',
  backgroundSize: '100% 100%',
  backgroundRepeat: 'no-repeat',
  overflow: 'hidden',
  color: '#102c3b',
  direction: 'rtl',
};

const fieldStyle: React.CSSProperties = {
  position: 'absolute',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  textAlign: 'center',
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  fontWeight: 800,
  lineHeight: 1.15,
  color: '#102c3b',
};

export const InvoiceModal: React.FC<InvoiceModalProps> = ({open, reading, customer, payments, settings, onClose}) => {
  const invoiceRef = useRef<HTMLDivElement>(null);
  const [savingImage, setSavingImage] = useState(false);
  const [imageMessage, setImageMessage] = useState('');
  const [printedAt, setPrintedAt] = useState('');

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
  const whatsappUrl = buildWhatsAppInvoiceUrl(settings, customer, reading, displayTotalPaid);
  const smsBody = [settings.companyName + ' - إشعار سداد', 'الزبون: ' + customer.fullName, 'المبلغ المدفوع: ' + formatCurrency(reading.paidNow), 'المتبقي عليكم: ' + formatCurrency(reading.newBalance), 'شكراً لتعاونكم معنا.'].join('\n');
  const smsUrl = 'sms:' + (customer.phone || '') + '?body=' + encodeURIComponent(smsBody);

  const handlePrint = () => {
    const oldTitle = document.title;
    setPrintedAt(new Intl.DateTimeFormat('ar-YE', {dateStyle: 'short', timeStyle: 'short'}).format(new Date()));
    document.title = `فاتورة_${customer.fullName}_${reading.invoiceNumber || ''}`;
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
      const blob = await toBlob(invoiceRef.current, {pixelRatio: 3, backgroundColor: '#fff', cacheBust: true});
      if (!blob) throw new Error('Image creation failed');
      const safeName = customer.fullName.replace(/[\\\\/:*?"<>|]/g, '-');
      const fileName = `فاتورة-${safeName}-${reading.invoiceNumber || 'بدون-رقم'}.png`;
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
          setImageMessage('تم تنزيل صورة PNG.');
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

  const cell = (left: string, width: string, value: React.ReactNode, key: string) => (
    <div key={key} style={{...fieldStyle, left, width, top: '44.05%', height: '7.65%', fontSize: 'clamp(9px, 1.05vw, 15px)', padding: '0 0.35%'}}>
      {value}
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-start justify-center overflow-y-auto p-2 sm:p-5 print-only-root" role="dialog" aria-modal="true">
      <div className="w-full max-w-6xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-auto print-only-root">
        <div className="flex items-center justify-between px-4 py-3 border-b bg-slate-50 no-print">
          <h2 className="text-sm font-bold">معاينة الفاتورة</h2>
          <button type="button" onClick={onClose} aria-label="إغلاق" className="min-h-9 min-w-9 flex items-center justify-center"><X className="h-4 w-4"/></button>
        </div>
        <div className="p-2 sm:p-4 bg-slate-100 print:bg-white">
          <div ref={invoiceRef} className="invoice-paper mx-auto bg-white" style={paperStyle} dir="rtl">
            <div style={{...fieldStyle, left: '23.5%', width: '13.5%', top: '8.0%', height: '6.2%', flexDirection: 'column', gap: '2px', fontSize: 'clamp(10px, 1.05vw, 15px)'}}>
              <span>{formatArabicDate(reading.date)}</span>
              {printedAt && <span style={{fontSize: 'clamp(7px, 0.72vw, 10px)', fontWeight: 700}}>طباعة: {printedAt}</span>}
            </div>
            <div aria-hidden="true" style={{position: 'absolute', left: '21.2%', width: '7.6%', top: '15.9%', height: '4.2%', background: '#fff'}} />
            <div style={{...fieldStyle, left: '21.2%', width: '7.6%', top: '15.9%', height: '4.2%', color: '#c7353b', fontSize: 'clamp(17px, 2.15vw, 31px)', letterSpacing: '0.12em', direction: 'ltr'}}>
              {reading.invoiceNumber || '—'}
            </div>
            <div style={{...fieldStyle, left: '15.5%', width: '67.5%', top: '29.4%', height: '4.2%', justifyContent: 'flex-start', paddingInlineStart: '1%', fontSize: 'clamp(10px, 1.05vw, 16px)'}}>
              {customer.fullName}
            </div>
            {cell('83.1%', '11.7%', reading.meterNumberSnapshot || customer.meterNumber, 'meter')}
            {cell('69.7%', '13.4%', formatNumber(reading.oldReading), 'old')}
            {cell('56.2%', '13.5%', formatNumber(reading.newReading), 'new')}
            {cell('43.6%', '12.6%', formatNumber(reading.consumption), 'consumption')}
            {cell('31.1%', '12.5%', formatCurrency(reading.unitPrice), 'unit')}
            {cell('18.6%', '12.5%', formatCurrency(reading.oldBalance), 'arrears')}
            {cell('5.1%', '13.5%', formatCurrency(reading.totalDue), 'total')}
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
