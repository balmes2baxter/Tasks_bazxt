import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  FileCheck2,
  MessageSquareShare,
  Plus,
  Search,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  AppState,
  Client,
  ClientChannel,
  ClientStage,
  OnboardingSteps,
} from '../types';
import {
  ONBOARDING_STEPS_META,
  STAGE_META,
  todayISO,
  uid,
} from '../utils/format';

interface ClientsViewProps {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  onToast: (msg: string) => void;
}

const CHANNEL_LABELS: Record<ClientChannel, string> = {
  autoservicio: 'Autoservicio',
  implementacion_paga: 'Impl. paga (25%)',
  plan_directo: 'Plan directo (10%)',
  referido_implementador: 'Referido / Aliado',
};

const STAGES: ClientStage[] = [
  'prospecto',
  'demo_autoservicio',
  'implementacion',
  'activo_pagado',
];

export function ClientsView({ state, setState, onToast }: ClientsViewProps) {
  const [query, setQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<ClientStage | 'todos'>('todos');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  // Add client form
  const [name, setName] = useState('');
  const [locations, setLocations] = useState(1);
  const [stage, setStage] = useState<ClientStage>('prospecto');
  const [channel, setChannel] = useState<ClientChannel>('autoservicio');
  const [implementerName, setImplementerName] = useState('');
  const [notes, setNotes] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.clients
      .filter((c) => (stageFilter === 'todos' ? true : c.stage === stageFilter))
      .filter((c) =>
        q
          ? c.name.toLowerCase().includes(q) ||
            c.notes.toLowerCase().includes(q) ||
            c.implementerName.toLowerCase().includes(q)
          : true
      );
  }, [state.clients, query, stageFilter]);

  const stageCounts = useMemo(() => {
    const map: Record<ClientStage, number> = {
      prospecto: 0,
      demo_autoservicio: 0,
      implementacion: 0,
      activo_pagado: 0,
    };
    state.clients.forEach((c) => {
      map[c.stage] += 1;
    });
    return map;
  }, [state.clients]);

  const addClient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const client: Client = {
      id: uid('cli'),
      name: name.trim(),
      locations: Math.max(1, Number(locations) || 1),
      stage,
      channel,
      implementerName: implementerName.trim(),
      planValueNet: 0,
      implementationFeeNet: 0,
      hasServiceOrder: false,
      serviceOrderRef: '',
      notes: notes.trim(),
      escalationNote: '',
      onboarding: {
        cuenta: false,
        productos: false,
        cajaHardware: false,
        despachosRemisiones: false,
        analiticas: false,
      },
      updatedAt: todayISO(),
    };
    setState((prev) => ({ ...prev, clients: [client, ...prev.clients] }));
    setName('');
    setLocations(1);
    setImplementerName('');
    setNotes('');
    setShowAdd(false);
    onToast('Comercio agregado');
  };

  const updateClient = (id: string, patch: Partial<Client>) => {
    setState((prev) => ({
      ...prev,
      clients: prev.clients.map((c) =>
        c.id === id ? { ...c, ...patch, updatedAt: todayISO() } : c
      ),
    }));
  };

  const toggleOnboardingStep = (clientId: string, stepKey: keyof OnboardingSteps) => {
    setState((prev) => ({
      ...prev,
      clients: prev.clients.map((c) =>
        c.id === clientId
          ? {
              ...c,
              onboarding: { ...c.onboarding, [stepKey]: !c.onboarding[stepKey] },
              updatedAt: todayISO(),
            }
          : c
      ),
    }));
  };

  const deleteClient = (id: string) => {
    setState((prev) => ({ ...prev, clients: prev.clients.filter((c) => c.id !== id) }));
    onToast('Comercio eliminado');
  };

  const copyOnboardingWhatsApp = async (client: Client) => {
    const nextStep = ONBOARDING_STEPS_META.find((s) => !client.onboarding[s.key]);
    const doneCount = ONBOARDING_STEPS_META.filter((s) => client.onboarding[s.key]).length;
    const tutorial = nextStep
      ? state.tutorials.find((t) => t.step === nextStep.key)
      : undefined;
    const link = tutorial?.youtubeUrl || tutorial?.vendixUrl || '(agregar enlace del tutorial en Metas > Tutoriales)';

    const msg = nextStep
      ? `Hola equipo de ${client.name} 👋\n\nVamos súper bien con su activación en Vendix (${doneCount}/5 pasos listos).\n\n👉 Siguiente paso autónomo: *${nextStep.label}*\n🎥 Guía paso a paso: ${link}\n\nCuando lo completen me avisan por aquí para activar el siguiente paso. Si aparece un bloqueo técnico que no esté en el video, lo revisamos directo.`
      : `Hola equipo de ${client.name} 🎉\n\n¡Ya completaron los 5/5 pasos de onboarding en Vendix! Si conocen otro comercio al que le sirva ordenar su caja y despachos, recuerden que tenemos programa de referidos.`;

    try {
      await navigator.clipboard.writeText(msg);
      onToast('Guía de WhatsApp copiada');
    } catch {
      onToast('No se pudo copiar');
    }
  };

  return (
    <div className="space-y-5">
      {/* Pipeline Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {STAGES.map((st) => {
          const active = stageFilter === st;
          return (
            <button
              key={st}
              onClick={() => setStageFilter(active ? 'todos' : st)}
              className={`text-left rounded-2xl p-4 border transition cursor-pointer ${
                active
                  ? 'bg-slate-900 dark:bg-emerald-500 text-white dark:text-slate-950 border-slate-900 dark:border-emerald-500 shadow-sm'
                  : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div
                className={`text-xs font-medium ${
                  active ? 'opacity-85' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {STAGE_META[st].label}
              </div>
              <div className="text-2xl font-bold mt-1 tabular-nums">{stageCounts[st]}</div>
            </button>
          );
        })}
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar comercio, nota o implementador..."
            className="w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 pl-9 pr-3 py-2 text-xs text-slate-800 dark:text-slate-100 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          {stageFilter !== 'todos' && (
            <button
              onClick={() => setStageFilter('todos')}
              className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              Ver todos ({state.clients.length})
            </button>
          )}
          <button
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-emerald-500 text-white dark:text-slate-950 font-semibold text-xs px-3.5 py-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nuevo comercio
          </button>
        </div>
      </div>

      {/* Add Client Form */}
      {showAdd && (
        <form
          onSubmit={addClient}
          className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nombre del comercio..."
              className="rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white"
              required
            />
            <select
              value={stage}
              onChange={(e) => setStage(e.target.value as ClientStage)}
              className="rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-800 dark:text-slate-200"
            >
              {STAGES.map((s) => (
                <option key={s} value={s}>
                  {STAGE_META[s].label}
                </option>
              ))}
            </select>
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value as ClientChannel)}
              className="rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-800 dark:text-slate-200"
            >
              {Object.entries(CHANNEL_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <input
                type="number"
                min={1}
                value={locations}
                onChange={(e) => setLocations(Number(e.target.value))}
                placeholder="Locales"
                className="w-20 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2.5 py-2 text-xs text-slate-900 dark:text-white"
                title="Número de locales"
              />
              <input
                type="text"
                value={implementerName}
                onChange={(e) => setImplementerName(e.target.value)}
                placeholder="Aliado / Referidor (opc.)"
                className="flex-1 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white"
              />
            </div>
          </div>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Nota operativa o siguiente acción..."
            className="w-full rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="text-xs px-3 py-1.5 text-slate-500 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="text-xs font-semibold px-4 py-1.5 rounded-lg bg-emerald-600 text-white cursor-pointer"
            >
              Guardar comercio
            </button>
          </div>
        </form>
      )}

      {/* Client Cards with Autonomous Onboarding 5-Step Bar */}
      <div className="space-y-3">
        {filtered.map((client) => {
          const doneSteps = ONBOARDING_STEPS_META.filter((s) => client.onboarding[s.key]).length;
          const isOpen = expandedId === client.id;
          return (
            <div
              key={client.id}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-2xs space-y-3.5"
            >
              {/* Header row */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="font-bold text-slate-900 dark:text-white text-base flex items-center gap-1.5">
                      <Building2 className="w-4 h-4 text-slate-400" />
                      {client.name}
                    </h4>
                    {client.locations > 1 && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-indigo-500/12 text-indigo-700 dark:text-indigo-300">
                        {client.locations} locales
                      </span>
                    )}
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {CHANNEL_LABELS[client.channel]}
                    </span>
                    {client.implementerName && (
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1">
                        <UserCheck className="w-3 h-3" />
                        {client.implementerName}
                      </span>
                    )}
                  </div>
                  {client.notes && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">{client.notes}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={client.stage}
                    onChange={(e) => updateClient(client.id, { stage: e.target.value as ClientStage })}
                    className={`text-xs font-semibold px-2.5 py-1.5 rounded-lg border-0 cursor-pointer ${STAGE_META[client.stage].color}`}
                  >
                    {STAGES.map((s) => (
                      <option key={s} value={s} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                        {STAGE_META[s].label}
                      </option>
                    ))}
                  </select>

                  <button
                    onClick={() => updateClient(client.id, { hasServiceOrder: !client.hasServiceOrder })}
                    title="Orden de Servicio (Anexo 1)"
                    className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg border transition cursor-pointer ${
                      client.hasServiceOrder
                        ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500'
                    }`}
                  >
                    <FileCheck2 className="w-3.5 h-3.5" />
                    {client.hasServiceOrder ? 'OS OK' : 'Sin OS'}
                  </button>

                  <button
                    onClick={() => copyOnboardingWhatsApp(client)}
                    className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition cursor-pointer"
                    title="Copiar guía del siguiente paso para WhatsApp"
                  >
                    <MessageSquareShare className="w-3.5 h-3.5" />
                    Guía WA
                  </button>

                  <button
                    onClick={() => setExpandedId(isOpen ? null : client.id)}
                    className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                    aria-label="Detalles"
                  >
                    {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* 5-step Autonomous Onboarding Interactive Pills */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <span>Ruta de Onboarding Autónomo</span>
                  <span className="tabular-nums font-semibold text-slate-700 dark:text-slate-200">
                    {doneSteps}/5 pasos
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                  {ONBOARDING_STEPS_META.map((step) => {
                    const checked = client.onboarding[step.key];
                    return (
                      <button
                        key={step.key}
                        onClick={() => toggleOnboardingStep(client.id, step.key)}
                        className={`flex items-center gap-1.5 px-2.5 py-2 rounded-xl border text-xs font-medium transition cursor-pointer text-left ${
                          checked
                            ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
                            : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700/80 text-slate-600 dark:text-slate-300 hover:border-emerald-400'
                        }`}
                      >
                        <span
                          className={`w-4 h-4 rounded flex items-center justify-center shrink-0 ${
                            checked
                              ? 'bg-emerald-500 text-white'
                              : 'border border-slate-300 dark:border-slate-600'
                          }`}
                        >
                          {checked && <Check className="w-3 h-3 stroke-[3]" />}
                        </span>
                        <span className="truncate">{step.short}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Expanded Details & Escalation */}
              {isOpen && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div className="space-y-1.5">
                    <label className="font-semibold text-slate-600 dark:text-slate-300">
                      Modalidad y Aliado
                    </label>
                    <select
                      value={client.channel}
                      onChange={(e) => updateClient(client.id, { channel: e.target.value as ClientChannel })}
                      className="w-full rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-slate-800 dark:text-slate-100"
                    >
                      {Object.entries(CHANNEL_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={client.implementerName}
                      onChange={(e) => updateClient(client.id, { implementerName: e.target.value })}
                      placeholder="Implementador externo o referidor..."
                      className="w-full rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-slate-800 dark:text-slate-100"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-semibold text-slate-600 dark:text-slate-300">
                      Notas y Ref. Orden de Servicio
                    </label>
                    <input
                      type="text"
                      value={client.serviceOrderRef}
                      onChange={(e) => updateClient(client.id, { serviceOrderRef: e.target.value })}
                      placeholder="Código Orden de Servicio (Anexo 1)..."
                      className="w-full rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-slate-800 dark:text-slate-100"
                    />
                    <input
                      type="text"
                      value={client.notes}
                      onChange={(e) => updateClient(client.id, { notes: e.target.value })}
                      placeholder="Nota de seguimiento..."
                      className="w-full rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-slate-800 dark:text-slate-100"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5" />
                      Escalamiento (solo bloqueos fuera de guía)
                    </label>
                    <textarea
                      rows={2}
                      value={client.escalationNote}
                      onChange={(e) => updateClient(client.id, { escalationNote: e.target.value })}
                      placeholder="Registrar bloqueo técnico real para escalar al equipo interno..."
                      className="w-full rounded-lg bg-amber-50/50 dark:bg-amber-500/5 border border-amber-200 dark:border-amber-500/25 px-2.5 py-1.5 text-slate-800 dark:text-slate-100"
                    />
                    <div className="flex justify-end">
                      <button
                        onClick={() => deleteClient(client.id)}
                        className="inline-flex items-center gap-1 text-rose-500 hover:text-rose-600 font-medium cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Eliminar comercio
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
