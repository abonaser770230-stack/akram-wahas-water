import fs from 'node:fs';
const root = process.argv[2] || '.';
const file = root + '/src/components/AppLayout.tsx';
let source = fs.readFileSync(file, 'utf8');
const anchor = [
  '        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 pb-24 lg:pb-8">',
  '          {children}',
  '        </main>',
].join('\n');
const replacement = [
'        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 pb-24 lg:pb-8">',
'          {children}',
'          <footer dir="rtl" className="no-print mt-10 mb-2 overflow-hidden rounded-3xl border border-[#D6A84B]/25 bg-gradient-to-l from-[#102D42] via-[#153F53] to-[#087E8B] text-white shadow-lg shadow-[#102D42]/10">',
'            <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">',
'              <a href="tel:+967771303316" className="group flex min-w-0 items-center gap-3 rounded-2xl text-right outline-none focus-visible:ring-2 focus-visible:ring-white" aria-label="الاتصال بشركة سنوكيتا تكنولوجي على الرقم 771303316">',
'                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-[#F2D58A] transition-transform group-hover:scale-105">',
'                  <span aria-hidden="true" className="text-2xl">✆</span>',
'                </span>',
'                <span className="min-w-0">',
'                  <span className="block text-[10px] font-semibold tracking-[0.16em] text-cyan-100/75">تصميم وهندسة وتطوير</span>',
'                  <span className="mt-1 block text-sm font-extrabold leading-6 text-white sm:text-base">سنوكيتا تكنولوجي للأنظمة والبرمجيات</span>',
'                  <span className="mt-1 block text-xs text-cyan-100/80">اضغط هنا للاتصال · 771303316</span>',
'                </span>',
'              </a>',
'              <a href="https://wa.me/967771303316" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-2xl border border-[#8EE7C0]/30 bg-[#16845B] px-5 text-sm font-extrabold text-white shadow-md shadow-black/10 transition hover:bg-[#116F4C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#153F53]">',
'                <span aria-hidden="true" className="text-lg">◉</span>',
'                تواصل عبر واتساب',
'              </a>',
'            </div>',
'            <div className="border-t border-white/10 px-5 py-2.5 text-center text-[10px] font-medium text-cyan-100/65">',
'              © {new Date().getFullYear()} سنوكيتا تكنولوجي · جميع الحقوق محفوظة',
'            </div>',
'          </footer>',
'        </main>',
].join('\n');
if (!source.includes('سنوكيتا تكنولوجي للأنظمة والبرمجيات')) {
  if (!source.includes(anchor)) throw new Error('Could not find shared application content container in AppLayout.tsx');
  source = source.replace(anchor, replacement);
  fs.writeFileSync(file, source);
}
const capacitorPath = root + '/capacitor.config.json';
const config = JSON.parse(fs.readFileSync(capacitorPath, 'utf8'));
if (config.appId !== 'com.akramwahas.water.v3') throw new Error('Unexpected Android application ID; refusing to change update identity: ' + config.appId);
fs.writeFileSync(capacitorPath, JSON.stringify(config, null, 2) + '\n');
console.log('Added Snookita Technology call and WhatsApp links; preserved Android application ID.');
