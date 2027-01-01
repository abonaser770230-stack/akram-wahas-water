import fs from 'node:fs';
const root=process.argv[2]||'.';
const r=p=>fs.readFileSync(root+'/'+p,'utf8'),w=(p,s)=>fs.writeFileSync(root+'/'+p,s);
function patch(p,a,b,label){let s=r(p);if(s.includes(b))return;if(!s.includes(a))throw Error('Design patch missing '+p+': '+label);w(p,s.replace(a,b));}
const screens=['src/components/AppLayout.tsx','src/components/DashboardView.tsx','src/components/CustomersView.tsx','src/components/AddReadingView.tsx','src/components/BackupsView.tsx','src/components/SettingsView.tsx','src/components/LockScreen.tsx'];
for(const p of screens){let s=r(p);s=s.replaceAll('#0B6E99','#087E8B').replaceAll('#085577','#075B67').replaceAll('#E8F4F9','#E6F5F3').replaceAll('#0A947F','#D6A84B').replaceAll('#d8ecf5','#D2EFEC');w(p,s);}
patch('src/components/AppLayout.tsx','className="min-h-screen bg-[#F3F6F9] text-slate-900 flex flex-col lg:flex-row"','className="min-h-screen bg-[#F1F7F7] text-slate-900 flex flex-col lg:flex-row"','shell');
patch('src/components/AppLayout.tsx','className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-white border-l border-slate-200 no-print"','className="hidden lg:flex lg:flex-col lg:w-72 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-[#102D42] text-white border-l border-[#23475A] shadow-xl no-print"','sidebar');
patch('src/components/AppLayout.tsx','className="px-5 py-5 border-b border-slate-100 flex items-center gap-3"','className="px-5 py-6 border-b border-white/10 flex items-center gap-3"','brand');
patch('src/components/AppLayout.tsx','className="h-10 w-10 rounded-xl bg-[#087E8B] text-white flex items-center justify-center shrink-0"','className="h-12 w-12 rounded-2xl bg-gradient-to-br from-[#087E8B] to-[#D6A84B] text-white flex items-center justify-center shrink-0 shadow-lg shadow-black/20"','brand icon');
patch('src/components/AppLayout.tsx','className="text-sm font-extrabold text-slate-900 truncate"','className="text-sm font-extrabold text-white truncate"','desktop brand name');
patch('src/components/AppLayout.tsx','className="text-xs text-slate-500 truncate">{settings.managerName}</p>','className="text-xs text-cyan-100/75 truncate mt-1">مدير النظام · {settings.managerName || \'أكرم وهاس\'}</p>','manager identity');
patch('src/components/AppLayout.tsx',"'bg-[#E6F5F3] text-[#087E8B]'","'bg-white text-[#075B67] shadow-sm'",'active nav');
patch('src/components/AppLayout.tsx',"'text-slate-600 hover:bg-slate-100 hover:text-slate-900'","'text-slate-300 hover:bg-white/10 hover:text-white'",'inactive nav');
patch('src/components/AppLayout.tsx','className="p-4 border-t border-slate-100 space-y-2.5"','className="p-4 border-t border-white/10 space-y-2.5"','sidebar footer');
patch('src/components/AppLayout.tsx','className="w-full min-h-[42px] flex items-center justify-center gap-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap"','className="w-full min-h-[42px] flex items-center justify-center gap-2 rounded-xl border border-white/15 text-xs font-semibold text-slate-200 hover:bg-white/10 hover:text-white transition-colors whitespace-nowrap"','lock button');
patch('src/components/AppLayout.tsx','className="lg:hidden sticky top-0 z-30 h-[52px] bg-white/95 backdrop-blur-md border-b border-slate-200 px-3 flex items-center justify-between gap-2 no-print"','className="lg:hidden sticky top-0 z-30 h-[58px] bg-[#102D42]/95 text-white backdrop-blur-md border-b border-[#23475A] px-3 sm:px-4 flex items-center justify-between gap-2 shadow-md no-print"','mobile header');
patch('src/components/AppLayout.tsx','className="h-8 w-8 rounded-lg bg-[#087E8B] text-white flex items-center justify-center shrink-0"','className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#087E8B] to-[#D6A84B] text-white flex items-center justify-center shrink-0"','mobile logo');
patch('src/components/AppLayout.tsx','<span className="text-sm font-extrabold text-slate-900 truncate">\n              {settings.companyName}\n            </span>','<div className="min-w-0"><span className="block text-sm font-extrabold text-white truncate">{settings.companyName}</span><span className="block text-[10px] text-cyan-100/75 truncate">مدير النظام · {settings.managerName || \'أكرم وهاس\'}</span></div>','mobile manager');
patch('src/components/AppLayout.tsx','className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-5 items-center no-print"','className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-[70px] pb-safe bg-white/96 backdrop-blur-xl border-t border-slate-200 shadow-[0_-8px_30px_rgba(16,45,66,0.08)] grid grid-cols-5 items-center no-print"','mobile navigation');
patch('src/components/DashboardView.tsx','<div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">','<div className="rounded-3xl bg-gradient-to-l from-[#102D42] via-[#164A5D] to-[#087E8B] text-white p-5 sm:p-6 shadow-lg shadow-[#102D42]/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">','dashboard hero');
patch('src/components/DashboardView.tsx','className="text-xl sm:text-2xl font-extrabold text-slate-900"','className="text-xl sm:text-2xl font-extrabold text-white"','dashboard title');
patch('src/components/DashboardView.tsx','className="mt-0.5 text-sm text-slate-500"','className="mt-1 text-sm text-cyan-100/80"','dashboard subtitle');
patch('src/components/DashboardView.tsx','className="min-h-[44px] rounded-xl bg-[#087E8B] px-4 text-sm font-semibold text-white hover:bg-[#075B67] transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"','className="min-h-[44px] rounded-xl bg-white text-[#075B67] px-4 text-sm font-bold hover:bg-cyan-50 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 shadow-sm"','dashboard action');
patch('src/components/DashboardView.tsx','className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5"','className="rounded-2xl bg-white border border-slate-200/80 shadow-sm p-4 sm:p-5 hover:shadow-md hover:-translate-y-0.5 transition-all"','dashboard cards');
patch('src/components/DashboardView.tsx','className="bg-white rounded-2xl border border-slate-200 overflow-hidden"','className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden"','dashboard list');
patch('src/components/CustomersView.tsx',"  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');","  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');\n  const [sortMode, setSortMode] = useState<'name' | 'recent' | 'balance' | 'meter'>('name');",'sort state');
patch('src/components/CustomersView.tsx',".sort((a, b) => (b.lastReadingDate || b.customer.createdAt).localeCompare(a.lastReadingDate || a.customer.createdAt) || a.customer.fullName.localeCompare(b.customer.fullName, 'ar'));",".sort((a, b) => a.customer.fullName.localeCompare(b.customer.fullName, 'ar', {sensitivity: 'base', numeric: true}));",'alphabetical default');
const oldFilter=`  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return summaries.filter((s) => {
      if (statusFilter !== 'archived' && s.customer.archivedAt) return false;
      if (statusFilter === 'archived' && !s.customer.archivedAt) return false;
      if (statusFilter === 'active' && s.customer.status !== 'active') return false;
      if (statusFilter === 'stopped' && s.customer.status !== 'stopped') return false;
      if (statusFilter === 'unpaid' && s.balance <= 0) return false;
      if (!q) return true;
      return (
        s.customer.fullName.toLowerCase().includes(q) ||
        s.customer.meterNumber.toLowerCase().includes(q) ||
        (s.customer.oldMeterNumber || '').toLowerCase().includes(q) ||
        (s.customer.phone || '').toLowerCase().includes(q)
      );
    });
  }, [search, statusFilter, summaries]);`;
