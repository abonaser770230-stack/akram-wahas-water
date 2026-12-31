import fs from 'node:fs';
const root=process.argv[2]||'.';
const r=p=>fs.readFileSync(root+'/'+p,'utf8'), w=(p,s)=>fs.writeFileSync(root+'/'+p,s);
function patch(p,a,b){let s=r(p);if(!s.includes(a))throw Error('Patch target missing: '+p+' / '+a.slice(0,70));w(p,s.replace(a,b));}
// Preserve the original icon; restore it after the older enhancement script.
w('public/icon.svg',"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 512 512\"><defs><linearGradient id=\"bg\" x2=\"0\" y2=\"1\"><stop stop-color=\"#062A4D\"/><stop offset=\".45\" stop-color=\"#0B6E99\"/><stop offset=\"1\" stop-color=\"#2EB6E8\"/></linearGradient><linearGradient id=\"drop\" x1=\".2\" y1=\"0\" x2=\".8\" y2=\"1\"><stop stop-color=\"#A5E9FF\"/><stop offset=\".38\" stop-color=\"#35BCEB\"/><stop offset=\"1\" stop-color=\"#08649D\"/></linearGradient><linearGradient id=\"gold\" x2=\"0\" y2=\"1\"><stop stop-color=\"#FFF0A6\"/><stop offset=\".4\" stop-color=\"#FFD966\"/><stop offset=\"1\" stop-color=\"#A97812\"/></linearGradient><linearGradient id=\"face\" x2=\"0\" y2=\"1\"><stop stop-color=\"#FFF\"/><stop offset=\"1\" stop-color=\"#DCE7ED\"/></linearGradient><radialGradient id=\"shine\"><stop stop-color=\"#FFF\" stop-opacity=\".85\"/><stop offset=\"1\" stop-color=\"#FFF\" stop-opacity=\"0\"/></radialGradient></defs><rect width=\"512\" height=\"512\" rx=\"112\" fill=\"url(#bg)\"/><ellipse cx=\"400\" cy=\"72\" rx=\"120\" ry=\"95\" fill=\"url(#shine)\" opacity=\".35\"/><path d=\"M58 250A198 198 0 0 1 454 250\" fill=\"none\" stroke=\"url(#gold)\" stroke-width=\"13\" stroke-linecap=\"round\"/><path d=\"M0 414Q110 375 218 416T512 407V512H0Z\" fill=\"#0B4B7A\"/><path d=\"M0 444Q130 397 250 442T512 430V512H0Z\" fill=\"#0B7DB8\"/><path d=\"M0 466Q130 435 260 468T512 459V512H0Z\" fill=\"#2EB6E8\"/><path d=\"M0 446Q130 410 250 447T512 435\" fill=\"none\" stroke=\"#FFD966\" stroke-width=\"7\"/><circle cx=\"62\" cy=\"190\" r=\"9\" fill=\"#8BE0FF\" opacity=\".7\"/><circle cx=\"94\" cy=\"264\" r=\"6\" fill=\"#B5ECFF\"/><circle cx=\"45\" cy=\"310\" r=\"4\" fill=\"#D5F5FF\"/><path d=\"M256 55C256 55 126 211 126 302a130 130 0 0 0 260 0C386 211 256 55 256 55Z\" fill=\"#034C79\" opacity=\".35\"/><path d=\"M256 48C256 48 134 207 134 298a122 122 0 0 0 244 0C378 207 256 48 256 48Z\" fill=\"url(#drop)\" stroke=\"#B9F1FF\" stroke-width=\"5\"/><path d=\"M235 112C200 164 164 225 164 279c0 38 15 66 40 83-11-44 0-104 31-155 18-29 25-64 0-95Z\" fill=\"#FFF\" opacity=\".48\"/><path d=\"M314 126c28 43 49 92 49 137\" fill=\"none\" stroke=\"#FFF\" stroke-width=\"8\" stroke-linecap=\"round\" opacity=\".35\"/><circle cx=\"256\" cy=\"278\" r=\"58\" fill=\"#738A99\" opacity=\".45\"/><circle cx=\"256\" cy=\"273\" r=\"55\" fill=\"url(#face)\" stroke=\"#C8D2D9\" stroke-width=\"5\"/><path d=\"M211 257l8 4m5-20 8 6m11-15 5 9m18-10 1 10m20-4-4 10\" stroke=\"#172D3D\" stroke-width=\"4\" stroke-linecap=\"round\"/><path d=\"M211 246l5 7\" stroke=\"#D94343\" stroke-width=\"4\"/><path d=\"M256 273l26-29\" stroke=\"#0B3D66\" stroke-width=\"6\" stroke-linecap=\"round\"/><circle cx=\"256\" cy=\"273\" r=\"7\" fill=\"#0B3D66\"/><path d=\"M256 253c0 0-12 13-12 20a12 12 0 0 0 24 0c0-7-12-20-12-20Z\" fill=\"#189BD6\"/><path d=\"M229 311h54\" stroke=\"#A9B5BC\" stroke-width=\"3\" stroke-linecap=\"round\"/><path d=\"M238 322h36\" stroke=\"#A9B5BC\" stroke-width=\"2\" opacity=\".7\"/><g fill=\"none\" stroke=\"url(#gold)\" stroke-width=\"15\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M342 266h91q18 0 18 18v20\"/><path d=\"M431 254v-20\"/></g><path d=\"M431 232h26m-13-13v26\" stroke=\"#E9B94A\" stroke-width=\"11\" stroke-linecap=\"round\"/><path d=\"M451 307c0 0-12 15-12 22a12 12 0 0 0 24 0c0-7-12-22-12-22Z\" fill=\"#38B6F0\" stroke=\"#B8EDFF\" stroke-width=\"2\"/></svg>");
const helpers=`
const crc32=(b:Uint8Array)=>{let c=~0;for(const x of b){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}return(~c)>>>0};
function makeZip(name:string,txt:string){const E=new TextEncoder(),n=E.encode(name),d=E.encode(txt),c=crc32(d),l=new Uint8Array(30+n.length),v=new DataView(l.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint32(14,c,true);v.setUint32(18,d.length,true);v.setUint32(22,d.length,true);v.setUint16(26,n.length,true);l.set(n,30);const h=new Uint8Array(46+n.length),q=new DataView(h.buffer);q.setUint32(0,0x02014b50,true);q.setUint16(4,20,true);q.setUint16(6,20,true);q.setUint16(8,0x800,true);q.setUint32(16,c,true);q.setUint32(20,d.length,true);q.setUint32(24,d.length,true);q.setUint16(28,n.length,true);h.set(n,46);const e=new Uint8Array(22),z=new DataView(e.buffer);z.setUint32(0,0x06054b50,true);z.setUint16(8,1,true);z.setUint16(10,1,true);z.setUint32(12,h.length,true);z.setUint32(16,l.length+d.length,true);const o=new Uint8Array(l.length+d.length+h.length+22);let p=0;o.set(l,p);p+=l.length;o.set(d,p);p+=d.length;o.set(h,p);p+=h.length;o.set(e,p);return o}
async function readZip(f:File){const b=new Uint8Array(await f.arrayBuffer()),v=new DataView(b.buffer);let e=-1;for(let i=b.length-22;i>=Math.max(0,b.length-65558);i--)if(v.getUint32(i,true)===0x06054b50){e=i;break}if(e<0)throw Error('ملف ZIP غير صالح');let p=v.getUint32(e+16,true),n=v.getUint16(e+10,true);for(let i=0;i<n;i++){if(v.getUint32(p,true)!==0x02014b50)throw Error('فهرس ZIP غير صالح');const m=v.getUint16(p+10,true),s=v.getUint32(p+20,true),nl=v.getUint16(p+28,true),el=v.getUint16(p+30,true),cl=v.getUint16(p+32,true),off=v.getUint32(p+42,true),name=new TextDecoder().decode(b.slice(p+46,p+46+nl));if(name.endsWith('.json')){if(m!==0)throw Error('الملف ليس أرشيف ZIP صادرًا من التطبيق');const st=off+30+v.getUint16(off+26,true)+v.getUint16(off+28,true);return JSON.parse(new TextDecoder().decode(b.slice(st,st+s)))}p+=46+nl+el+cl}throw Error('لا توجد بيانات احتياطية داخل ZIP')}
`;
let b=r('src/components/BackupsView.tsx');
b=b.replace('  const [confirmBusy, setConfirmBusy] = useState(false);','  const [confirmBusy, setConfirmBusy] = useState(false);'+helpers);
b=b.replace('  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {',`  const handleZipExport=()=>{const p=buildFullDataPayload(state,true);const bytes=makeZip('akram-wahas-backup.json',JSON.stringify(p));const u=URL.createObjectURL(new Blob([bytes as BlobPart],{type:'application/zip'}));const a=document.createElement('a');a.href=u;a.download='نسخة_اكرم_وهاس_'+new Date().toISOString().slice(0,10)+'.zip';a.click();URL.revokeObjectURL(u);onNotify('تم إنشاء نسخة ZIP كاملة قابلة للنقل والاستعادة على جهاز آخر','success')};
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {`);
b=b.replace('const text = await file.text();\n      const parsed = JSON.parse(text) as FullDataPayload;','const parsed = (file.name.toLowerCase().endsWith(".zip") || file.type.includes("zip")) ? await readZip(file) as FullDataPayload : JSON.parse(await file.text()) as FullDataPayload;');
b=b.replace('accept=".json,application/json"','accept=".json,.zip,application/json,application/zip"');
const anchor='        <button\n          type="button"\n          onClick={() => fileInputRef.current?.click()}';
const card='        <button type="button" onClick={handleZipExport} disabled={busyAction!==null} className="rounded-2xl bg-[#0B6E99] text-white p-4 text-right flex flex-col justify-between gap-3 min-h-[116px]"><FileArchive className="h-6 w-6"/><div><p className="text-sm font-extrabold">تصدير نسخة ZIP كاملة</p><p className="text-xs text-white/80 mt-1">للنقل والاستعادة على أي جهاز</p></div></button>\n';
if(!b.includes(anchor))throw Error('backup button anchor missing');b=b.replace(anchor,card+anchor);b=b.replace('استرجاع ودمج JSON بدون تكرار','استرجاع ملف JSON أو ZIP من أي جهاز');w('src/components/BackupsView.tsx',b);
// OCR reads both the serial number and consumption reading. A detected mismatch blocks acceptance.
let s=r('server.ts');
s=s.replace('استخرج قراءة العداد الرئيسية فقط (الأرقام السوداء أو الأرقام الصحيحة قبل الفاصلة الحمراء عادةً إن وجدت). لا تخمّن أبداً إذا كانت الصورة غير واضحة أو لا تحتوي على عداد مياه، بل أعد null في حقل reading ووضّح السبب بالعربية باختصار في حقل note.','استخرج قراءة الاستهلاك ورقم العداد التسلسلي المطبوع على جسمه كلّاً على حدة. لا تخلط الرقم التسلسلي مع القراءة ولا تخمّن؛ أعد null لأي قيمة غير واضحة.');
s=s.replace('استخرج قراءة عداد المياه الرئيسية من هذه الصورة كرقم صحيح أو عشري واضح للمراجعة قبل الحفظ. إذا ظهرت أرقام حمراء تمثل الكسور العشرية أو اللترات فاذكرها في note ولا تدمجها خطأً مع الرقم الرئيسي إلا إذا كانت واضحة بفاصلة.','استخرج قراءة الاستهلاك ورقم العداد التسلسلي المطبوع على جسم العداد كلّاً على حدة. لا تخلط بينهما، ولا تخمّن أي رقم غير واضح.');
s=s.replace("              confidence: {","              meterNumber: { type: ['string','null'], description: 'الرقم التسلسلي المطبوع على العداد أو null.' },\n              confidence: {");
s=s.replace("required: ['reading', 'confidence', 'note']","required: ['reading', 'meterNumber', 'confidence', 'note']");
s=s.replace('        reading?: string | null;','        reading?: string | null;\n        meterNumber?: string | null;');
s=s.replace('        reading: cleanedReading,','        reading: cleanedReading,\n        meterNumber: typeof parsed.meterNumber === "string" ? parsed.meterNumber.replace(/[^\\dA-Za-z\\u0600-\\u06FF-]/g,"").trim() || null : null,');
w('server.ts',s);
let m=r('src/components/MeterCameraScanner.tsx');
m=m.replace('  reading: string | null;','  reading: string | null;\n  meterNumber?: string | null;');
m=m.replace("        reading: typeof payload.reading === 'string' ? payload.reading : null,\n        confidence:", "        reading: typeof payload.reading === 'string' ? payload.reading : null,\n        meterNumber: typeof payload.meterNumber === 'string' ? payload.meterNumber : null,\n        confidence:");
m=m.replace('      setOcrResult(result);\n      if (result.reading) {','      setOcrResult(result);\n      if (!result.meterNumber) { setOcrError("لم يتم التعرف على رقم العداد التسلسلي في الصورة؛ راجع الرقم وأدخل القراءة يدوياً عند الحاجة."); return; }\n      if (result.meterNumber.replace(/\\s/g,"") !== meterNumber.replace(/\\s/g,"")) { setOcrError("رقم العداد في الصورة لا يطابق رقم العداد المحدد لهذا الزبون. لن نعتمد القراءة."); return; }\n      if (result.reading) {');
w('src/components/MeterCameraScanner.tsx',m);
let i=r('src/components/InvoiceModal.tsx');
i=i.replace('            {/* Company Header */}','            <div className="flex justify-center mb-2 print:mb-1"><div className="h-[88px] w-[88px] rounded-full border-[3px] border-double border-[#0B6E99] text-[#0B6E99] flex flex-col items-center justify-center text-center px-2"><span className="text-[8px] font-extrabold">مشروع أكرم وهاس للمياه</span><span className="my-1 h-px w-12 bg-[#0B6E99]"/><span className="text-[9px] font-black">عنوان النقاء والأصالة</span><span className="text-[7px] mt-1">ختم رسمي</span></div></div>\n            {/* Company Header */}');
i=i.replace('              {settings.companyAddress && (','              <p className="text-[10px] font-bold text-slate-700 mt-1">المدير: أكرم وهاس · 777906866</p>\n              {settings.companyAddress && (');
w('src/components/InvoiceModal.tsx',i);

