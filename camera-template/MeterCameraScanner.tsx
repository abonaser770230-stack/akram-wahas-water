import React, {useEffect, useRef, useState} from 'react';
import {Capacitor} from '@capacitor/core';
import {CameraPreview} from '@capacitor-community/camera-preview';
import {CapacitorPluginMlKitTextRecognition} from '@pantrist/capacitor-plugin-ml-kit-text-recognition';
import {AlertCircle, Camera, CheckCircle2, Image as ImageIcon, Loader2, RefreshCw, X} from 'lucide-react';
import {formatNumber} from '../utils/format';

interface Props {
  open: boolean; oldReading: number; customerName: string; meterNumber: string;
  onClose: () => void; onAcceptReading: (readingValue: string, photoDataUrl: string | null, photoRecordedAt: string | null) => void;
}
interface OcrResult { reading: string | null; meterNumber?: string | null; confidence: 'high'|'medium'|'low'; note: string; rawText?: string; }
type Stage = 'camera'|'review';

const digits = (s: string) => s.replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
const serial = (s: string) => digits(s).replace(/\D/g, '');

function resize(file: File): Promise<{dataUrl:string;base64:string;mimeType:string}> {
  return new Promise((resolve,reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة الصورة'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('صيغة الصورة غير مدعومة'));
      img.onload = () => {
        let {width,height}=img;
        const ratio=Math.min(1,1600/Math.max(width,height)); width=Math.round(width*ratio); height=Math.round(height*ratio);
        const canvas=document.createElement('canvas'); canvas.width=width; canvas.height=height;
        const ctx=canvas.getContext('2d'); if(!ctx) return reject(new Error('تعذر تجهيز الصورة'));
        ctx.drawImage(img,0,0,width,height);
        const dataUrl=canvas.toDataURL('image/jpeg',0.9);
        resolve({dataUrl,base64:dataUrl.slice(dataUrl.indexOf(',')+1),mimeType:'image/jpeg'});
      };
      img.src=String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
function parseText(rawText:string, meterNumber:string):OcrResult {
  const tokens=digits(rawText).match(/\d+(?:[.,]\d+)?/g)||[];
  const expected=serial(meterNumber);
  const matched=Boolean(expected && tokens.some(t=>serial(t)===expected));
  const reading=tokens.filter(t=>serial(t)!==expected && serial(t).length>=2 && serial(t).length<=10)
    .sort((a,b)=>serial(b).length-serial(a).length)[0]?.replace(',','.')||null;
  return {reading,meterNumber:matched?meterNumber:null,confidence:reading&&matched?'high':reading?'medium':'low',
    note:matched?'تم العثور على رقم العداد المسجل. راجع القراءة قبل اعتمادها.':'لم يتأكد النظام من الرقم التسلسلي؛ تحقق بنفسك من أن الصورة للعداد الصحيح.',
    rawText};
}

export const MeterCameraScanner:React.FC<Props>=({open,oldReading,customerName,meterNumber,onClose,onAcceptReading})=>{
  const cameraInput=useRef<HTMLInputElement|null>(null);
  const galleryInput=useRef<HTMLInputElement|null>(null);
  const started=useRef(false);
  const [stage,setStage]=useState<Stage>('camera');
  const [cameraReady,setCameraReady]=useState(false);
  const [cameraError,setCameraError]=useState('');
  const [photo,setPhoto]=useState<string|null>(null);
  const [photoRecordedAt,setPhotoRecordedAt]=useState<string|null>(null);
  const [busy,setBusy]=useState(false);
  const [result,setResult]=useState<OcrResult|null>(null);
  const [error,setError]=useState('');
  const [value,setValue]=useState('');
  const [inputError,setInputError]=useState('');
  const [mismatch,setMismatch]=useState(false);

  useEffect(()=>{
    if(!open||stage!=='camera') return;
    let cancelled=false;
    const previousBodyBackground=document.body.style.backgroundColor;
    const previousHtmlBackground=document.documentElement.style.backgroundColor;
    const restore: Array<()=>void> = [];
    document.body.style.backgroundColor='transparent';
    document.documentElement.style.backgroundColor='transparent';

    // CameraPreview is rendered behind the WebView (toBack=true). Isolate the
    // scanner dialog from the underlying app screen so opaque page content
    // cannot cover the native camera surface.
    let current=document.getElementById('meter-camera-dialog');
    while(current && current!==document.body){
      const parent=current.parentElement;
      if(!parent) break;
      for(const sibling of Array.from(parent.children)){
        if(sibling===current || !(sibling instanceof HTMLElement)) continue;
        const previous=sibling.style.visibility;
        sibling.style.visibility='hidden';
        restore.push(()=>{sibling.style.visibility=previous;});
      }
      const element=current as HTMLElement;
      const previousBackground=element.style.backgroundColor;
      const previousImage=element.style.backgroundImage;
      element.style.backgroundColor='transparent';
      element.style.backgroundImage='none';
      restore.push(()=>{element.style.backgroundColor=previousBackground;element.style.backgroundImage=previousImage;});
      current=parent;
    }

    setCameraReady(false); setCameraError('');
    void CameraPreview.start({position:'rear',parent:'meter-camera-preview',toBack:true,width:window.innerWidth,height:window.innerHeight,x:0,y:0})
      .then(()=>{if(cancelled){void CameraPreview.stop().catch(()=>undefined);return;}started.current=true;setCameraReady(true);})
      .catch(e=>{if(!cancelled)setCameraError(e instanceof Error?e.message:'تعذر تشغيل الكاميرا. استخدم التصوير البديل.');});
    return ()=>{
      cancelled=true;
      for(let i=restore.length-1;i>=0;i--) restore[i]();
      document.body.style.backgroundColor=previousBodyBackground;
      document.documentElement.style.backgroundColor=previousHtmlBackground;
      if(started.current){started.current=false;void CameraPreview.stop().catch(()=>undefined);}
    };
  },[open,stage]);

  if(!open)return null;
  const stop=async()=>{if(started.current){started.current=false;await CameraPreview.stop().catch(()=>undefined);}};
  const close=async()=>{await stop();setStage('camera');setPhoto(null);setPhotoRecordedAt(null);setResult(null);setError('');setValue('');setInputError('');setMismatch(false);onClose();};

  const analyze=async(dataUrl:string,base64:string,mimeType:string,recordedAt:string)=>{
    setPhoto(dataUrl);setPhotoRecordedAt(recordedAt);setStage('review');setBusy(true);setResult(null);setError('');setValue('');setMismatch(false);
    try{
      if(Capacitor.isNativePlatform()){
        const found=await CapacitorPluginMlKitTextRecognition.detectText({base64Image:base64,rotation:0});
        const parsed=parseText(found.text||'',meterNumber);setResult(parsed);
        if(parsed.reading){setValue(parsed.reading);if(!parsed.meterNumber)setError('لم يتأكد الرقم التسلسلي. افحص رقم العداد بنفسك قبل اعتماد القراءة.');}
        else setError('لم تُستخرج قراءة واضحة. أعد التصوير أو أدخل القراءة يدوياً.');
      }else if(navigator.onLine){
        const base=(import.meta.env.VITE_OCR_API_BASE_URL||'').replace(/\/$/,'');
        if(!base){setError('التعرف المحلي متاح في تطبيق Android. أدخل القراءة يدوياً.');return;}
        const response=await fetch(base+'/api/ocr-meter',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({imageBase64:base64,mimeType})});
        const payload=await response.json().catch(()=>({})) as Partial<OcrResult>&{error?:string};
        if(!response.ok)throw new Error(payload.error||'تعذر تحليل الصورة');
        const parsed:OcrResult={reading:typeof payload.reading==='string'?payload.reading:null,meterNumber:typeof payload.meterNumber==='string'?payload.meterNumber:null,confidence:payload.confidence==='high'||payload.confidence==='medium'?payload.confidence:'low',note:payload.note||''};
        setResult(parsed);
        if(parsed.meterNumber&&serial(parsed.meterNumber)!==serial(meterNumber)){setMismatch(true);setError('رقم العداد في الصورة لا يطابق رقم المشترك؛ لن يُسمح بالاعتماد.');}
        else if(parsed.reading)setValue(parsed.reading);else setError(parsed.note||'لم يتم التعرف على القراءة. أدخلها يدوياً.');
      }else setError('لا يوجد اتصال. أدخل القراءة يدوياً بعد التحقق من شاشة العداد.');
    }catch(e){setError(e instanceof Error?e.message:'تعذر تحليل الصورة. أدخل القراءة يدوياً بعد التحقق.');}
    finally{setBusy(false);}
  };
  const selected=async(file?:File)=>{
    if(!file)return;
    try{const image=await resize(file);await analyze(image.dataUrl,image.base64,image.mimeType,new Date().toISOString());}
    catch(e){setError(e instanceof Error?e.message:'تعذر معالجة الصورة');}
  };
  const capture=async()=>{
    setCameraError('');
    try{
      const shot=await CameraPreview.capture({quality:92});
      const recordedAt=new Date().toISOString();
      await stop();
      const dataUrl='data:image/jpeg;base64,'+shot.value;
      const blob=await fetch(dataUrl).then(r=>r.blob());
      const image=await resize(new File([blob],'meter.jpg',{type:'image/jpeg'}));
      await analyze(image.dataUrl,image.base64,image.mimeType,recordedAt);
    }catch(e){setCameraError(e instanceof Error?e.message:'تعذر التقاط الصورة. استخدم التصوير البديل.');}
  };
  const accept=()=>{
    const clean=digits(value).trim().replace(/[^\d.]/g,'');const number=Number(clean);
    if(mismatch){setInputError('لا يمكن اعتماد صورة لعداد مختلف.');return;}
    if(!clean||!Number.isFinite(number)||number<0){setInputError('أدخل قراءة صحيحة للعداد');return;}
    onAcceptReading(String(number),photo,photoRecordedAt);setStage('camera');setPhoto(null);setPhotoRecordedAt(null);onClose();
  };
  return <div id="meter-camera-dialog" className="fixed inset-0 z-[100] bg-transparent" role="dialog" aria-modal="true" aria-label="تصوير قراءة العداد">
    {stage==='camera'?<>
      <div id="meter-camera-preview" className="absolute inset-0 overflow-hidden bg-transparent"/>
      <div className="absolute inset-0 z-10 flex flex-col text-white pointer-events-none">
        <header className="pointer-events-auto flex justify-between items-center px-4 pt-10 pb-4 bg-gradient-to-b from-black/75 to-transparent">
          <div className="min-w-0"><h2 className="font-extrabold">تصوير قراءة العداد</h2><p className="text-xs text-white/80 mt-1 truncate">{customerName} · رقم العداد {meterNumber}</p></div>
          <button onClick={()=>void close()} className="w-10 h-10 rounded-full bg-black/40 flex items-center justify-center" aria-label="إغلاق"><X/></button>
        </header>
        <div className="flex-1 flex flex-col items-center justify-center px-7">
          <p className="text-sm font-bold mb-5 text-center">وجّه الكاميرا نحو شاشة الأرقام</p>
          <div className="w-full max-w-sm aspect-[1.65/1] rounded-2xl border-[3px] border-emerald-400 shadow-[0_0_0_999px_rgba(0,0,0,0.35)] relative">
            <i className="absolute -top-1 -left-1 w-7 h-7 border-t-4 border-l-4 border-emerald-300 rounded-tl-xl"/><i className="absolute -top-1 -right-1 w-7 h-7 border-t-4 border-r-4 border-emerald-300 rounded-tr-xl"/><i className="absolute -bottom-1 -left-1 w-7 h-7 border-b-4 border-l-4 border-emerald-300 rounded-bl-xl"/><i className="absolute -bottom-1 -right-1 w-7 h-7 border-b-4 border-r-4 border-emerald-300 rounded-br-xl"/>
            <div className="absolute inset-x-4 top-1/2 border-t border-dashed border-emerald-200/70"/>
          </div>
          <p className="text-xs text-white/90 mt-5 text-center">ثبّت الهاتف واجعل شاشة العداد داخل الإطار وتجنب انعكاس الضوء.</p>
          {!cameraReady&&!cameraError&&<p className="mt-4 flex gap-2 items-center text-sm"><Loader2 className="animate-spin w-4 h-4"/> جارٍ تشغيل الكاميرا…</p>}
          {cameraError&&<p className="pointer-events-auto mt-4 max-w-sm rounded-xl bg-red-950/85 p-3 text-xs">{cameraError}</p>}
        </div>
        <footer className="pointer-events-auto px-5 pt-5 pb-10 bg-gradient-to-t from-black/85 to-transparent flex items-center justify-center gap-7">
          <button onClick={()=>galleryInput.current?.click()} className="flex flex-col items-center gap-1 text-xs"><span className="w-12 h-12 rounded-full bg-white/15 flex items-center justify-center"><ImageIcon/></span>المعرض</button>
          <button onClick={()=>void capture()} disabled={!cameraReady} className="w-[76px] h-[76px] rounded-full border-[5px] border-white flex items-center justify-center disabled:opacity-40" aria-label="التقاط الصورة"><span className="w-[58px] h-[58px] rounded-full bg-white"/></button>
          <button onClick={()=>cameraInput.current?.click()} className="flex flex-col items-center gap-1 text-xs"><span className="w-12 h-12 rounded-full bg-white/15 flex items-center justify-center"><Camera/></span>تصوير بديل</button>
        </footer>
      </div>
    </>:<div className="h-full overflow-y-auto bg-slate-50 flex items-center justify-center p-3">
      <div className="w-full max-w-lg rounded-2xl bg-white border shadow-2xl overflow-hidden my-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b"><div><h2 className="font-extrabold">مراجعة قراءة العداد</h2><p className="text-xs text-slate-500 mt-1">{customerName} · {meterNumber} · السابقة {formatNumber(oldReading)}</p></div><button onClick={()=>void close()} aria-label="إغلاق"><X/></button></div>
        {photo&&<img src={photo} alt="صورة شاشة العداد" className="w-full max-h-64 object-contain bg-slate-950"/>}
        <div className="p-5 space-y-4">
          {busy&&<div className="rounded-xl bg-sky-50 p-4 flex gap-3 items-center text-sky-800"><Loader2 className="animate-spin"/><div><b className="text-sm">يجري تحليل الصورة محلياً</b><p className="text-xs mt-1">Google ML Kit · دون إنترنت على Android</p></div></div>}
          {result&&<div className="rounded-xl bg-slate-50 border p-3"><p className="text-sm font-bold text-emerald-700 flex gap-2"><CheckCircle2 className="w-4 h-4"/>{result.confidence==='high'?'وضوح عالٍ':result.confidence==='medium'?'وضوح متوسط — تحقق':'وضوح منخفض'}</p><p className="text-xs text-slate-600 mt-1">{result.note}</p>{result.rawText&&<details className="mt-2"><summary className="text-xs cursor-pointer">النص المقروء</summary><p className="text-xs whitespace-pre-wrap mt-2">{result.rawText}</p></details>}</div>}
          {error&&<div className="rounded-xl bg-amber-50 border border-amber-200 p-3 flex gap-2 text-amber-900 text-xs"><AlertCircle className="w-4 h-4 shrink-0"/>{error}</div>}
          <label className="block text-sm font-bold">القراءة المستخرجة — راجعها قبل الاعتماد<input value={value} onChange={e=>{setValue(e.target.value);setInputError('');}} inputMode="decimal" dir="ltr" placeholder="أدخل قراءة العداد" className="mt-2 w-full rounded-xl border px-4 py-3 text-2xl font-extrabold text-center tabular-nums"/></label>
          {inputError&&<p className="text-xs text-red-600">{inputError}</p>}
          <div className="grid grid-cols-2 gap-2"><button onClick={()=>{setStage('camera');setPhoto(null);setPhotoRecordedAt(null);setResult(null);setError('');setValue('');}} className="min-h-12 rounded-xl border font-bold text-sm flex gap-2 items-center justify-center"><RefreshCw className="w-4 h-4"/>إعادة التصوير</button><button onClick={accept} disabled={busy||mismatch} className="min-h-12 rounded-xl bg-[#0B6E99] text-white font-bold text-sm disabled:opacity-40 flex gap-2 items-center justify-center"><CheckCircle2 className="w-4 h-4"/>اعتماد القراءة</button></div>
          <p className="text-[11px] text-slate-500 text-center">لا تُحفظ القراءة إلا بعد مراجعتك واعتمادك لها.</p>
        </div>
      </div>
    </div>}
    <input ref={cameraInput} type="file" accept="image/*" capture="environment" className="hidden" onChange={e=>{const f=e.target.files?.[0];e.target.value='';void selected(f);}}/>
    <input ref={galleryInput} type="file" accept="image/*" className="hidden" onChange={e=>{const f=e.target.files?.[0];e.target.value='';void selected(f);}}/>
  </div>;
};
