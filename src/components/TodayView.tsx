import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Edit3,
  Pin,
  Plus,
  StickyNote,
  Target,
  Trash2,
  Trophy,
  Wallet,
} from 'lucide-react';
import { AppState, SimpleTab, SimpleTask, TaskCategory } from '../types';
import { formatCOP, formatMonthLabel, todayISO, uid } from '../utils/format';
import { VoiceDayChat } from './VoiceDayChat';

interface TodayViewProps {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  onGoPayments: (prefillConcept?: string) => void;
  onNavigate: (tab: SimpleTab) => void;
  onToast: (msg: string) => void;
}

const CAT_META: Record<TaskCategory, { label: string; cls: string }> = {
  tarea: { label: 'Tarea', cls: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
  meta: { label: 'Meta', cls: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300' },
  autonomo: { label: '⚡ Autónomo', cls: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300' },
  manual: { label: '🔧 Manual', cls: 'bg-amber-500/12 text-amber-700 dark:text-amber-300' },
};

export function TodayView({ state, setState, onGoPayments, onToast }: TodayViewProps) {
  const [taskText, setTaskText] = useState('');
  const [category, setCategory] = useState<TaskCategory>('tarea');
  const [hideDone, setHideDone] = useState(false);
  const [editingTarget, setEditingTarget] = useState(false);
  const [noteText, setNoteText] = useState('');

  const t = state.target;
  const monthlyCap = Math.round((state.contract.smmlv * state.contract.capPercent) / 100);

  const monthEarnings = useMemo(() => {
    const earned = state.payments.reduce((acc, p) => acc + p.commission, 0);
    const pct = monthlyCap > 0 ? Math.min(100, Math.round((earned / monthlyCap) * 100)) : 0;
    return { earned, pct, over: earned > monthlyCap };
  }, [state.payments, monthlyCap]);

  const targetPct = t.completed
    ? 100
    : t.targetValue > 0
      ? Math.min(100, Math.round((t.currentValue / t.targetValue) * 100))
      : 0;

  const visibleTasks = useMemo(() => {
    return state.tasks
      .filter((item) => (hideDone ? !item.done : true))
      .sort((a, b) => Number(a.done) - Number(b.done));
  }, [state.tasks, hideDone]);

  const sortedNotes = useMemo(() => {
    return [...state.notes].sort((a, b) => Number(b.pinned) - Number(a.pinned));
  }, [state.notes]);

  const updateTarget = (patch: Partial<typeof t>) => {
    setState((prev) => ({ ...prev, target: { ...prev.target, ...patch } }));
  };

  const bumpTarget = (delta: number) => {
    const next = Math.max(0, t.currentValue + delta);
    const reached = next >= t.targetValue && t.targetValue > 0;
    updateTarget({
      currentValue: next,
      completed: reached ? true : t.completed && next >= t.targetValue,
      completedAt: reached ? todayISO() : t.completedAt,
    });
    if (reached && !t.completed) {
      onToast('¡Target del mes cumplido!');
    }
  };

  const toggleTargetCompleted = () => {
    const next = !t.completed;
    updateTarget({
      completed: next,
      currentValue: next ? Math.max(t.currentValue, t.targetValue) : t.currentValue,
      completedAt: next ? todayISO() : undefined,
    });
    onToast(next ? '¡Target marcado como cumplido!' : 'Target reabierto');
  };

  const addTask = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = taskText.trim();
    if (!clean) return;
    const item: SimpleTask = {
      id: uid('t'),
      text: clean,
      done: false,
      category,
      createdAt: todayISO(),
    };
    setState((prev) => ({ ...prev, tasks: [item, ...prev.tasks] }));
    setTaskText('');
  };

  const toggleTask = (id: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((item) => (item.id === id ? { ...item, done: !item.done } : item)),
    }));
  };

  const deleteTask = (id: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((item) => item.id !== id),
    }));
  };

  const clearDoneTasks = () => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((item) => !item.done),
    }));
    onToast('Tareas tachadas limpiadas');
  };

  const addNote = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = noteText.trim();
    if (!clean) return;
    setState((prev) => ({
      ...prev,
      notes: [{ id: uid('n'), text: clean, pinned: false, updatedAt: todayISO() }, ...prev.notes],
    }));
    setNoteText('');
  };

  const togglePinNote = (id: string) => {
    setState((prev) => ({
      ...prev,
      notes: prev.notes.map((n) => (n.id === id ? { ...n, pinned: !n.pinned } : n)),
    }));
  };

  const deleteNote = (id: string) => {
    setState((prev) => ({
      ...prev,
      notes: prev.notes.filter((n) => n.id !== id),
    }));
  };

  const doneCount = state.tasks.filter((x) => x.done).length;

  return (
    <div className="space-y-5">
      {/* First Thing of the Day: Voice Chat to capture & enlist everything */}
      <VoiceDayChat state={state} setState={setState} onToast={onToast} />

      {/* Top Row: Target del Mes + Tu Ganancia del Mes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Monthly Target Card */}
        <div
          className={`lg:col-span-7 rounded-2xl p-5 border transition shadow-xs ${
            t.completed
              ? 'bg-emerald-950 text-white border-emerald-700'
              : 'bg-slate-900 dark:bg-slate-800/90 text-white border-slate-800'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1 flex-1 min-w-0">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-300">
                {t.completed ? <Trophy className="w-4 h-4" /> : <Target className="w-4 h-4" />}
                Target · {formatMonthLabel(t.monthKey)}
              </div>

              {editingTarget ? (
                <div className="space-y-2 pt-1">
                  <input
                    type="text"
                    value={t.title}
                    onChange={(e) => updateTarget({ title: e.target.value })}
                    className="w-full rounded-lg bg-white/10 border border-white/20 px-3 py-1.5 text-sm font-bold text-white focus:outline-none"
                  />
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={t.metricLabel}
                      onChange={(e) => updateTarget({ metricLabel: e.target.value })}
                      placeholder="Nombre métrica..."
                      className="flex-1 min-w-[140px] rounded-lg bg-white/10 border border-white/20 px-2.5 py-1 text-xs text-white focus:outline-none"
                    />
                    <input
                      type="number"
                      min={1}
                      value={t.targetValue}
                      onChange={(e) => updateTarget({ targetValue: Math.max(1, Number(e.target.value)) })}
                      className="w-20 rounded-lg bg-white/10 border border-white/20 px-2.5 py-1 text-xs text-white focus:outline-none"
                      title="Meta objetivo"
                    />
                  </div>
                </div>
              ) : (
                <h2
                  className={`text-lg sm:text-xl font-bold leading-snug ${
                    t.completed ? 'line-through decoration-emerald-400/70 text-emerald-100' : ''
                  }`}
                >
                  {t.title}
                </h2>
              )}
            </div>

            <button
              onClick={() => setEditingTarget((v) => !v)}
              className="shrink-0 inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              {editingTarget ? 'Listo' : 'Editar'}
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div>
                <div className="text-[11px] text-slate-300">{t.metricLabel}</div>
                <div className="text-2xl font-bold tabular-nums leading-tight">
                  {t.currentValue}
                  <span className="text-sm font-normal text-slate-400"> / {t.targetValue}</span>
                </div>
              </div>
              <div className="flex items-center gap-1 ml-1">
                <button
                  onClick={() => bumpTarget(-1)}
                  className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 font-bold cursor-pointer"
                  aria-label="Restar 1"
                >
                  −
                </button>
                <button
                  onClick={() => bumpTarget(1)}
                  className="w-8 h-8 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold cursor-pointer"
                  aria-label="Sumar 1"
                >
                  +
                </button>
              </div>
            </div>

            <button
              onClick={toggleTargetCompleted}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                t.completed
                  ? 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
                  : 'bg-white/12 hover:bg-emerald-500 hover:text-slate-950 text-white border border-white/15'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              {t.completed ? 'Target cumplido ✓' : 'Marcar cumplido'}
            </button>
          </div>

          <div className="mt-3.5 h-2 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-400 transition-all duration-500"
              style={{ width: `${targetPct}%` }}
            />
          </div>
        </div>

        {/* Instant Commission Snapshot Card */}
        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 flex flex-col justify-between gap-3 shadow-2xs">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Wallet className="w-4 h-4 text-emerald-500" />
                Tus comisiones del mes
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">
                {formatCOP(monthEarnings.earned)}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Tope QUICKSS (90% SMMLV): {formatCOP(monthlyCap)}
              </div>
            </div>
            <span
              className={`text-xs font-bold px-2.5 py-1 rounded-full tabular-nums ${
                monthEarnings.over
                  ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                  : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
              }`}
            >
              {monthEarnings.pct}%
            </span>
          </div>

          <div className="space-y-2.5">
            <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-500 ${
                  monthEarnings.over ? 'bg-rose-500' : 'bg-emerald-500'
                }`}
                style={{ width: `${monthEarnings.pct}%` }}
              />
            </div>

            <button
              onClick={() => onGoPayments()}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs py-2.5 px-3 transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Alguien pagó algo → Calcular mi %
            </button>
          </div>
        </div>
      </div>

      {/* Main Content: Simple Checklist + Quick Notes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Simple Checklist (Tachar) */}
        <div className="lg:col-span-7 space-y-3">
          <form
            onSubmit={addTask}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-2.5 shadow-2xs"
          >
            <div className="flex gap-2">
              <input
                type="text"
                value={taskText}
                onChange={(e) => setTaskText(e.target.value)}
                placeholder="Anotar tarea o meta para tachar..."
                className="flex-1 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
              <button
                type="submit"
                className="rounded-xl bg-slate-900 dark:bg-emerald-500 hover:bg-slate-800 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-semibold text-sm px-4 transition cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1">
                {(['tarea', 'meta', 'autonomo', 'manual'] as TaskCategory[]).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                      category === cat
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {CAT_META[cat].label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                <span className="tabular-nums font-medium">
                  {doneCount}/{state.tasks.length} tachadas
                </span>
                <button
                  type="button"
                  onClick={() => setHideDone((v) => !v)}
                  className="hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  {hideDone ? 'Ver todas' : 'Ocultar tachadas'}
                </button>
                {doneCount > 0 && (
                  <button
                    type="button"
                    onClick={clearDoneTasks}
                    className="text-rose-500 hover:text-rose-600 cursor-pointer"
                  >
                    Limpiar
                  </button>
                )}
              </div>
            </div>
          </form>

          {/* Checklist Items */}
          <div className="space-y-1.5">
            {visibleTasks.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-400">
                Todo limpio por aquí. Escribe arriba para anotar algo.
              </div>
            ) : (
              visibleTasks.map((item) => {
                const cm = CAT_META[item.category];
                return (
                  <div
                    key={item.id}
                    className={`group rounded-2xl bg-white dark:bg-slate-900 border px-4 py-3 flex items-center gap-3 transition ${
                      item.done
                        ? 'border-slate-200/50 dark:border-slate-800/50 opacity-60'
                        : 'border-slate-200/90 dark:border-slate-800 hover:border-emerald-400/60 shadow-2xs'
                    }`}
                  >
                    <button
                      onClick={() => toggleTask(item.id)}
                      className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition cursor-pointer ${
                        item.done
                          ? 'bg-emerald-500 border-emerald-500 text-white'
                          : 'border-slate-300 dark:border-slate-600 hover:border-emerald-500'
                      }`}
                      aria-label={item.done ? 'Desmarcar' : 'Tachar'}
                    >
                      {item.done && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </button>

                    <button
                      onClick={() => toggleTask(item.id)}
                      className="flex-1 text-left min-w-0 cursor-pointer"
                    >
                      <span
                        className={`text-sm font-medium leading-snug block ${
                          item.done
                            ? 'line-through decoration-2 decoration-emerald-500/70 text-slate-400 dark:text-slate-500'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {item.text}
                      </span>
                    </button>

                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md shrink-0 ${cm.cls}`}>
                      {cm.label}
                    </span>

                    <button
                      onClick={() => deleteTask(item.id)}
                      className="opacity-0 group-hover:opacity-100 focus:opacity-100 text-slate-400 hover:text-rose-500 p-1 cursor-pointer transition"
                      aria-label="Eliminar"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Quick Notes Column */}
        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 space-y-3 shadow-2xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <StickyNote className="w-4 h-4 text-emerald-500" />
              Notas rápidas
            </h3>
            <span className="text-[11px] text-slate-400">{state.notes.length}</span>
          </div>

          <form onSubmit={addNote} className="space-y-2">
            <textarea
              rows={2}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Anota cualquier cosa rápida (acuerdo, idea, recordatorio)..."
              className="w-full rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-xs py-2 transition cursor-pointer"
            >
              + Guardar nota
            </button>
          </form>

          <div className="space-y-2 max-h-[360px] overflow-y-auto">
            {sortedNotes.map((n) => (
              <div
                key={n.id}
                className={`group rounded-xl p-3 text-xs leading-relaxed border flex items-start gap-2 ${
                  n.pinned
                    ? 'bg-emerald-50/60 dark:bg-emerald-500/8 border-emerald-200/80 dark:border-emerald-500/25'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200/70 dark:border-slate-700/60'
                }`}
              >
                <p className="flex-1 text-slate-700 dark:text-slate-200 whitespace-pre-line">
                  {n.text}
                </p>
                <div className="flex flex-col gap-1 shrink-0">
                  <button
                    onClick={() => togglePinNote(n.id)}
                    className={`p-1 rounded cursor-pointer ${
                      n.pinned ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400 hover:text-slate-600'
                    }`}
                    title="Fijar"
                  >
                    <Pin className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => deleteNote(n.id)}
                    className="p-1 rounded text-slate-400 hover:text-rose-500 cursor-pointer"
                    title="Eliminar"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
