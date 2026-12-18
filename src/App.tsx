import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  CheckSquare,
  Cloud,
  CloudOff,
  Download,
  Moon,
  RefreshCw,
  Smartphone,
  Store,
  Sun,
  Upload,
  Wallet,
} from 'lucide-react';
import { SimpleTab } from './types';
import { useAppStore } from './store/useAppStore';
import { TodayView } from './components/TodayView';
import { PaymentsView } from './components/PaymentsView';
import { ClientsView } from './components/ClientsView';
import { NotificationsModal } from './components/NotificationsModal';
import { todayISO } from './utils/format';
import { triggerLocalPhoneNotification } from './utils/notifications';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const TABS: { key: SimpleTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: 'hoy', label: 'Hoy', icon: CheckSquare },
  { key: 'pagos', label: 'Pagos (%)', icon: Wallet },
  { key: 'clientes', label: 'Clientes', icon: Store },
];

export default function App() {
  const { state, setState, syncStatus, refreshFromCloud, exportBackup, importBackup } =
    useAppStore();
  const [activeTab, setActiveTab] = useState<SimpleTab>('hoy');
  const [prefillConcept, setPrefillConcept] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Daily local reminder check when browser notifications are enabled
  useEffect(() => {
    if (!state.notifications.browserAlertsEnabled) return;
    const checkReminder = () => {
      const today = todayISO();
      if (state.notifications.lastReminderDate === today) return;
      const [hStr, mStr] = (state.notifications.dailyReminderTime || '08:00').split(':');
      const now = new Date();
      if (
        now.getHours() > Number(hStr) ||
        (now.getHours() === Number(hStr) && now.getMinutes() >= Number(mStr))
      ) {
        const pending = state.tasks.filter((t) => !t.done).length;
        void triggerLocalPhoneNotification(
          'Vendix Focus · Plan de hoy',
          pending > 0
            ? `Tienes ${pending} tareas pendientes. Entra para tachar o dictar por voz.`
            : 'Entra y dicta tu plan de hoy por voz.'
        );
        setState((prev) => ({
          ...prev,
          notifications: { ...prev.notifications, lastReminderDate: today },
        }));
      }
    };
    checkReminder();
    const id = window.setInterval(checkReminder, 60_000);
    return () => window.clearInterval(id);
  }, [
    state.notifications.browserAlertsEnabled,
    state.notifications.dailyReminderTime,
    state.notifications.lastReminderDate,
    state.tasks,
    setState,
  ]);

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
      setToast((curr) => (curr === msg ? null : curr));
    }, 2400);
  };

  const handleGoPayments = (concept?: string) => {
    if (concept) setPrefillConcept(concept);
    setActiveTab('pagos');
  };

  const handleInstall = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const res = await installPrompt.userChoice;
    if (res.outcome === 'accepted') {
      showToast('PWA instalada');
      setInstallPrompt(null);
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ok = await importBackup(file);
    showToast(ok ? 'Respaldo restaurado' : 'Archivo inválido');
    e.target.value = '';
  };

  const pendingTasks = state.tasks.filter((t) => !t.done).length;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-20 sm:pb-10">
      {/* Clean Minimal Top Header */}
      <header className="sticky top-0 z-20 backdrop-blur-md bg-white/85 dark:bg-slate-900/85 border-b border-slate-200/80 dark:border-slate-800">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-slate-900 dark:bg-emerald-500 flex items-center justify-center text-emerald-400 dark:text-slate-950 font-extrabold text-sm">
              V
            </div>
            <span className="font-display font-bold text-sm sm:text-base tracking-tight">
              Vendix Focus
            </span>
          </div>

          {/* Desktop Center Segmented Tabs */}
          <nav className="hidden sm:flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                  {tab.key === 'hoy' && pendingTasks > 0 && (
                    <span className="ml-0.5 text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                      {pendingTasks}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Quick Actions */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={async () => {
                const ok = await refreshFromCloud();
                showToast(ok ? 'Sincronizado con Supabase' : 'Sin conexión a Supabase');
              }}
              title="Estado de guardado en Supabase (clic para sincronizar)"
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                syncStatus === 'saved'
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : syncStatus === 'syncing'
                    ? 'bg-sky-500/10 text-sky-700 dark:text-sky-300'
                    : 'bg-amber-500/12 text-amber-700 dark:text-amber-300'
              }`}
            >
              {syncStatus === 'syncing' ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : syncStatus === 'saved' ? (
                <Cloud className="w-3.5 h-3.5" />
              ) : (
                <CloudOff className="w-3.5 h-3.5" />
              )}
              <span className="hidden md:inline">
                {syncStatus === 'syncing'
                  ? 'Guardando…'
                  : syncStatus === 'saved'
                    ? 'Nube OK'
                    : syncStatus === 'offline'
                      ? 'Offline'
                      : 'Reintentar'}
              </span>
            </button>
            {installPrompt && (
              <button
                onClick={handleInstall}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold px-2.5 py-1.5 cursor-pointer"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Instalar</span>
              </button>
            )}
            <button
              onClick={() => setNotifOpen(true)}
              title="Notificaciones al teléfono y WhatsApp"
              className="relative p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {(state.notifications.whatsappPhone || state.notifications.browserAlertsEnabled) && (
                <span className="w-2 h-2 rounded-full bg-emerald-500 absolute top-1.5 right-1.5" />
              )}
            </button>
            <button
              onClick={() =>
                setState((prev) => ({ ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' }))
              }
              title="Tema claro/oscuro"
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {state.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              onClick={() => {
                exportBackup();
                showToast('Respaldo JSON descargado');
              }}
              title="Exportar respaldo"
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Download className="w-4 h-4" />
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              title="Importar respaldo"
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-5 sm:py-6">
        {activeTab === 'hoy' && (
          <TodayView
            state={state}
            setState={setState}
            onGoPayments={handleGoPayments}
            onNavigate={setActiveTab}
            onToast={showToast}
          />
        )}
        {activeTab === 'pagos' && (
          <PaymentsView
            state={state}
            setState={setState}
            prefillConcept={prefillConcept}
            onClearPrefill={() => setPrefillConcept('')}
            onToast={showToast}
          />
        )}
        {activeTab === 'clientes' && (
          <ClientsView
            state={state}
            setState={setState}
            onRegisterPayment={handleGoPayments}
            onToast={showToast}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-3 py-1.5 grid grid-cols-3">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex flex-col items-center gap-0.5 py-1 rounded-xl text-[11px] font-semibold cursor-pointer ${
                active
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      <input
        ref={fileInputRef}
        type="file"
        accept="application/json"
        onChange={handleImport}
        className="hidden"
      />

      <NotificationsModal
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        state={state}
        setState={setState}
        onToast={showToast}
      />

      {toast && (
        <div className="fixed bottom-20 sm:bottom-6 right-4 sm:right-6 z-50 rounded-xl bg-slate-900 dark:bg-emerald-500 text-white dark:text-slate-950 text-xs font-semibold px-4 py-2.5 shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
