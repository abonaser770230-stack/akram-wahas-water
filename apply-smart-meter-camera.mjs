import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.argv[2] || '.');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const write = (f, s) => fs.writeFileSync(path.join(root, f), s);
function patch(source, before, after, label) {
  if (source.includes(after)) return source;
  const at = source.indexOf(before);
  if (at < 0 || source.indexOf(before, at + before.length) >= 0) {
    throw new Error('Unsafe patch point: ' + label);
  }
  return source.slice(0, at) + after + source.slice(at + before.length);
}

const file = 'src/components/MeterCameraScanner.tsx';
let s = read(file);
s = patch(s, "type Stage = 'camera'|'review';\nconst digits = (s: string) =>",
"type Stage = 'camera'|'review';\ntype ScanBox = {left:number;top:number;width:number;height:number;label:string;matched:boolean};\ntype ScanRect = {left:number;top:number;right:number;bottom:number};\nconst digits = (s: string) =>", 'scanner types');
s = patch(s, 'const resize = async (file: File): Promise<{dataUrl:string;base64:string;mimeType:string}> => {',
"const onlyDigits = (s:string) => digits(s).replace(/\\D/g,'');\nconst clampPct = (n:number) => Math.max(0,Math.min(100,n));\nasync function imageSize(base64:string):Promise<{width:number;height:number}> { const im=new Image(); im.src='data:image/jpeg;base64,'+base64; await im.decode(); return {width:im.naturalWidth,height:im.naturalHeight}; }\nfunction screenBox(b:ScanRect,sz:{width:number;height:number}) { const w=window.innerWidth,h=window.innerHeight,scale=Math.max(w/sz.width,h/sz.height),ox=(w-sz.width*scale)/2,oy=(h-sz.height*scale)/2; const l=clampPct((b.left*scale+ox)/w*100),t=clampPct((b.top*scale+oy)/h*100),r=clampPct((b.right*scale+ox)/w*100),bt=clampPct((b.bottom*scale+oy)/h*100); return {left:l,top:t,width:Math.max(2,r-l),height:Math.max(2,bt-t)}; }\nfunction locateSerial(blocks:any[],meter:string):{text:string;box:ScanRect;matched:boolean}|null { const expected=onlyDigits(meter),items:Array<{text:string;box:ScanRect;matched:boolean}>=[]; for(const block of blocks||[]){ const nodes:any[]=[block,...(block.lines||[]),...(block.lines||[]).flatMap((l:any)=>l.elements||[])]; for(const node of nodes){ const b=node?.boundingBox as ScanRect|undefined; if(!b||![b.left,b.top,b.right,b.bottom].every(Number.isFinite)) continue; for(const token of (digits(String(node.text||'')).match(/\\d{4,12}/g)||[])){ const value=onlyDigits(token); if(value.length>=5&&value.length<=12) items.push({text:value,box:b,matched:Boolean(expected&&value===expected)}); } } } const area=(x:{box:ScanRect})=>(x.box.right-x.box.left)*(x.box.bottom-x.box.top); const exact=items.filter(x=>x.matched).sort((a,b)=>area(a)-area(b))[0]; if(exact)return exact; const min=expected?Math.max(5,expected.length-1):6; return items.filter(x=>x.text.length>=min).sort((a,b)=>b.text.length-a.text.length||area(a)-area(b))[0]||null; }\nconst resize = async (file: File): Promise<{dataUrl:string;base64:string;mimeType:string}> => {", 'scanner OCR helpers');
s = patch(s, "  const [mismatch,setMismatch]=useState(false);\n\n  useEffect(()=>{",
"  const [mismatch,setMismatch]=useState(false);\n  const [serialBox,setSerialBox]=useState<ScanBox|null>(null);\n  const [scanMessage,setScanMessage]=useState('وجّه الكاميرا نحو رقم العداد');\n  const scanBusy=useRef(false), scanTimer=useRef<ReturnType<typeof setTimeout>|null>(null), scanKey=useRef(''), scanCount=useRef(0), sampleSize=useRef<{width:number;height:number}|null>(null);\n\n  useEffect(()=>{", 'scanner state');
s = patch(s, "  },[open,stage]);\n\n  if(!open)return null;",
"  },[open,stage]);\n\n  // Live on-device OCR: track the printed/embossed serial and move the guide to its text box.\n  useEffect(()=>{\n    if(!open||stage!=='camera'||!cameraReady||!Capacitor.isNativePlatform()) return;\n    let cancelled=false;\n    const scan=async()=>{\n      if(cancelled||scanBusy.current)return;\n      scanBusy.current=true;\n      try{\n        const frame=await CameraPreview.captureSample({quality:38});\n        const ocr=await CapacitorPluginMlKitTextRecognition.detectText({base64Image:frame.value,rotation:0});\n        if(cancelled)return;\n        if(!sampleSize.current)sampleSize.current=await imageSize(frame.value);\n        const found=locateSerial(ocr.blocks||[],meterNumber);\n        if(found&&sampleSize.current){\n          if(scanKey.current===found.text)scanCount.current+=1;else{scanKey.current=found.text;scanCount.current=1;}\n          const matched=found.matched&&scanCount.current>=2;\n          setSerialBox({...screenBox(found.box,sampleSize.current),label:found.text,matched});\n          setScanMessage(matched?'تم العثور على رقم العداد ومطابقته':found.matched?'تأكيد الرقم…':'رقم محتمل؛ تحقق من مطابقته');\n        }else{scanKey.current='';scanCount.current=0;setSerialBox(null);setScanMessage('حرّك الهاتف ببطء نحو الرقم المحفور أو المطبوع');}\n      }catch{if(!cancelled)setScanMessage('جارٍ البحث عن رقم العداد محلياً…');}\n      finally{scanBusy.current=false;if(!cancelled)scanTimer.current=setTimeout(()=>void scan(),900);}\n    };\n    scanKey.current='';scanCount.current=0;sampleSize.current=null;setSerialBox(null);setScanMessage('جارٍ البحث عن رقم العداد…');void scan();\n    return ()=>{cancelled=true;scanBusy.current=false;if(scanTimer.current)clearTimeout(scanTimer.current);};\n  },[open,stage,cameraReady,meterNumber]);\n\n  if(!open)return null;", 'live scanner loop');
s = patch(s, '      <div id="meter-camera-preview" className="absolute inset-0 overflow-hidden bg-transparent"/>\n      <div className="absolute inset-0 z-10 flex flex-col text-white pointer-events-none">',
"      <div id=\"meter-camera-preview\" className=\"absolute inset-0 overflow-hidden bg-transparent\"/>\n      {serialBox&&<div className={'absolute z-20 pointer-events-none border-[3px] rounded-lg '+(serialBox.matched?'border-emerald-300':'border-amber-300')} style={{left:serialBox.left+'%',top:serialBox.top+'%',width:serialBox.width+'%',height:serialBox.height+'%'}}><span className={'absolute -top-7 left-0 px-2 py-1 rounded-md text-[11px] font-bold whitespace-nowrap '+(serialBox.matched?'bg-emerald-600':'bg-amber-600')} dir=\"ltr\">{serialBox.label} · {serialBox.matched?'مطابق':'تحقق'}</span></div>}\n      <div className=\"absolute inset-0 z-10 flex flex-col text-white pointer-events-none\">", 'serial tracking overlay');
s = patch(s, '<p className="text-xs text-white/90 mt-5 text-center">ثبّت الهاتف واجعل شاشة العداد داخل الإطار وتجنب انعكاس الضوء.</p>',
'<p className="text-xs text-white/90 mt-5 text-center">حرّك الهاتف ببطء؛ الإطار يتبع الرقم التسلسلي عند اكتشافه.</p>\n          <p className={\'mt-2 text-xs font-bold text-center \'+(serialBox?.matched?\'text-emerald-200\':serialBox?\'text-amber-200\':\'text-white/90\')}>{scanMessage}</p>', 'scan hint');
s = patch(s,
"        const found=await CapacitorPluginMlKitTextRecognition.detectText({base64Image:base64,rotation:0});\n        const parsed=parseMeterOcrText(found.text||'',meterNumber,oldReading);setResult(parsed);setMismatch(parsed.meterMismatch);\n        if(parsed.reading){setValue(parsed.reading);if(!parsed.meterMatched)setError('لم يتأكد رقم العداد؛ راجع الصورة يدوياً قبل الاعتماد.');}\n        else setError('لم تُستخرج قراءة واضحة. أعد التصوير أو أدخل القراءة يدوياً.');",
"        let best:OcrResult|null=null,bestDelta=Number.POSITIVE_INFINITY;\n        for(const rotation of [0,90,180,270]){const found=await CapacitorPluginMlKitTextRecognition.detectText({base64Image:base64,rotation});const parsed=parseMeterOcrText(found.text||'',meterNumber,oldReading);if(parsed.meterMatched){best=parsed;break;}if(parsed.meterMismatch&&!best)best=parsed;if(parsed.reading){const delta=Number(parsed.reading)-oldReading;if(delta>=0&&delta<bestDelta){best=parsed;bestDelta=delta;}}}\n        const parsed=best||parseMeterOcrText('',meterNumber,oldReading);setResult(parsed);setMismatch(parsed.meterMismatch);\n        if(parsed.reading){setValue(parsed.reading);if(!parsed.meterMatched)setError('لم يتأكد رقم العداد؛ راجع الرقم والقراءة يدوياً قبل الاعتماد.');}\n        else setError('لم تُستخرج قراءة واضحة. أعد التصوير أو أدخل القراءة يدوياً.');",
'orientation-aware image OCR');
s = patch(s,
"  const [mismatch,setMismatch]=useState(false);",
"  const [mismatch,setMismatch]=useState(false);",
"no-op state anchor");
s = patch(s,
"const scanBusy=useRef(false), scanTimer=",
"const scanBusy=useRef(false), scanPaused=useRef(false), scanTimer=",
"pause live scan during capture");
s = patch(s,"if(cancelled||scanBusy.current)return;","if(cancelled||scanBusy.current||scanPaused.current)return;","scan pause guard");
s = patch(s,"scanKey.current='';scanCount.current=0;sampleSize.current=null;setSerialBox(null);","scanPaused.current=false;scanKey.current='';scanCount.current=0;sampleSize.current=null;setSerialBox(null);","resume scan on camera stage");
s = patch(s,"const selected=async(file?:File)=>{\\n    if(!file)return;\\n    try{","const selected=async(file?:File)=>{\\n    if(!file)return;\\n    scanPaused.current=true;\\n    try{","pause scan for image selection");
s = patch(s,"catch(e){setError(e instanceof Error?e.message:'تعذر معالجة الصورة');}","catch(e){scanPaused.current=false;setError(e instanceof Error?e.message:'تعذر معالجة الصورة');}","resume scan after image selection failure");
s = patch(s,"const capture=async()=>{\\n    setCameraError('');\\n    try{\\n      const shot=await CameraPreview.capture({quality:92});","const capture=async()=>{\\n    setCameraError('');\\n    scanPaused.current=true;\\n    try{\\n      while(scanBusy.current) await new Promise(resolve=>setTimeout(resolve,40));\\n      const shot=await CameraPreview.capture({quality:92});","serialize preview sample and shutter capture");
s = patch(s,"}catch(e){setCameraError(e instanceof Error?e.message:'تعذر التقاط الصورة. استخدم التصوير البديل.');}","}catch(e){scanPaused.current=false;setCameraError(e instanceof Error?e.message:'تعذر التقاط الصورة. استخدم التصوير البديل.');}","resume scan after shutter failure");
write(file,s);