const newFilter=`  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const result = summaries.filter((s) => {
      if (statusFilter !== 'archived' && s.customer.archivedAt) return false;
      if (statusFilter === 'archived' && !s.customer.archivedAt) return false;
      if (statusFilter === 'active' && s.customer.status !== 'active') return false;
      if (statusFilter === 'stopped' && s.customer.status !== 'stopped') return false;
      if (statusFilter === 'unpaid' && s.balance <= 0) return false;
      if (!q) return true;
      return s.customer.fullName.toLowerCase().includes(q) || s.customer.meterNumber.toLowerCase().includes(q) || (s.customer.oldMeterNumber || '').toLowerCase().includes(q) || (s.customer.phone || '').toLowerCase().includes(q);
    });
    return result.sort((a,b) => sortMode === 'recent' ? (b.lastReadingDate || b.customer.createdAt).localeCompare(a.lastReadingDate || a.customer.createdAt) : sortMode === 'balance' ? b.balance-a.balance || a.customer.fullName.localeCompare(b.customer.fullName,'ar') : sortMode === 'meter' ? a.customer.meterNumber.localeCompare(b.customer.meterNumber,'ar',{numeric:true}) : a.customer.fullName.localeCompare(b.customer.fullName,'ar',{sensitivity:'base',numeric:true}));
  }, [search, sortMode, statusFilter, summaries]);`;