// Keep the compressed meter photo with the committed reading record.
let t=r('src/types.ts');
t=t.replace('  voidedAt?: string;\n}', '  voidedAt?: string;\n  meterPhotoDataUrl?: string; // compressed evidence photo captured with this reading\n}');
w('src/types.ts',t);

let add=r('src/components/AddReadingView.tsx');
add=add.replace('    note: string;\n  }) => Promise<{ok: boolean;', '    note: string;\n    meterPhotoDataUrl?: string;\n  }) => Promise<{ok: boolean;');
add=add.replace("  const [scannerOpen, setScannerOpen] = useState(false);", "  const [scannerOpen, setScannerOpen] = useState(false);\n  const [meterPhotoDataUrl, setMeterPhotoDataUrl] = useState<string | null>(null);");
add=add.replace("      setNewReadingInput('');\n      setPaidNowInput('0');", "      setNewReadingInput('');\n      setMeterPhotoDataUrl(null);\n      setPaidNowInput('0');");
add=add.replace("                    setSelectedCustomerId('');\n                    setNewReadingInput('');", "                    setSelectedCustomerId('');\n                    setMeterPhotoDataUrl(null);\n                    setNewReadingInput('');");
add=add.replace("                              setSelectedCustomerId(c.id);\n                              setNewReadingInput('');", "                              setSelectedCustomerId(c.id);\n                              setMeterPhotoDataUrl(null);\n                              setNewReadingInput('');");
add=add.replace('        note: note.trim(),\n      });', '        note: note.trim(),\n        meterPhotoDataUrl: meterPhotoDataUrl || undefined,\n      });');
add=add.replace("        setNewReadingInput('');\n        setPaidNowInput('0');", "        setNewReadingInput('');\n        setMeterPhotoDataUrl(null);\n        setPaidNowInput('0');");
add=add.replace('          onAcceptReading={(val) => {\n            setNewReadingInput(val);', '          onAcceptReading={(val, photoDataUrl) => {\n            setNewReadingInput(val);\n            setMeterPhotoDataUrl(photoDataUrl);');
const photoAnchor='''                  dir="ltr"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">''';
const photoReplacement='''                  dir="ltr"
                />
                {meterPhotoDataUrl && (
                  <div className="mt-2 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-2">
                    <img src={meterPhotoDataUrl} alt="صورة العداد المرفقة بالقراءة" className="h-12 w-16 rounded object-cover" />
                    <span className="text-xs font-semibold text-emerald-800">ستُحفظ صورة العداد مع القراءة عند تأكيد الحفظ</span>
                    <button type="button" onClick={() => setMeterPhotoDataUrl(null)} className="mr-auto text-xs font-bold text-red-700">إزالة</button>
                  </div>
                )}
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">''';
if(!add.includes(photoAnchor)) throw new Error("reading photo UI anchor missing");
add=add.replace(photoAnchor,photoReplacement);
w('src/components/AddReadingView.tsx',add);