const ocrPath='src/utils/meter-ocr.ts';
let o=read(ocrPath);
o=patch(o,
"  const candidates = rows.flatMap(row => row.serial ? row.tokens.slice(1) : row.tokens).filter(token => onlyDigits(token) !== expected).map(token => ({ token, value: Number(token.replace(',', '.')), length: onlyDigits(token).length })).filter(x => Number.isFinite(x.value) && x.length > 0 && x.length <= 10 && x.value >= previousReading);\n  const previousLength = onlyDigits(String(previousReading)).length;\n  candidates.sort((a,b) => Math.abs(a.length-previousLength)-Math.abs(b.length-previousLength) || a.value-b.value);",
"  const candidates = rows.flatMap(row => row.serial ? row.tokens.slice(1) : /(?:ISO|CLASS|DN|PN|MAP|bar|45\\\\s*°?C)/i.test(row.line) ? [] : row.tokens).filter(token => onlyDigits(token) !== expected).map(token => ({ token, value: Number(token.replace(',', '.')), length: onlyDigits(token).length })).filter(x => Number.isFinite(x.value) && x.length > 0 && x.length <= 7 && x.value >= previousReading);\n  candidates.sort((a,b) => (a.value-previousReading)-(b.value-previousReading));",
'reading candidate ranking');
write(ocrPath,o);
const testsPath='tests/meter-ocr.test.ts';
let tests=read(testsPath);
if(!tests.includes('ignores embossed serial and meter specification numbers')) {
  tests += "\\ntest('ignores embossed serial and meter specification numbers', () => { const r=parseMeterOcrText('ISO 4064 CLASS B\\\\n00014 m3\\\\nSerial: 26011572','011572',10); assert.equal(r.reading,'00014'); });\\n";
  write(testsPath,tests);
}
console.log('Offline live serial tracking, moving OCR frame, rotation handling, and safer reading selection applied.');
