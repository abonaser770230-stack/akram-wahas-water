import fs from 'node:fs';
const root=process.argv[2]||'.';
const p=root+'/src/App.tsx';
let s=fs.readFileSync(p,'utf8');
const marker="export default function App() {";
if(!s.includes(marker)) throw new Error('App entry point not found; camera permission patch stopped.');
if(s.includes('startupCameraPermissionRequest')) throw new Error('Camera startup permission is already configured.');
s=s.replace(marker, marker+`
  // Request camera access immediately when the app opens; release the stream until the user scans a meter.
  useEffect(() => {
    let cancelled = false;
    const requestCameraPermission = async () => {
      if (!navigator.mediaDevices?.getUserMedia) return;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment' } });
        stream.getTracks().forEach(track => track.stop());
      } catch (error) {
        if (!cancelled) console.info('Camera permission was not granted or is unavailable.', error);
      }
    };
    void requestCameraPermission();
    return () => { cancelled = true; };
  }, []);
`);
fs.writeFileSync(p,s);
console.log('Startup camera permission request added.');
