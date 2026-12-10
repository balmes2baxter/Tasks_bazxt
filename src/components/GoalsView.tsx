import React, { useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  ExternalLink,
  Flag,
  Plus,
  Target,
  Trash2,
  Video,
} from 'lucide-react';
import { AppState, Goal, Pillar, TutorialStatus } from '../types';
import {
  formatMonthLabel,
  PILLAR_META,
  TUTORIAL_STEP_LABELS,
  uid,
} from '../utils/format';

interface GoalsViewProps {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  onToast: (msg: string) => void;
}

const STATUS_CYCLE: TutorialStatus[] = ['pendiente', 'grabado', 'editado', 'publicado'];
const STATUS_STYLE: Record<TutorialStatus, { label: string; cls: string }> = {
  pendiente: { label: 'Pendiente', cls: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
  grabado: { label: 'Grabado', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300' },
  editado: { label: 'Editado', cls: 'bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300' },
  publicado: { label: 'Publicado', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300' },
};

export function GoalsView({ state, setState, onToast }: GoalsViewProps) {
  const [editingMonthly, setEditingMonthly] = useState(false);
  const [newMilestone, setNewMilestone] = useState('');

  // New goal form
  const [showNewGoal, setShowNewGoal] = useState(false);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalDesc, setGoalDesc] = useState('');
  const [goalPillar, setGoalPillar] = useState<Pillar>('autoservicio');
  const [goalHorizon, setGoalHorizon] = useState<Goal['horizon']>('mensual');

  // Quick check input per goal
  const [checkDrafts, setCheckDrafts] = useState<Record<string, string>>({});

  // Tutorial URL editing
  const [editingTutId, setEditingTutId] = useState<string | null>(null);

  const mg = state.monthlyGoal;
  const msDone = mg.milestones.filter((m) => m.done).length;
  const metricPct = mg.targetValue > 0 ? Math.min(100, Math.round((mg.currentValue / mg.targetValue) * 100)) : 0;

  const updateMonthly = (patch: Partial<typeof mg>) => {
    setState((prev) => ({
      ...prev,
      monthlyGoal: { ...prev.monthlyGoal, ...patch },
    }));
  };

  const addMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    const text = newMilestone.trim();
    if (!text) return;
    updateMonthly({
      milestones: [...mg.milestones, { id: uid('ms'), text, done: false }],
    });
    setNewMilestone('');
  };

  const toggleMilestone = (id: string) => {
    updateMonthly({
      milestones: mg.milestones.map((m) => (m.id === id ? { ...m, done: !m.done } : m)),
    });
  };

  const removeMilestone = (id: string) => {
    updateMonthly({
      milestones: mg.milestones.filter((m) => m.id !== id),
    });
  };

  const createGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalTitle.trim()) return;
    const g: Goal = {
      id: uid('goal'),
      title: goalTitle.trim(),
      description: goalDesc.trim(),
      pillar: goalPillar,
      horizon: goalHorizon,
      checks: [],
    };
    setState((prev) => ({ ...prev, goals: [g, ...prev.goals] }));
    setGoalTitle('');
    setGoalDesc('');
    setShowNewGoal(false);
    onToast('Objetivo creado');
  };

  const addCheckToGoal = (goalId: string) => {
    const text = (checkDrafts[goalId] || '').trim();
    if (!text) return;
    setState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === goalId
          ? { ...g, checks: [...g.checks, { id: uid('chk'), text, done: false }] }
          : g
      ),
    }));
    setCheckDrafts((d) => ({ ...d, [goalId]: '' }));
  };

  const toggleGoalCheck = (goalId: string, checkId: string) => {
    setState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === goalId
          ? {
              ...g,
              checks: g.checks.map((c) => (c.id === checkId ? { ...c, done: !c.done } : c)),
            }
          : g
      ),
    }));
  };

  const deleteGoalCheck = (goalId: string, checkId: string) => {
    setState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === goalId ? { ...g, checks: g.checks.filter((c) => c.id !== checkId) } : g
      ),
    }));
  };

  const deleteGoal = (goalId: string) => {
    setState((prev) => ({ ...prev, goals: prev.goals.filter((g) => g.id !== goalId) }));
    onToast('Objetivo eliminado');
  };

  const cycleTutorialStatus = (id: string) => {
    setState((prev) => ({
      ...prev,
      tutorials: prev.tutorials.map((t) => {
        if (t.id !== id) return t;
        const idx = STATUS_CYCLE.indexOf(t.status);
        return { ...t, status: STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length] };
      }),
    }));
  };

  const updateTutorialUrl = (id: string, field: 'youtubeUrl' | 'vendixUrl', value: string) => {
    setState((prev) => ({
      ...prev,
      tutorials: prev.tutorials.map((t) => (t.id === id ? { ...t, [field]: value } : t)),
    }));
  };

  const copyLink = async (url: string) => {
    if (!url) {
      onToast('Agrega primero el enlace del video');
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      onToast('Enlace copiado');
    } catch {
      onToast('No se pudo copiar');
    }
  };

  return (
    <div className="space-y-6">
      {/* Meta Objetivo Mensual Hero */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="bg-slate-900 dark:bg-slate-800/90 text-white p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-300">
                <Target className="w-4 h-4" />
                Meta Objetivo Mensual · {formatMonthLabel(mg.monthKey)}
              </div>
              {editingMonthly ? (
                <input
                  type="text"
                  value={mg.title}
                  onChange={(e) => updateMonthly({ title: e.target.value })}
                  className="w-full sm:w-[460px] mt-1 rounded-lg bg-white/10 border border-white/20 px-3 py-1.5 text-base font-bold text-white focus:outline-none"
                />
              ) : (
                <h2 className="text-xl sm:text-2xl font-bold">{mg.title}</h2>
              )}
              {editingMonthly ? (
                <textarea
                  rows={2}
                  value={mg.description}
                  onChange={(e) => updateMonthly({ description: e.target.value })}
                  className="w-full sm:w-[460px] mt-2 rounded-lg bg-white/10 border border-white/20 px-3 py-1.5 text-xs text-slate-200 focus:outline-none"
                />
              ) : (
                <p className="text-sm text-slate-300 max-w-2xl">{mg.description}</p>
              )}
            </div>

            <button
              onClick={() => setEditingMonthly((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              {editingMonthly ? 'Listo' : 'Editar meta'}
            </button>
          </div>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-white/8 border border-white/10 p-3.5">
              <div className="text-xs text-slate-300">
                {editingMonthly ? (
                  <input
                    type="text"
                    value={mg.metricLabel}
                    onChange={(e) => updateMonthly({ metricLabel: e.target.value })}
                    className="w-full bg-white/10 rounded px-2 py-0.5 text-xs text-white"
                  />
                ) : (
                  mg.metricLabel
                )}
              </div>
              <div className="mt-2 flex items-center justify-between">
                <div className="text-2xl font-bold tabular-nums">
                  {mg.currentValue}
                  <span className="text-sm font-normal text-slate-400">
                    {' '}/{' '}
                    {editingMonthly ? (
                      <input
                        type="number"
                        min={1}
                        value={mg.targetValue}
                        onChange={(e) => updateMonthly({ targetValue: Math.max(1, Number(e.target.value)) })}
                        className="w-16 bg-white/10 rounded px-1.5 py-0.5 text-sm text-white"
                      />
                    ) : (
                      mg.targetValue
                    )}
                  </span>
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() => updateMonthly({ currentValue: Math.max(0, mg.currentValue - 1) })}
                    className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 font-bold cursor-pointer"
                  >
                    −
                  </button>
                  <button
                    onClick={() => updateMonthly({ currentValue: mg.currentValue + 1 })}
                    className="w-7 h-7 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-white/8 border border-white/10 p-3.5">
              <div className="text-xs text-slate-300">Progreso métrica</div>
              <div className="mt-2 text-2xl font-bold text-emerald-400 tabular-nums">{metricPct}%</div>
              <div className="mt-2 h-1.5 rounded-full bg-white/15 overflow-hidden">
                <div className="h-full bg-emerald-400 transition-all" style={{ width: `${metricPct}%` }} />
              </div>
            </div>

            <div className="rounded-xl bg-white/8 border border-white/10 p-3.5">
              <div className="text-xs text-slate-300">Hitos del mes</div>
              <div className="mt-2 text-2xl font-bold text-teal-300 tabular-nums">
                {msDone}/{mg.milestones.length}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                {editingMonthly ? (
                  <input
                    type="month"
                    value={mg.monthKey}
                    onChange={(e) => updateMonthly({ monthKey: e.target.value })}
                    className="bg-white/10 rounded px-1.5 py-0.5 text-xs text-white"
                  />
                ) : (
                  'Checks clave de cierre mensual'
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Monthly Milestones Checklist */}
        <div className="p-5 space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Hitos clave de la meta mensual
          </div>
          <div className="space-y-2">
            {mg.milestones.map((m) => (
              <div
                key={m.id}
                className="group flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition"
              >
                <button
                  onClick={() => toggleMilestone(m.id)}
                  className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition cursor-pointer ${
                    m.done
                      ? 'bg-emerald-500 border-emerald-500 text-white'
                      : 'border-slate-300 dark:border-slate-600 hover:border-emerald-500'
                  }`}
                >
                  {m.done && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </button>
                <span
                  className={`flex-1 text-sm ${
                    m.done ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-100'
                  }`}
                >
                  {m.text}
                </span>
                <button
                  onClick={() => removeMilestone(m.id)}
                  className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-rose-500 p-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={addMilestone} className="flex gap-2 pt-1">
            <input
              type="text"
              value={newMilestone}
              onChange={(e) => setNewMilestone(e.target.value)}
              placeholder="Agregar nuevo hito mensual con check..."
              className="flex-1 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
            <button
              type="submit"
              className="rounded-xl bg-slate-900 dark:bg-emerald-500 text-white dark:text-slate-950 font-semibold text-xs px-3.5 py-2 cursor-pointer"
            >
              + Hito
            </button>
          </form>
        </div>
      </section>

      {/* Goals & Objectives with Checks */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Flag className="w-4 h-4 text-emerald-500" />
              Objetivos y Frentes Activos
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Divide cada meta en checks pequeños y mide avance real
            </p>
          </div>
          <button
            onClick={() => setShowNewGoal((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-emerald-500 text-white dark:text-slate-950 font-semibold text-xs px-3.5 py-2 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Nuevo objetivo
          </button>
        </div>

        {showNewGoal && (
          <form
            onSubmit={createGoal}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                placeholder="Título del objetivo..."
                className="rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none"
                required
              />
              <div className="flex gap-2">
                <select
                  value={goalPillar}
                  onChange={(e) => setGoalPillar(e.target.value as Pillar)}
                  className="flex-1 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-700 dark:text-slate-200"
                >
                  {Object.entries(PILLAR_META).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </select>
                <select
                  value={goalHorizon}
                  onChange={(e) => setGoalHorizon(e.target.value as Goal['horizon'])}
                  className="rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-700 dark:text-slate-200"
                >
                  <option value="semanal">Semanal</option>
                  <option value="mensual">Mensual</option>
                  <option value="estrategico">Estratégico</option>
                </select>
              </div>
            </div>
            <input
              type="text"
              value={goalDesc}
              onChange={(e) => setGoalDesc(e.target.value)}
              placeholder="Descripción breve (opcional)..."
              className="w-full rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewGoal(false)}
                className="text-xs px-3 py-1.5 rounded-lg text-slate-500 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="text-xs font-semibold px-4 py-1.5 rounded-lg bg-emerald-600 text-white cursor-pointer"
              >
                Guardar objetivo
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {state.goals.map((goal) => {
            const done = goal.checks.filter((c) => c.done).length;
            const pct = goal.checks.length > 0 ? Math.round((done / goal.checks.length) * 100) : 0;
            const pm = PILLAR_META[goal.pillar];
            return (
              <div
                key={goal.id}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 flex flex-col justify-between gap-4 shadow-2xs"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${pm.badge}`}>
                        {pm.short}
                      </span>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 capitalize">
                        {goal.horizon}
                      </span>
                    </div>
                    <button
                      onClick={() => deleteGoal(goal.id)}
                      className="text-slate-400 hover:text-rose-500 p-1 cursor-pointer"
                      aria-label="Eliminar objetivo"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <h4 className="font-bold text-slate-900 dark:text-white mt-2">{goal.title}</h4>
                  {goal.description && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {goal.description}
                    </p>
                  )}

                  <div className="mt-3 flex items-center gap-2">
                    <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                      {done}/{goal.checks.length} ({pct}%)
                    </span>
                  </div>

                  <div className="mt-3 space-y-1.5">
                    {goal.checks.map((c) => (
                      <div key={c.id} className="group flex items-start gap-2.5 py-1">
                        <button
                          onClick={() => toggleGoalCheck(goal.id, c.id)}
                          className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 cursor-pointer transition ${
                            c.done
                              ? 'bg-emerald-500 border-emerald-500 text-white'
                              : 'border-slate-300 dark:border-slate-600'
                          }`}
                        >
                          {c.done && <Check className="w-3 h-3 stroke-[3]" />}
                        </button>
                        <span
                          className={`flex-1 text-xs leading-relaxed ${
                            c.done
                              ? 'line-through text-slate-400'
                              : 'text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {c.text}
                        </span>
                        <button
                          onClick={() => deleteGoalCheck(goal.id, c.id)}
                          className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <input
                    type="text"
                    value={checkDrafts[goal.id] || ''}
                    onChange={(e) => setCheckDrafts((d) => ({ ...d, [goal.id]: e.target.value }))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addCheckToGoal(goal.id);
                      }
                    }}
                    placeholder="Agregar check a este objetivo..."
                    className="flex-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-100 focus:outline-none"
                  />
                  <button
                    onClick={() => addCheckToGoal(goal.id)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Self-service Tutorials Pipeline */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Video className="w-4 h-4 text-emerald-500" />
              Fábrica de Tutoriales (YouTube + Vendix)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pulsa el estado para avanzar: Pendiente → Grabado → Editado → Publicado
            </p>
          </div>
          <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            {state.tutorials.filter((t) => t.status === 'publicado').length}/{state.tutorials.length} publicados
          </span>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {state.tutorials.map((tut) => {
            const st = STATUS_STYLE[tut.status];
            const isEditing = editingTutId === tut.id;
            return (
              <div key={tut.id} className="py-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {tut.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Paso: {TUTORIAL_STEP_LABELS[tut.step]}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => cycleTutorialStatus(tut.id)}
                      className={`text-xs font-semibold px-2.5 py-1 rounded-full cursor-pointer transition ${st.cls}`}
                    >
                      {st.label}
                    </button>
                    <button
                      onClick={() => setEditingTutId(isEditing ? null : tut.id)}
                      className="text-xs px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                    >
                      {isEditing ? 'Cerrar' : 'Links'}
                    </button>
                    {tut.youtubeUrl && (
                      <button
                        onClick={() => copyLink(tut.youtubeUrl)}
                        className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 cursor-pointer"
                        title="Copiar enlace de YouTube"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {tut.youtubeUrl && (
                      <a
                        href={tut.youtubeUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                        title="Abrir video"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>

                {isEditing && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <input
                      type="url"
                      value={tut.youtubeUrl}
                      onChange={(e) => updateTutorialUrl(tut.id, 'youtubeUrl', e.target.value)}
                      placeholder="URL video en YouTube..."
                      className="rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-800 dark:text-slate-100"
                    />
                    <input
                      type="url"
                      value={tut.vendixUrl}
                      onChange={(e) => updateTutorialUrl(tut.id, 'vendixUrl', e.target.value)}
                      placeholder="URL centro de ayuda Vendix..."
                      className="rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-800 dark:text-slate-100"
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
