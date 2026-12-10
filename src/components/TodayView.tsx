import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCopy,
  History,
  Plus,
  Sparkles,
  Target,
  Trash2,
  Wrench,
  Zap,
} from 'lucide-react';
import { AppState, Pillar, Priority, TabKey, Task, WorkMode } from '../types';
import { formatMonthLabel, formatShortDate, PILLAR_META, todayISO, uid } from '../utils/format';

interface TodayViewProps {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  onNavigate: (tab: TabKey) => void;
  onToast: (msg: string) => void;
}

const PILLAR_LIST: Pillar[] = ['autoservicio', 'implementadores', 'marketing', 'cuentas', 'general'];

export function TodayView({ state, setState, onNavigate, onToast }: TodayViewProps) {
  const [title, setTitle] = useState('');
  const [pillar, setPillar] = useState<Pillar>('autoservicio');
  const [workMode, setWorkMode] = useState<WorkMode>('autonomo');
  const [priority, setPriority] = useState<Priority>('media');
  const [filterPillar, setFilterPillar] = useState<Pillar | 'todas'>('todas');
  const [showCompleted, setShowCompleted] = useState(true);

  // Daily composer state
  const [ayer, setAyer] = useState('');
  const [hoyText, setHoyText] = useState('');
  const [bloqueante, setBloqueante] = useState('');
  const [showHistory, setShowHistory] = useState(false);

  const today = todayISO();

  const visibleTasks = useMemo(() => {
    return state.tasks
      .filter((t) => (filterPillar === 'todas' ? true : t.pillar === filterPillar))
      .filter((t) => (showCompleted ? true : !t.done))
      .sort((a, b) => {
        if (a.done !== b.done) return a.done ? 1 : -1;
        const prioOrder: Record<Priority, number> = { alta: 0, media: 1, baja: 2 };
        return prioOrder[a.priority] - prioOrder[b.priority];
      });
  }, [state.tasks, filterPillar, showCompleted]);

  const stats = useMemo(() => {
    const total = state.tasks.length;
    const done = state.tasks.filter((t) => t.done).length;
    const autoCount = state.tasks.filter((t) => t.workMode === 'autonomo').length;
    const manualCount = total - autoCount;
    const autoPct = total === 0 ? 100 : Math.round((autoCount / total) * 100);
    return { total, done, autoCount, manualCount, autoPct };
  }, [state.tasks]);

  const monthlyPct = useMemo(() => {
    const { currentValue, targetValue, milestones } = state.monthlyGoal;
    const metricPct = targetValue > 0 ? Math.min(100, Math.round((currentValue / targetValue) * 100)) : 0;
    const msDone = milestones.filter((m) => m.done).length;
    const msPct = milestones.length > 0 ? Math.round((msDone / milestones.length) * 100) : metricPct;
    return Math.round((metricPct + msPct) / 2);
  }, [state.monthlyGoal]);

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) return;
    const newTask: Task = {
      id: uid('task'),
      title: clean,
      done: false,
      pillar,
      workMode,
      priority,
      date: today,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, tasks: [newTask, ...prev.tasks] }));
    setTitle('');
    onToast('Tarea agregada');
  };

  const toggleTask = (id: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
    }));
  };

  const toggleWorkMode = (id: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === id ? { ...t, workMode: t.workMode === 'autonomo' ? 'manual' : 'autonomo' } : t
      ),
    }));
  };

  const deleteTask = (id: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== id),
    }));
  };

  const bumpMonthlyMetric = (delta: number) => {
    setState((prev) => ({
      ...prev,
      monthlyGoal: {
        ...prev.monthlyGoal,
        currentValue: Math.max(0, prev.monthlyGoal.currentValue + delta),
      },
    }));
  };

  const buildDailySummary = () => {
    const completedList = state.tasks.filter((t) => t.done).map((t) => `• ${t.title}`);
    const pendingList = state.tasks.filter((t) => !t.done).map((t) => `• ${t.title}`);
    const ayerVal = ayer.trim() || (completedList.length ? completedList.join('\n') : '• Seguimiento operativo y avance en Vendix');
    const hoyVal = hoyText.trim() || (pendingList.length ? pendingList.slice(0, 5).join('\n') : '• Enfoque en autonomía y cierres');
    const bloqVal = bloqueante.trim() || 'Ninguno crítico por ahora.';
    return `📌 DAILY VENDIX (${formatShortDate(today)})\n\n✅ Ayer / Completado:\n${ayerVal}\n\n🎯 Hoy:\n${hoyVal}\n\n🚧 Bloqueante:\n${bloqVal}\n\n⚡ Balance autonomía: ${stats.autoPct}% sistemas autónomos vs ${100 - stats.autoPct}% operación manual.`;
  };

  const copyDaily = async () => {
    const text = buildDailySummary();
    try {
      await navigator.clipboard.writeText(text);
      onToast('Daily copiado al portapapeles');
    } catch {
      onToast('No se pudo copiar automáticamente');
    }
  };

  const saveDailyLog = () => {
    const completedList = state.tasks.filter((t) => t.done).map((t) => t.title);
    const pendingList = state.tasks.filter((t) => !t.done).map((t) => t.title);
    const log = {
      id: uid('daily'),
      date: today,
      ayer: ayer.trim() || completedList.join('; ') || 'Avance general',
      hoy: hoyText.trim() || pendingList.slice(0, 4).join('; ') || 'Sin pendientes',
      bloqueante: bloqueante.trim() || 'Ninguno',
      autonomoPercent: stats.autoPct,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      dailyLogs: [log, ...prev.dailyLogs].slice(0, 30),
    }));
    onToast('Daily guardado en el historial');
  };

  const isManualHeavy = stats.total >= 3 && stats.autoPct < 45;

  return (
    <div className="space-y-6">
      {/* Top Hero Strip: Monthly Goal Summary + Autonomy Balance */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Monthly Goal Card */}
        <div className="lg:col-span-7 rounded-2xl bg-slate-900 dark:bg-slate-800/90 text-white p-5 shadow-sm border border-slate-800/80 relative overflow-hidden">
          <div className="absolute -right-8 -top-8 w-36 h-36 rounded-full bg-emerald-500/15 blur-2xl pointer-events-none" />
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300 uppercase tracking-wider">
                <Target className="w-3.5 h-3.5" />
                Meta Objetivo · {formatMonthLabel(state.monthlyGoal.monthKey)}
              </div>
              <h2 className="text-lg sm:text-xl font-bold leading-snug">
                {state.monthlyGoal.title}
              </h2>
            </div>
            <button
              onClick={() => onNavigate('metas')}
              className="shrink-0 inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 transition text-slate-100 cursor-pointer"
            >
              Editar
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs text-slate-300">{state.monthlyGoal.metricLabel}</div>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-2xl font-bold tabular-nums">
                  {state.monthlyGoal.currentValue}
                  <span className="text-sm font-normal text-slate-400">
                    {' '}/ {state.monthlyGoal.targetValue}
                  </span>
                </span>
                <div className="flex items-center gap-1 ml-1">
                  <button
                    onClick={() => bumpMonthlyMetric(-1)}
                    className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-sm font-bold flex items-center justify-center transition cursor-pointer"
                    aria-label="Restar 1"
                  >
                    −
                  </button>
                  <button
                    onClick={() => bumpMonthlyMetric(1)}
                    className="w-7 h-7 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-bold flex items-center justify-center transition cursor-pointer"
                    aria-label="Sumar 1"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-300">Avance global mes</div>
              <div className="text-2xl font-bold text-emerald-400 tabular-nums">{monthlyPct}%</div>
            </div>
          </div>

          <div className="mt-3 h-2 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-300 transition-all duration-500"
              style={{ width: `${Math.min(100, monthlyPct)}%` }}
            />
          </div>
        </div>

        {/* Autonomy Balance & Progress Card */}
        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 p-5 shadow-sm border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                Balance de Autonomía
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                Sistemas autónomos vs. operación manual
              </p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 tabular-nums">
              {stats.done}/{stats.total} checks
            </span>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs font-medium mb-1.5">
              <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <Zap className="w-3.5 h-3.5" /> Autónomo {stats.autoPct}% ({stats.autoCount})
              </span>
              <span className="text-amber-600 dark:text-amber-400 flex items-center gap-1">
                <Wrench className="w-3.5 h-3.5" /> Manual {100 - stats.autoPct}% ({stats.manualCount})
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-amber-500/25 overflow-hidden flex">
              <div
                className="h-full bg-emerald-500 transition-all duration-500"
                style={{ width: `${stats.autoPct}%` }}
              />
            </div>
          </div>

          {isManualHeavy ? (
            <div className="flex items-start gap-2 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 p-2.5 text-xs text-amber-800 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Alerta de saturación: hoy predominan tareas manuales. Convierte una repetición en video o checklist.
              </span>
            </div>
          ) : (
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Buen ritmo: prioriza tareas que escalen el autoservicio, tutoriales y red de implementadores.
            </div>
          )}
        </div>
      </div>

      {/* Main Grid: Tasks List + Daily Helper */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Tasks Column */}
        <div className="lg:col-span-8 space-y-4">
          {/* Quick Add Task Form */}
          <form
            onSubmit={handleAddTask}
            className="rounded-2xl bg-white dark:bg-slate-900 p-4 shadow-sm border border-slate-200/80 dark:border-slate-800 space-y-3"
          >
            <div className="flex gap-2">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Nueva tarea o acción de hoy... (ej: Subir video de despachos)"
                className="flex-1 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-emerald-500 hover:bg-slate-800 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-semibold text-sm px-4 py-2.5 transition cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                Agregar
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={pillar}
                onChange={(e) => setPillar(e.target.value as Pillar)}
                className="rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-slate-700 dark:text-slate-200 font-medium focus:outline-none"
              >
                {PILLAR_LIST.map((p) => (
                  <option key={p} value={p}>
                    Pilar: {PILLAR_META[p].label}
                  </option>
                ))}
              </select>

              <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
                <button
                  type="button"
                  onClick={() => setWorkMode('autonomo')}
                  className={`px-2.5 py-1 rounded-md font-medium transition cursor-pointer ${
                    workMode === 'autonomo'
                      ? 'bg-emerald-500 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  ⚡ Autónomo
                </button>
                <button
                  type="button"
                  onClick={() => setWorkMode('manual')}
                  className={`px-2.5 py-1 rounded-md font-medium transition cursor-pointer ${
                    workMode === 'manual'
                      ? 'bg-amber-500 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  🔧 Manual
                </button>
              </div>

              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
                className="rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-slate-700 dark:text-slate-200 font-medium focus:outline-none"
              >
                <option value="alta">Prioridad Alta</option>
                <option value="media">Prioridad Media</option>
                <option value="baja">Prioridad Baja</option>
              </select>
            </div>
          </form>

          {/* Filter Pills */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => setFilterPillar('todas')}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                  filterPillar === 'todas'
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
                }`}
              >
                Todas ({state.tasks.length})
              </button>
              {PILLAR_LIST.map((p) => {
                const count = state.tasks.filter((t) => t.pillar === p).length;
                return (
                  <button
                    key={p}
                    onClick={() => setFilterPillar(p)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium transition cursor-pointer flex items-center gap-1.5 ${
                      filterPillar === p
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${PILLAR_META[p].dot}`} />
                    {PILLAR_META[p].short} {count > 0 && <span className="opacity-70">({count})</span>}
                  </button>
                );
              })}
            </div>

            <button
              onClick={() => setShowCompleted((v) => !v)}
              className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              {showCompleted ? 'Ocultar hechas' : 'Mostrar hechas'}
            </button>
          </div>

          {/* Tasks Checklist */}
          <div className="space-y-2">
            {visibleTasks.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                <CheckCircle2 className="w-8 h-8 mx-auto mb-2 text-emerald-500/70" />
                No hay tareas en esta vista. Agrega una arriba para empezar.
              </div>
            ) : (
              visibleTasks.map((task) => {
                const pm = PILLAR_META[task.pillar];
                return (
                  <div
                    key={task.id}
                    className={`group rounded-2xl bg-white dark:bg-slate-900 border px-4 py-3.5 flex items-start gap-3 transition ${
                      task.done
                        ? 'border-slate-200/60 dark:border-slate-800/60 opacity-65'
                        : 'border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 shadow-2xs'
                    }`}
                  >
                    <button
                      onClick={() => toggleTask(task.id)}
                      className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition cursor-pointer ${
                        task.done
                          ? 'bg-emerald-500 border-emerald-500 text-white'
                          : 'border-slate-300 dark:border-slate-600 hover:border-emerald-500'
                      }`}
                      aria-label={task.done ? 'Marcar pendiente' : 'Marcar completada'}
                    >
                      {task.done && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </button>

                    <div className="flex-1 min-w-0">
                      <div
                        className={`text-sm font-medium leading-snug ${
                          task.done
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {task.title}
                      </div>
                      {task.note && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                          {task.note}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-1.5 mt-2">
                        <span className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${pm.badge}`}>
                          {pm.short}
                        </span>
                        <button
                          onClick={() => toggleWorkMode(task.id)}
                          title="Cambiar entre Autónomo y Manual"
                          className={`text-[11px] font-medium px-2 py-0.5 rounded-md cursor-pointer transition ${
                            task.workMode === 'autonomo'
                              ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                              : 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {task.workMode === 'autonomo' ? '⚡ Autónomo' : '🔧 Manual'}
                        </button>
                        {task.priority === 'alta' && !task.done && (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-400">
                            Alta
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      onClick={() => deleteTask(task.id)}
                      className="opacity-0 group-hover:opacity-100 focus:opacity-100 text-slate-400 hover:text-rose-500 p-1 rounded-lg transition cursor-pointer"
                      aria-label="Eliminar tarea"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Daily Standup Composer & History */}
        <div className="lg:col-span-4 rounded-2xl bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-sm border border-slate-200/80 dark:border-slate-800 space-y-3.5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Daily rápido
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Ayer / Hoy / Bloqueante listo para copiar
              </p>
            </div>
            <button
              onClick={() => setShowHistory((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              <History className="w-3.5 h-3.5" />
              ({state.dailyLogs.length})
            </button>
          </div>

          <div className="space-y-2.5">
            <div>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                Ayer (si lo dejas vacío usa tus checks hechos)
              </label>
              <textarea
                rows={2}
                value={ayer}
                onChange={(e) => setAyer(e.target.value)}
                placeholder="Ej: Grabación de tutoriales y cierre seguimiento Kai Kai..."
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                Hoy (si lo dejas vacío usa tus pendientes)
              </label>
              <textarea
                rows={2}
                value={hoyText}
                onChange={(e) => setHoyText(e.target.value)}
                placeholder="Ej: Publicar tutoriales en Vendix y validar Anexo 2..."
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                Bloqueante
              </label>
              <input
                type="text"
                value={bloqueante}
                onChange={(e) => setBloqueante(e.target.value)}
                placeholder="Ej: Confirmación prórroga Anexo 2 / firma Anexo 3"
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>
          </div>

          <div className="flex gap-2 pt-1">
            <button
              onClick={copyDaily}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs py-2.5 px-3 transition cursor-pointer"
            >
              <ClipboardCopy className="w-3.5 h-3.5" />
              Copiar Daily
            </button>
            <button
              onClick={saveDailyLog}
              className="rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs py-2.5 px-3 transition cursor-pointer"
            >
              Guardar
            </button>
          </div>

          {showHistory && (
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2 max-h-64 overflow-y-auto">
              {state.dailyLogs.length === 0 ? (
                <p className="text-xs text-slate-400">Aún no hay dailys guardados.</p>
              ) : (
                state.dailyLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2.5 text-xs space-y-1 border border-slate-200/70 dark:border-slate-700/60"
                  >
                    <div className="flex items-center justify-between font-semibold text-slate-700 dark:text-slate-200">
                      <span>{formatShortDate(log.date)}</span>
                      <span className="text-emerald-600 dark:text-emerald-400">
                        ⚡ {log.autonomoPercent}%
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 line-clamp-2">
                      <strong>Hoy:</strong> {log.hoy}
                    </p>
                    <p className="text-slate-500 dark:text-slate-400 line-clamp-1">
                      <strong>Bloq:</strong> {log.bloqueante}
                    </p>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