patch('src/components/CustomersView.tsx',oldFilter,newFilter,'customer sorting');
patch('src/components/CustomersView.tsx','      {/* Customer List */}','      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm"><label className="text-xs font-bold text-slate-600" htmlFor="customer-sort">ترتيب عرض المشتركين</label><select id="customer-sort" value={sortMode} onChange={(e) => setSortMode(e.target.value as typeof sortMode)} className="min-h-[42px] w-full sm:w-56 rounded-xl border border-slate-200 bg-[#F7FAFB] px-3 text-sm font-semibold text-[#102D42] outline-none focus:border-[#087E8B] focus:ring-2 focus:ring-[#087E8B]/15"><option value="name">الاسم (أبجدياً)</option><option value="recent">آخر قراءة / الأحدث</option><option value="balance">الأعلى مديونية</option><option value="meter">رقم العداد</option></select><span className="text-xs text-slate-500 tabular-nums">النتائج: {filtered.length}</span></div>\n\n      {/* Customer List */}','sort control');
patch('src/components/CustomersView.tsx','className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 transition-colors hover:border-slate-300"','className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 sm:p-5 transition-all hover:border-[#087E8B]/40 hover:shadow-md"','customer cards');
patch('src/components/CustomersView.tsx','className="h-10 w-10 rounded-full bg-gradient-to-br from-[#087E8B] to-[#D6A84B] text-white flex items-center justify-center font-extrabold shadow-sm"','className="h-11 w-11 rounded-2xl bg-gradient-to-br from-[#102D42] to-[#087E8B] text-white flex items-center justify-center font-extrabold shadow-md shadow-[#102D42]/15"','customer avatar');
patch('src/db/storage.ts',"  managerName: '',","  managerName: 'أكرم وهاس',",'manager default');
patch('src/db/storage.ts','        settings: {...DEFAULT_SETTINGS, ...(settings || {})},',"        settings: {...DEFAULT_SETTINGS, ...(settings || {}), managerName: settings?.managerName?.trim() || DEFAULT_SETTINGS.managerName},",'existing manager fallback');
patch('src/db/storage.ts','  } else if (mirror) {\n    state = mirror;\n  }',"  } else if (mirror) {\n    state = {...mirror, settings: {...DEFAULT_SETTINGS, ...mirror.settings, managerName: mirror.settings?.managerName?.trim() || DEFAULT_SETTINGS.managerName}};\n  }",'mirror manager fallback');
patch('src/db/storage.ts','  // Migrate former default tariff to 800 YER. Historical readings retain their snapshots.',"  if (!state.settings.managerName?.trim()) { state = {...state, settings: {...state.settings, managerName: DEFAULT_SETTINGS.managerName}}; await putStateStores(state, ['settings']); }\n\n  // Migrate former default tariff to 800 YER. Historical readings retain their snapshots.",'persist manager');
patch('src/db/storage.ts',"    managerName: current.settings.managerName || raw.settings?.managerName || '',","    managerName: current.settings.managerName?.trim() || raw.settings?.managerName?.trim() || DEFAULT_SETTINGS.managerName,",'import manager fallback');
patch('src/components/LockScreen.tsx',"const [managerName, setManagerName] = useState(settings.managerName || '');","const [managerName, setManagerName] = useState(settings.managerName || 'أكرم وهاس');",'lock manager default');
patch('src/components/SettingsView.tsx','                اسم المدير','                مدير النظام','settings label');
let css=r('src/index.css');if(!css.includes('premium water-inspired application theme'))css+=`\n/* Akram & Wahas Water — premium water-inspired application theme */\n:root{color-scheme:light;--app-navy:#102D42;--app-teal:#087E8B;--app-gold:#D6A84B;--app-canvas:#F1F7F7;}\nbody{background:radial-gradient(ellipse at 90% 0%,rgba(8,126,139,.055),transparent 34rem),var(--app-canvas);}\nbutton,input,select,textarea{-webkit-tap-highlight-color:transparent;}\ninput:focus-visible,select:focus-visible,textarea:focus-visible,button:focus-visible{outline-color:var(--app-teal);}\n`;w('src/index.css',css);
console.log('Premium UI theme and Akram & Wahas administrator identity applied.');
