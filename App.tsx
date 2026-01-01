
import React, { useState, useEffect } from 'react';
import { initializeApp, getApp, getApps } from 'firebase/app';
import { getAuth, onAuthStateChanged, signInAnonymously, signInWithCustomToken } from 'firebase/auth';
import { getFirestore, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { 
  Calendar, 
  Target, 
  BookOpen, 
  FileText, 
  ChevronRight, 
  Check, 
  X, 
  ChevronLeft 
} from 'lucide-react';

declare global {
  var __firebase_config: string;
  var __app_id: string;
  var __initial_auth_token: string;
}

const LOCAL_STORAGE_KEY = 'planner_2026_local_data';
const THEME_COLOR = '#F2C9CC';

const createInitialTodoList = () => Array(12).fill(null).map(() => ({ text: '', status: null }));

const INITIAL_DATA = {
  pixels: { smoking: {}, food: {} },
  goals: [
    { text: "Mudar de emprego.", status: null },
    { text: "Parar de tomar refrigerantes e sucos artificiais.", status: null },
    { text: "Alcançar o objetivo de 52kg", status: null },
    { text: "Comprar uma moto 0km. ", status: null },
    { text: "Ter minha certificação ANBIMA", status: null },
    { text: "Ter um aproveitamento de, pelo menos, 70% no ENEM./Entrar para a faculdade", status: null },
    { text: "...", status: null }, { text: "...", status: null }, { text: "...", status: null }, { text: "...", status: null }
  ],
  monthly: {},
  notes: ''
};

let auth: any = null;
let db: any = null;
let isFirebaseEnabled = false;

try {
  const configStr = typeof __firebase_config !== 'undefined' ? __firebase_config : null;
  if (configStr && !configStr.includes('mock-api-key')) {
    const firebaseConfig = JSON.parse(configStr);
    const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
    isFirebaseEnabled = true;
  }
} catch (err) {
  console.warn("Firebase falhou ao inicializar. Usando modo LocalStorage.");
}

const appId = typeof __app_id !== 'undefined' ? __app_id : 'planner-2026-v1';

const MONTHS = [
  "JANEIRO", "FEVEREIRO", "MARÇO", "ABRIL", "MAIO", "JUNHO",
  "JULHO", "AGOSTO", "SETEMBRO", "OUTUBRO", "NOVEMBRO", "DEZEMBRO"
];

const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

const PIXEL_LEGENDS: any = {
  smoking: [
    { label: "Dias ideais", color: "bg-[#d1fadf]", value: 1, desc: "Nada de cigarros eletrônicos ou branco" },
    { label: "Estresse/Ansiedade", color: "bg-[#F97C7C]", value: 2, desc: "Dias em que me senti muito estressada/ansiosa" },
    { label: "Dias tristes", color: "bg-[#d1e9ff]", value: 3, desc: "Dias em que me senti triste" },
    { label: "Impulsão", color: "bg-[#E89C73]", value: 4, desc: "Dias em que fumei sem nem parar pra pensar" },
    { label: "Livres de culpa", color: "bg-[#fef9c3]", value: 5, desc: "Dia de barzinho ou evento" },
  ],
  food: [
    { label: "Dias ideais", color: "bg-[#d1fadf]", value: 1, desc: "Nada de ultraprocessados, besteiras, excessos..." },
    { label: "Estresse/Ansiedade", color: "bg-[#F97C7C]", value: 2, desc: "Dias em que me senti muito estressada/ansiosa" },
    { label: "Dias tristes", color: "bg-[#d1e9ff]", value: 3, desc: "Dias em que me senti triste" },
    { label: "Impulsão", color: "bg-[#E89C73]", value: 4, desc: "Dias em que comi feito um animal - excessos, gula..." },
    { label: "Livres de culpa", color: "bg-[#fef9c3]", value: 5, desc: "Dias em que tudo bem comer besteiras ou um pouco a mais" },
  ]
};

// --- COMPONENTES AUXILIARES ---

function useAutoSaveText(initialValue: string, onSave: (val: string) => void) {
  const [localValue, setLocalValue] = useState(initialValue || '');
  useEffect(() => { setLocalValue(initialValue || ''); }, [initialValue]);
  return {
    value: localValue,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setLocalValue(e.target.value),
    onBlur: () => { if (localValue !== initialValue) onSave(localValue); }
  };
}

const PixelCalendar = ({ data, onEditPixel }: { data: any, onEditPixel: (mIdx: number, day: number, view: 'smoking' | 'food') => void }) => {
  const [view, setView] = useState<'smoking' | 'food'>('smoking');
  
  const getBgColor = (monthIdx: number, day: number) => {
    const val = data.pixels?.[view]?.[monthIdx]?.[day];
    if (!val) return 'bg-white/40';
    const legend = PIXEL_LEGENDS[view].find((l: any) => l.value === val);
    return legend ? legend.color : 'bg-white/40';
  };

  return (
    <div className="p-4 max-w-5xl mx-auto pb-24 animate-in relative">
      <div className="flex flex-col sm:flex-row justify-between items-center mb-6 gap-4">
        <h1 className="text-xl sm:text-2xl font-serif font-bold text-gray-800 uppercase tracking-widest text-center sm:text-left">
          {view === 'smoking' ? 'dias sem fumar em 2026' : 'histórico alimentar de 2026'}
        </h1>
        <button 
          onClick={() => setView(view === 'smoking' ? 'food' : 'smoking')}
          className="w-full sm:w-auto px-6 py-3 bg-white/60 border border-white/40 rounded-full text-sm font-bold hover:bg-white transition-all shadow-sm uppercase tracking-tighter active:scale-95"
        >
          Trocar para {view === 'smoking' ? 'Alimentação' : 'Cigarro'}
        </button>
      </div>

      <div className="overflow-x-auto bg-white/60 p-3 sm:p-6 rounded-2xl shadow-sm border border-white/40 backdrop-blur-sm scrollbar-hide">
        <div className="grid grid-cols-[25px_repeat(12,1fr)] gap-1 min-w-[650px] sm:min-w-full">
          <div className="h-8"></div>
          {MONTHS.map(m => <div key={m} className="text-[9px] sm:text-[10px] text-center font-bold text-gray-500">{m.substring(0,3)}</div>)}
          
          {[...Array(31)].map((_, dIdx) => (
            <React.Fragment key={dIdx}>
              <div className="text-[9px] sm:text-[10px] flex items-center justify-center font-bold text-gray-500">{dIdx + 1}</div>
              {MONTHS.map((_, mIdx) => {
                const day = dIdx + 1;
                const isValidDay = day <= DAYS_IN_MONTH[mIdx];
                return (
                  <div 
                    key={`${mIdx}-${dIdx}`}
                    onClick={() => isValidDay && onEditPixel(mIdx, day, view)}
                    className={`h-6 sm:h-8 rounded-sm sm:rounded-md border border-white/20 transition-all cursor-pointer ${!isValidDay ? 'bg-transparent border-none pointer-events-none' : getBgColor(mIdx, day)} active:scale-125`}
                  ></div>
                );
              })}
            </React.Fragment>
          ))}
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-3">
        {PIXEL_LEGENDS[view].map((item: any) => (
          <div key={item.label} className="flex items-start gap-3 p-4 bg-white/40 rounded-xl border border-white/30">
            <div className={`w-10 h-10 shrink-0 rounded-md ${item.color} border border-white/40 shadow-sm`}></div>
            <div>
              <p className="font-serif font-bold text-gray-800 italic text-sm leading-tight">{item.label}</p>
              <p className="text-[10px] sm:text-[11px] text-gray-600 mt-1 leading-snug">{item.desc}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const GoalsPage = ({ data, saveData }: { data: any, saveData: (d: any) => void }) => (
  <div className="p-6 max-w-2xl mx-auto pb-24 animate-in">
    <h1 className="text-2xl sm:text-3xl font-serif font-bold text-center mb-10 text-gray-800 tracking-widest uppercase">Minhas Metas 2026</h1>
    <div className="space-y-6">
      {data.goals.map((goal: any, idx: number) => {
        const saveHandler = (val: string) => {
          const newGoals = [...data.goals];
          newGoals[idx] = { ...newGoals[idx], text: val };
          saveData({ ...data, goals: newGoals });
        };
        const inputProps = useAutoSaveText(goal.text, saveHandler);
        return (
          <div key={idx} className="flex items-center gap-4">
            <div 
              onClick={() => {
                const current = data.goals[idx].status;
                const next = current === 'check' ? 'x' : (current === 'x' ? null : 'check');
                const newGoals = [...data.goals];
                newGoals[idx] = { ...newGoals[idx], status: next };
                saveData({ ...data, goals: newGoals });
              }}
              className="w-10 h-10 shrink-0 rounded-full border-2 border-white flex items-center justify-center cursor-pointer bg-white/20 shadow-sm active:scale-90 transition-transform"
            >
              {goal.status === 'check' && <Check className="w-6 h-6 text-green-600" />}
              {goal.status === 'x' && <X className="w-6 h-6 text-red-500" />}
            </div>
            <input {...inputProps} className="flex-1 bg-transparent border-b border-dashed border-white/60 py-2 font-serif italic text-base sm:text-lg text-gray-800 focus:outline-none focus:border-white placeholder-white/30" />
          </div>
        );
      })}
    </div>
  </div>
);

// Added key property to MonthlyTodoItem props to resolve TypeScript error when used in a list map
const MonthlyTodoItem = ({ item, idx, onUpdate }: { item: any, idx: number, onUpdate: (idx: number, field: string, value: any) => void, key?: React.Key }) => {
  const { value, onChange, onBlur } = useAutoSaveText(item.text, (val) => onUpdate(idx, 'text', val));
  
  return (
    <div className="flex items-center gap-3 group">
      <div 
        onClick={() => {
          const current = item.status;
          const next = current === 'check' ? 'x' : (current === 'x' ? null : 'check');
          onUpdate(idx, 'status', next);
        }}
        className="w-8 h-8 shrink-0 rounded-full border border-white flex items-center justify-center cursor-pointer bg-white/10 shadow-sm active:scale-90 transition-all hover:bg-white/30"
      >
        {item.status === 'check' && <Check className="w-4 h-4 text-green-600 stroke-[3px]" />}
        {item.status === 'x' && <X className="w-4 h-4 text-red-500 stroke-[3px]" />}
      </div>
      <input 
        type="text"
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        className="flex-1 bg-transparent border-b border-white/10 py-1 font-serif italic text-sm sm:text-base text-gray-800 focus:outline-none focus:border-white transition-colors placeholder-gray-400/30"
        placeholder="..."
      />
    </div>
  );
};

const SingleMonthView = ({ monthIdx, data, saveData, onBack }: { monthIdx: number, data: any, saveData: (d: any) => void, onBack: () => void }) => {
  const monthData = data.monthly[monthIdx] || { todo: createInitialTodoList(), note: '' };
  const todoList = Array.isArray(monthData.todo) ? monthData.todo : createInitialTodoList();

  const handleTodoUpdate = (idx: number, field: string, value: any) => {
    const newTodoList = [...todoList];
    newTodoList[idx] = { ...newTodoList[idx], [field]: value };
    const newMonthly = { ...data.monthly };
    newMonthly[monthIdx] = { ...monthData, todo: newTodoList };
    saveData({ ...data, monthly: newMonthly });
  };

  const handleNoteSave = (v: string) => {
    const newMonthly = { ...data.monthly };
    newMonthly[monthIdx] = { ...monthData, note: v };
    saveData({ ...data, monthly: newMonthly });
  };

  return (
    <div className="p-4 max-w-5xl mx-auto pb-24 animate-in">
      <button onClick={onBack} className="flex items-center gap-2 text-gray-800/60 mb-8 font-bold uppercase text-[10px] tracking-widest active:opacity-50 hover:text-gray-800 transition-colors">
        <ChevronLeft className="w-4 h-4" /> Voltar aos Meses
      </button>
      
      <div className="text-center mb-12">
        <h2 className="text-5xl sm:text-7xl font-serif font-bold text-gray-800 tracking-tighter uppercase leading-none">{MONTHS[monthIdx]}</h2>
        <div className="w-16 h-1 bg-white/40 mx-auto mt-4 rounded-full"></div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
        <div className="bg-white/20 backdrop-blur-sm p-8 rounded-[2rem] border border-white/30 shadow-sm">
          <h3 className="text-xs font-serif font-bold mb-8 border-b border-white/30 pb-3 uppercase tracking-[0.2em] text-gray-800 italic">Lista de Tarefas</h3>
          <div className="space-y-5">
            {todoList.map((item: any, idx: number) => (
              <MonthlyTodoItem key={idx} item={item} idx={idx} onUpdate={handleTodoUpdate} />
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-6">
          <div className="bg-white/30 backdrop-blur-sm p-8 rounded-[2rem] border border-white/30 shadow-sm flex-1">
            <h3 className="text-xs font-serif font-bold mb-6 border-b border-white/30 pb-3 uppercase tracking-[0.2em] text-gray-800 italic">Notas do Mês</h3>
            <textarea 
              {...useAutoSaveText(monthData.note, handleNoteSave)}
              className="w-full h-full min-h-[300px] bg-transparent font-serif italic text-base text-gray-800 leading-relaxed focus:outline-none resize-none scrollbar-hide"
              placeholder="Suas memórias, metas específicas ou reflexões aqui..."
            />
          </div>
          <div className="bg-[#F97C7C]/10 border border-[#F97C7C]/20 p-6 rounded-[2rem] text-center italic font-serif text-sm text-[#F97C7C]/80">
            "Um pequeno passo de cada vez."
          </div>
        </div>
      </div>
    </div>
  );
};

const NotesSection = ({ data, saveData }: { data: any, saveData: (d: any) => void }) => (
  <div className="p-4 max-w-5xl mx-auto h-[80vh] flex flex-col animate-in">
    <h1 className="text-xl font-serif font-bold mb-4 text-gray-800 uppercase tracking-widest">Sessão de Notas</h1>
    <div className="flex-1 bg-white/40 p-6 rounded-2xl border border-white/20 backdrop-blur-sm overflow-hidden shadow-inner">
      <textarea 
        {...useAutoSaveText(data.notes, (val) => saveData({ ...data, notes: val }))} 
        className="w-full h-full bg-transparent font-serif italic text-base text-gray-800 leading-relaxed focus:outline-none resize-none" 
        placeholder="Escreva livremente aqui..." 
      />
    </div>
  </div>
);

// --- COMPONENTE PRINCIPAL ---

export default function App() {
  const [user, setUser] = useState<any>(null);
  const [activeTab, setActiveTab] = useState('pixels');
  const [selectedMonth, setSelectedMonth] = useState<number | null>(null);
  const [data, setData] = useState<any>(INITIAL_DATA);
  const [editingPixel, setEditingPixel] = useState<{ mIdx: number, day: number, view: 'smoking' | 'food' } | null>(null);

  useEffect(() => {
    document.title = "Planner 2026";
    const link = (document.querySelector("link[rel~='icon']") as HTMLLinkElement) || document.createElement('link');
    link.rel = 'icon';
    link.href = 'data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>💖</text></svg>';
    document.getElementsByTagName('head')[0].appendChild(link);

    const localData = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (localData) {
      try { setData(JSON.parse(localData)); } catch (e) { console.error(e); }
    }
  }, []);

  useEffect(() => {
    if (!isFirebaseEnabled) {
      setUser({ uid: 'demo-user', isAnonymous: true });
      return;
    }
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (e) {
        setUser({ uid: 'demo-user', isAnonymous: true });
      }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, (u) => { if (u) setUser(u); });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user || !isFirebaseEnabled || user.uid === 'demo-user') return;
    const docRef = doc(db, 'artifacts', appId, 'users', user.uid, 'plannerData', 'main');
    const unsubscribe = onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        const remoteData = docSnap.data();
        setData((prev: any) => ({ ...prev, ...remoteData }));
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(remoteData));
      }
    });
    return () => unsubscribe();
  }, [user]);

  const saveData = async (newData: any) => {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(newData));
    setData(newData);
    if (!user || !isFirebaseEnabled || user.uid === 'demo-user') return;
    const docRef = doc(db, 'artifacts', appId, 'users', user.uid, 'plannerData', 'main');
    try { await setDoc(docRef, newData, { merge: true }); } catch (err) { console.error(err); }
  };

  const selectPixelValue = (val: number | null) => {
    if (!editingPixel) return;
    const { mIdx, day, view } = editingPixel;
    const newPixels = { ...data.pixels };
    if (!newPixels[view]) newPixels[view] = {};
    if (!newPixels[view][mIdx]) newPixels[view][mIdx] = {};
    
    if (val === null) {
      delete newPixels[view][mIdx][day];
    } else {
      newPixels[view][mIdx][day] = val;
    }
    
    saveData({ ...data, pixels: newPixels });
    setEditingPixel(null);
  };

  if (!user) return <div className="flex flex-col items-center justify-center h-screen bg-[#F2C9CC]"><div className="w-10 h-10 border-4 border-white/40 border-t-white rounded-full animate-spin"></div></div>;

  return (
    <div className="min-h-screen bg-[#F2C9CC] text-gray-800 font-sans selection:bg-white/50 relative">
      <main className="pb-28">
        {activeTab === 'pixels' && <PixelCalendar data={data} onEditPixel={(mIdx, day, view) => setEditingPixel({ mIdx, day, view })} />}
        {activeTab === 'goals' && <GoalsPage data={data} saveData={saveData} />}
        {activeTab === 'monthly' && (
          selectedMonth === null ? (
            <div className="p-6 max-w-lg mx-auto animate-in">
              <h1 className="text-xl font-serif font-bold mb-8 text-center text-gray-800 uppercase tracking-widest">Organização Mensal</h1>
              <div className="grid grid-cols-1 gap-3">
                {MONTHS.map((month, idx) => (
                  <button key={month} onClick={() => setSelectedMonth(idx)} className="flex items-center justify-between p-6 bg-white/40 rounded-2xl border border-white/30 shadow-sm active:bg-white transition-all group hover:translate-x-1">
                    <span className="font-serif italic text-lg text-gray-800">{month}</span>
                    <ChevronRight className="w-5 h-5 text-gray-800/40 group-hover:text-gray-800 transition-colors" />
                  </button>
                ))}
              </div>
            </div>
          ) : <SingleMonthView monthIdx={selectedMonth} data={data} saveData={saveData} onBack={() => setSelectedMonth(null)} />
        )}
        {activeTab === 'notes' && <NotesSection data={data} saveData={saveData} />}
      </main>

      {/* MODAL DE SELEÇÃO DE COR */}
      {editingPixel && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/50 backdrop-blur-md overflow-hidden animate-fade-in">
          <div 
            className="bg-white/95 backdrop-blur-3xl p-6 rounded-[2.5rem] shadow-[0_35px_60px_-15px_rgba(0,0,0,0.3)] border border-white max-w-sm w-full relative"
            style={{ animation: 'modalScaleIn 0.3s cubic-bezier(0.16, 1, 0.3, 1)' }}
          >
            <div className="flex justify-between items-center mb-6">
              <h3 className="font-serif font-bold text-gray-800 uppercase tracking-widest text-sm">
                {MONTHS[editingPixel.mIdx]} • DIA {editingPixel.day}
              </h3>
              <button onClick={() => setEditingPixel(null)} className="p-2 hover:bg-gray-100 rounded-full transition-colors active:scale-90">
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>
            <div className="space-y-3">
              {PIXEL_LEGENDS[editingPixel.view].map((opt: any) => (
                <button key={opt.value} onClick={() => selectPixelValue(opt.value)} className="w-full flex items-center gap-4 p-3.5 rounded-2xl hover:bg-white/60 transition-all border border-transparent hover:border-white/40 active:scale-95 group">
                  <div className={`w-10 h-10 rounded-xl ${opt.color} shadow-sm border border-white/30 shrink-0`} />
                  <div className="text-left">
                    <p className="text-xs font-bold text-gray-900">{opt.label}</p>
                    <p className="text-[10px] text-gray-500 leading-tight mt-0.5">{opt.desc}</p>
                  </div>
                </button>
              ))}
              <div className="pt-2">
                <button onClick={() => selectPixelValue(null)} className="w-full p-4 rounded-2xl bg-gray-50 text-gray-500 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-gray-100 transition-colors active:scale-95">
                  Limpar Registro
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Navegação Inferior */}
      <nav className="fixed bottom-6 left-4 right-4 bg-white/40 backdrop-blur-2xl border border-white/50 shadow-2xl flex justify-around py-4 rounded-[2.5rem] z-50 max-w-lg mx-auto">
        {[
          { id: 'pixels', icon: Calendar, label: 'Pixels' },
          { id: 'goals', icon: Target, label: 'Goals' },
          { id: 'monthly', icon: BookOpen, label: 'Monthly' },
          { id: 'notes', icon: FileText, label: 'Notes' },
        ].map(item => {
          const isActive = activeTab === item.id;
          return (
            <button 
              key={item.id}
              onClick={() => { setActiveTab(item.id); setSelectedMonth(null); }}
              className={`flex flex-col items-center gap-1 transition-all flex-1 outline-none group`}
              style={{ color: isActive ? THEME_COLOR : 'rgba(31, 41, 55, 0.4)' }}
            >
              <div className={`p-2 rounded-2xl transition-all ${isActive ? 'bg-white scale-110 shadow-sm' : 'group-active:scale-90'}`}>
                <item.icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5px]' : 'stroke-[2px]'}`} />
              </div>
              <span className={`text-[9px] font-bold uppercase tracking-[0.15em] transition-all ${isActive ? 'opacity-100 mt-0.5 font-bold' : 'opacity-60'}`}>
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>

      <style dangerouslySetInnerHTML={{ __html: `
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,700;1,400&family=Inter:wght@400;600;700&display=swap');
        body { font-family: 'Inter', sans-serif; -webkit-tap-highlight-color: transparent; overflow-x: hidden; }
        .font-serif { font-family: 'Playfair Display', serif; }
        .scrollbar-hide::-webkit-scrollbar { display: none; }
        .scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }
        textarea { border-radius: 0; }
        input::placeholder, textarea::placeholder { font-style: italic; opacity: 0.3; color: #1f2937; }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes modalScaleIn { from { opacity: 0; transform: scale(0.9) translateY(40px); } to { opacity: 1; transform: scale(1) translateY(0); } }
        @keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
        .animate-in { animation: fadeIn 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
        .animate-fade-in { animation: fade-in 0.2s ease-out forwards; }
        @media screen and (max-width: 768px) { input, textarea { font-size: 16px !important; } }
      `}} />
    </div>
  );
}