let app=r('src/App.tsx');
app=app.replace('      note: string;\n    }): Promise<{ok: boolean; error?: string; reading?: Reading}> => {\n      const {customer, month, newReading, paidNow, note} = params;', '      note: string;\n      meterPhotoDataUrl?: string;\n    }): Promise<{ok: boolean; error?: string; reading?: Reading}> => {\n      const {customer, month, newReading, paidNow, note, meterPhotoDataUrl} = params;');
app=app.replace('        totalPaidBeforeSnapshot: preview.totalPaidBefore,\n      };', '        totalPaidBeforeSnapshot: preview.totalPaidBefore,\n        ...(meterPhotoDataUrl ? {meterPhotoDataUrl} : {}),\n      };');
w('src/App.tsx',app);

let scan=r('src/components/MeterCameraScanner.tsx');
scan=scan.replace('  onAcceptReading: (readingValue: string) => void;', '  onAcceptReading: (readingValue: string, photoDataUrl: string | null) => void;');
scan=scan.replace("  const [inputError, setInputError] = useState('');", "  const [inputError, setInputError] = useState('');\n  const [meterMismatch, setMeterMismatch] = useState(false);");
scan=scan.replace("    setInputError('');\n  };\n\n  const handleClose", "    setInputError('');\n    setMeterMismatch(false);\n  };\n\n  const handleClose");
scan=scan.replace("    setReviewValue('');\n    setExtracting(true);", "    setReviewValue('');\n    setMeterMismatch(false);\n    setExtracting(true);");
scan=scan.replace('if (result.meterNumber.replace(/\\s/g,"") !== meterNumber.replace(/\\s/g,"")) { setOcrError("رقم العداد في الصورة لا يطابق رقم العداد المحدد لهذا الزبون. لن نعتمد القراءة."); return; }', 'if (result.meterNumber.replace(/\\s/g,"") !== meterNumber.replace(/\\s/g,"")) { setMeterMismatch(true); setOcrError("رقم العداد في الصورة لا يطابق رقم العداد المحدد لهذا الزبون. أعد تصوير العداد الصحيح؛ لن يُسمح باعتماد هذه الصورة."); return; }');
scan=scan.replace("  const handleAccept = () => {\n    const cleaned", "  const handleAccept = () => {\n    if (meterMismatch) { setInputError('لا يمكن اعتماد صورة لعداد لا يطابق رقم العداد المسجل للمشترك.'); return; }\n    const cleaned");
scan=scan.replace('    onAcceptReading(String(num));', '    onAcceptReading(String(num), previewUrl);');
scan=scan.replace('سيتم استخراج الرقم وعرضه عليك للمراجعة والتعديل قبل إدراجه في الفاتورة (لا يتم الحفظ تلقائياً).', 'سيتم استخراج الرقم وعرضه للمراجعة. عند اعتماد القراءة وحفظها ستُحفظ صورة العداد معها في سجل المشترك.');
scan=scan.replace('                      onClick={handleAccept}\n                      className=', '                      onClick={handleAccept}\n                      disabled={meterMismatch}\n                      className=');
scan=scan.replace('className="flex-1 min-h-[46px] rounded-xl bg-[#0B6E99] px-5 text-sm font-bold text-white hover:bg-[#085577] transition-colors inline-flex items-center justify-center gap-2"', 'className="flex-1 min-h-[46px] rounded-xl bg-[#0B6E99] px-5 text-sm font-bold text-white hover:bg-[#085577] transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"');
w('src/components/MeterCameraScanner.tsx',scan);

console.log('Applied final backup, OCR, seal and invoice changes.');
