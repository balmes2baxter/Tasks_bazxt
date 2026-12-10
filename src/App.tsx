import React, { useEffect, useRef, useState } from 'react';
import {
  CheckSquare,
  Download,
  Moon,
  Smartphone,
  StickyNote,
  Store,
  Sun,
  Target,
  Upload,
  Wallet,
} from 'lucide-react';
import { TabKey } from './types';
import { useAppStore } from './store/useAppStore';
import { TodayView } from './components/TodayView';
import { GoalsView } from './components/GoalsView';
import { ClientsView } from './components/ClientsView';
import { CommissionsView } from './components/CommissionsView';
import { NotesView } from './components/NotesView';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const NAV_ITEMS: { key: TabKey; label: string; short: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: 'hoy', label: 'Hoy & Daily', short: 'Hoy', icon: CheckSquare },
  { key: 'metas', label: 'Metas & Videos', short: 'Metas', icon: Target },
  { key: 'clientes', label: 'Clientes Vendix', short: 'Clientes', icon: Store },
  { key: 'comisiones', label: 'QUICKSS S.A.S.', short: 'Comisiones', icon: Wallet },
  { key: 'notas', label: 'Notas rápidas', short: 'Notas', icon: StickyNote },
];

export default function App() {
  const { state, setState, exportBackup, importBackup } = useAppStore();
  const [activeTab, setActiveTab] = useState<TabKey>('hoy');
  const [toast, setToast] = useState<string | null>(null);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((current) => (current === msg ? null : current));
    }, 2400);
  };

  const handleInstallPWA = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const res = await installPrompt.userChoice;
    if (res.outcome === 'accepted') {
      showToast('App instalada');
      setInstallPrompt(null);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ok = await importBackup(file);
    showToast(ok ? 'Respaldo restaurado correctamente' : 'Archivo de respaldo inválido');
    e.target.value = '';
  };

  const toggleTheme = () => {
    setState((prev) => ({ ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' }));
  };

  const pendingToday = state.tasks.filter((t) => !t.done).length;
  const activeNav = NAV_ITEMS.find((n) => n.key === activeTab)!;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800 px-4 py-5 justify-between">
        <div className="space-y-6">
          {/* Brand */}
          <div className="flex items-center gap-3 px-2">
            <div className="w-9 h-9 rounded-xl bg-slate-900 dark:bg-emerald-500 flex items-center justify-center text-emerald-400 dark:text-slate-950 font-extrabold text-lg shadow-xs">
              V
            </div>
            <div>
              <div className="font-display font-bold text-sm tracking-tight text-slate-900 dark:text-white">
                Vendix Focus
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Autonomía · Metas · PWA
              </div>
            </div>
          </div>

          {/* Nav Links */}
          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => setActiveTab(item.key)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
                    active
                      ? 'bg-slate-900 dark:bg-emerald-500 text-white dark:text-slate-950 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </span>
                  {item.key === 'hoy' && pendingToday > 0 && (
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full tabular-nums ${
                        active
                          ? 'bg-white/20 text-white dark:bg-slate-950/20 dark:text-slate-950'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {pendingToday}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Footer Controls */}
        <div className="space-y-2 pt-4 border-t border-slate-200/80 dark:border-slate-800">
          {installPrompt && (
            <button
              onClick={handleInstallPWA}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold py-2 px-3 transition cursor-pointer"
            >
              <Smartphone className="w-4 h-4" />
              Instalar App (PWA)
            </button>
          )}
          <div className="grid grid-cols-3 gap-1.5">
            <button
              onClick={toggleTheme}
              title="Cambiar tema"
              className="flex items-center justify-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 py-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              {state.theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={() => {
                exportBackup();
                showToast('Respaldo JSON descargado');
              }}
              title="Exportar respaldo JSON"
              className="flex items-center justify-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 py-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              title="Importar respaldo JSON"
              className="flex items-center justify-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 py-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-[10px] text-center text-slate-400">
            Guardado automático local · Offline ready
          </p>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen pb-20 lg:pb-8">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 backdrop-blur-md bg-slate-50/85 dark:bg-slate-950/85 border-b border-slate-200/70 dark:border-slate-800/80 px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="lg:hidden w-8 h-8 rounded-lg bg-slate-900 dark:bg-emerald-500 flex items-center justify-center text-emerald-400 dark:text-slate-950 font-extrabold text-sm">
              V
            </div>
            <div>
              <h1 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white leading-tight">
                {activeNav.label}
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block">
                {new Intl.DateTimeFormat('es-CO', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                }).format(new Date())}
              </p>
            </div>
          </div>

          {/* Mobile Quick Controls */}
          <div className="flex lg:hidden items-center gap-1.5">
            {installPrompt && (
              <button
                onClick={handleInstallPWA}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold px-2.5 py-1.5 cursor-pointer"
              >
                <Smartphone className="w-3.5 h-3.5" />
                Instalar
              </button>
            )}
            <button
              onClick={toggleTheme}
              className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
              aria-label="Cambiar tema"
            >
              {state.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              onClick={() => {
                exportBackup();
                showToast('Respaldo JSON descargado');
              }}
              className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
              aria-label="Exportar respaldo"
            >
              <Download className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Active View Container */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
          {activeTab === 'hoy' && (
            <TodayView
              state={state}
              setState={setState}
              onNavigate={setActiveTab}
              onToast={showToast}
            />
          )}
          {activeTab === 'metas' && (
            <GoalsView state={state} setState={setState} onToast={showToast} />
          )}
          {activeTab === 'clientes' && (
            <ClientsView state={state} setState={setState} onToast={showToast} />
          )}
          {activeTab === 'comisiones' && (
            <CommissionsView state={state} setState={setState} onToast={showToast} />
          )}
          {activeTab === 'notas' && (
            <NotesView state={state} setState={setState} onToast={showToast} />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-2 py-1.5 flex items-center justify-around">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.key;
          return (
            <button
              key={item.key}
              onClick={() => setActiveTab(item.key)}
              className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl text-[10px] font-semibold transition cursor-pointer ${
                active
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.short}</span>
            </button>
          );
        })}
      </nav>

      {/* Hidden file input for JSON restore */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json"
        onChange={handleImportFile}
        className="hidden"
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-50 rounded-xl bg-slate-900 dark:bg-emerald-500 text-white dark:text-slate-950 text-xs font-semibold px-4 py-2.5 shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
