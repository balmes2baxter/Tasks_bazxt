import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bus,
  Check,
  FileSignature,
  Plus,
  Receipt,
  ShieldAlert,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  AppState,
  ServiceOrder,
  ServiceOrderStatus,
  ServiceOrderType,
  TransportExpense,
} from '../types';
import {
  addBusinessDays,
  computeCommission,
  formatCOP,
  formatShortDate,
  todayISO,
  uid,
} from '../utils/format';

interface CommissionsViewProps {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  onToast: (msg: string) => void;
}

const ORDER_TYPES: { value: ServiceOrderType; label: string; rateTag: string }[] = [
  { value: 'plan_nuevo', label: 'Cierre plan nuevo', rateTag: '10% neto' },
  { value: 'renovacion', label: 'Renovación bajo orden', rateTag: '10% neto' },
  { value: 'implementacion_aparte', label: 'Implementación paga aparte', rateTag: '25% neto' },
  { value: 'incluida_en_plan', label: 'Implementación / soporte incluido en plan', rateTag: '$0 extra' },
];

const ORDER_STATUS_CYCLE: ServiceOrderStatus[] = ['en_retracto', 'causada', 'liquidada'];
const ORDER_STATUS_META: Record<ServiceOrderStatus, { label: string; cls: string }> = {
  en_retracto: {
    label: '5d hábiles (retracto)',
    cls: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  },
  causada: {
    label: 'Causada',
    cls: 'bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300',
  },
  liquidada: {
    label: 'Liquidada',
    cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
  },
};

export function CommissionsView({ state, setState, onToast }: CommissionsViewProps) {
  const q = state.quickss;
  const monthlyCap = Math.round((q.smmlv * q.capPercentage) / 100);

  // Order form
  const [code, setCode] = useState('');
  const [clientName, setClientName] = useState('');
  const [orderType, setOrderType] = useState<ServiceOrderType>('plan_nuevo');
  const [netAmount, setNetAmount] = useState('');
  const [closeDate, setCloseDate] = useState(todayISO());
  const [cutoff, setCutoff] = useState<'Q1' | 'Q2'>(() =>
    new Date().getDate() <= 15 ? 'Q1' : 'Q2'
  );

  // Transport form
  const [tConcept, setTConcept] = useState('');
  const [tAmount, setTAmount] = useState('');
  const [tReceipt, setTReceipt] = useState(true);

  const summary = useMemo(() => {
    let totalCommission = 0;
    let q1Total = 0;
    let q2Total = 0;

    state.serviceOrders.forEach((o) => {
      const c = computeCommission(
        o.type,
        o.netAmount,
        q.planCommissionRate,
        q.implementationCommissionRate
      );
      totalCommission += c;
      if (o.cutoff === 'Q1') q1Total += c;
      else q2Total += c;
    });

    const capPct = monthlyCap > 0 ? Math.round((totalCommission / monthlyCap) * 100) : 0;
    const excess = Math.max(0, totalCommission - monthlyCap);
    const transportTotal = state.transportExpenses.reduce((acc, e) => acc + e.amount, 0);
    const transportRemaining = Math.max(0, q.transportCap - transportTotal);

    return {
      totalCommission,
      q1Total,
      q2Total,
      capPct,
      excess,
      transportTotal,
      transportRemaining,
    };
  }, [state.serviceOrders, state.transportExpenses, q, monthlyCap]);

  const updateQuickss = (patch: Partial<typeof q>) => {
    setState((prev) => ({ ...prev, quickss: { ...prev.quickss, ...patch } }));
  };

  const addOrder = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(netAmount.replace(/[^\d.]/g, ''));
    if (!clientName.trim() || Number.isNaN(numeric)) return;
    const order: ServiceOrder = {
      id: uid('os'),
      code: code.trim() || `OS-${closeDate.slice(2, 7).replace('-', '')}-${state.serviceOrders.length + 1}`,
      clientName: clientName.trim(),
      type: orderType,
      netAmount: numeric,
      closeDate,
      cutoff,
      status: 'en_retracto',
      notes: '',
    };
    setState((prev) => ({ ...prev, serviceOrders: [order, ...prev.serviceOrders] }));
    setCode('');
    setClientName('');
    setNetAmount('');
    onToast('Orden de servicio registrada');
  };

  const cycleOrderStatus = (id: string) => {
    setState((prev) => ({
      ...prev,
      serviceOrders: prev.serviceOrders.map((o) => {
        if (o.id !== id) return o;
        const idx = ORDER_STATUS_CYCLE.indexOf(o.status);
        return { ...o, status: ORDER_STATUS_CYCLE[(idx + 1) % ORDER_STATUS_CYCLE.length] };
      }),
    }));
  };

  const deleteOrder = (id: string) => {
    setState((prev) => ({
      ...prev,
      serviceOrders: prev.serviceOrders.filter((o) => o.id !== id),
    }));
  };

  const addTransport = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(tAmount.replace(/[^\d.]/g, ''));
    if (!tConcept.trim() || !amt) return;
    const item: TransportExpense = {
      id: uid('tr'),
      date: todayISO(),
      concept: tConcept.trim(),
      amount: amt,
      hasReceipt: tReceipt,
    };
    setState((prev) => ({
      ...prev,
      transportExpenses: [item, ...prev.transportExpenses],
    }));
    setTConcept('');
    setTAmount('');
    onToast('Soporte de transporte registrado');
  };

  const deleteTransport = (id: string) => {
    setState((prev) => ({
      ...prev,
      transportExpenses: prev.transportExpenses.filter((t) => t.id !== id),
    }));
  };

  const nearOrOverCap = summary.capPct >= 85;
  const previewCommission = computeCommission(
    orderType,
    Number(netAmount.replace(/[^\d.]/g, '')) || 0,
    q.planCommissionRate,
    q.implementationCommissionRate
  );

  return (
    <div className="space-y-6">
      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Monthly Cap Card */}
        <div className="rounded-2xl bg-slate-900 dark:bg-slate-800/90 text-white p-5 space-y-3 border border-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
              <Wallet className="w-4 h-4" />
              Comisiones vs Tope Mes
            </span>
            <span
              className={`text-xs font-bold px-2 py-0.5 rounded-full tabular-nums ${
                summary.excess > 0
                  ? 'bg-rose-500 text-white'
                  : nearOrOverCap
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-emerald-500/20 text-emerald-300'
              }`}
            >
              {summary.capPct}%
            </span>
          </div>
          <div>
            <div className="text-2xl font-bold tabular-nums">
              {formatCOP(summary.totalCommission)}
            </div>
            <div className="text-xs text-slate-400 mt-0.5">
              Tope preventivo ({q.capPercentage}% de 1 SMMLV): {formatCOP(monthlyCap)}
            </div>
          </div>
          <div className="h-2 rounded-full bg-white/10 overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ${
                summary.excess > 0
                  ? 'bg-rose-500'
                  : nearOrOverCap
                    ? 'bg-amber-400'
                    : 'bg-emerald-400'
              }`}
              style={{ width: `${Math.min(100, summary.capPct)}%` }}
            />
          </div>
          {summary.excess > 0 && (
            <div className="text-[11px] text-rose-300 flex items-start gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              Excedente de {formatCOP(summary.excess)} (recuerda: no se traslada al mes siguiente).
            </div>
          )}
        </div>

        {/* Biweekly Cutoffs */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 flex flex-col justify-between gap-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Cortes Quincenales (QUICKSS S.A.S.)
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-3">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Corte 1 (1–15)</div>
              <div className="text-base font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                {formatCOP(summary.q1Total)}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-3">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Corte 2 (16–fin)</div>
              <div className="text-base font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                {formatCOP(summary.q2Total)}
              </div>
            </div>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Causación: 5 días hábiles sin retracto · Base neta sin IVA.
          </div>
        </div>

        {/* Transport Cap */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Bus className="w-4 h-4 text-emerald-500" />
              Apoyo Transporte
            </span>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Máx {formatCOP(q.transportCap)}
            </span>
          </div>
          <div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              {formatCOP(summary.transportTotal)}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Disponible con soportes: {formatCOP(summary.transportRemaining)}
            </div>
          </div>
          <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all"
              style={{
                width: `${Math.min(100, Math.round((summary.transportTotal / Math.max(1, q.transportCap)) * 100))}%`,
              }}
            />
          </div>
        </div>
      </div>

      {/* Contractual Checklist & SMMLV Base */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FileSignature className="w-4 h-4 text-emerald-500" />
              Estado Contractual · Acuerdo QUICKSS S.A.S.
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Verifica vigencia y anexos antes de ejecutar actividades comisionables
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <label className="text-slate-500 dark:text-slate-400 font-medium">SMMLV base:</label>
            <input
              type="number"
              value={q.smmlv}
              onChange={(e) => updateQuickss({ smmlv: Math.max(0, Number(e.target.value)) })}
              className="w-28 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold text-slate-900 dark:text-white tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <button
            onClick={() => updateQuickss({ anexo1Checked: !q.anexo1Checked })}
            className={`text-left rounded-xl p-3 border transition cursor-pointer flex items-start gap-2.5 ${
              q.anexo1Checked
                ? 'bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30'
                : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700'
            }`}
          >
            <span
              className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center shrink-0 ${
                q.anexo1Checked ? 'bg-emerald-500 text-white' : 'border border-slate-400'
              }`}
            >
              {q.anexo1Checked && <Check className="w-3 h-3 stroke-[3]" />}
            </span>
            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                Anexo 1 · Orden de Servicio previa
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Máx. 1 mes sin prórroga por actividad.
              </div>
            </div>
          </button>

          <div
            className={`rounded-xl p-3 border space-y-1.5 ${
              q.anexo2Checked
                ? 'bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30'
                : 'bg-amber-50/70 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30'
            }`}
          >
            <button
              onClick={() => updateQuickss({ anexo2Checked: !q.anexo2Checked })}
              className="flex items-start gap-2.5 text-left w-full cursor-pointer"
            >
              <span
                className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center shrink-0 ${
                  q.anexo2Checked ? 'bg-emerald-500 text-white' : 'border border-amber-500'
                }`}
              >
                {q.anexo2Checked && <Check className="w-3 h-3 stroke-[3]" />}
              </span>
              <div>
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  Anexo 2 · Vigencia / Prórroga
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                  {q.anexo2Note}
                </div>
              </div>
            </button>
          </div>

          <button
            onClick={() => updateQuickss({ anexo3Signed: !q.anexo3Signed })}
            className={`text-left rounded-xl p-3 border transition cursor-pointer flex items-start gap-2.5 ${
              q.anexo3Signed
                ? 'bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30'
                : 'bg-amber-50/70 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30'
            }`}
          >
            <span
              className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center shrink-0 ${
                q.anexo3Signed ? 'bg-emerald-500 text-white' : 'border border-amber-500'
              }`}
            >
              {q.anexo3Signed && <Check className="w-3 h-3 stroke-[3]" />}
            </span>
            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                Anexo 3 · Firma completa en línea
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                {q.anexo3Signed ? 'Firmado y completo' : 'Pendiente completar firma en línea'}
              </div>
            </div>
          </button>
        </div>
      </section>

      {/* Main Grid: Orders + Transport */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Service Orders */}
        <div className="lg:col-span-8 space-y-4">
          <form
            onSubmit={addOrder}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Registrar cierre u Orden de Servicio (Anexo 1)
              </h3>
              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                Comisión est.: {formatCOP(previewCommission)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                list="vendix-clients-datalist"
                placeholder="Comercio / Cliente..."
                className="rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white"
                required
              />
              <datalist id="vendix-clients-datalist">
                {state.clients.map((c) => (
                  <option key={c.id} value={c.name} />
                ))}
              </datalist>

              <select
                value={orderType}
                onChange={(e) => setOrderType(e.target.value as ServiceOrderType)}
                className="rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-800 dark:text-slate-100"
              >
                {ORDER_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label} ({t.rateTag})
                  </option>
                ))}
              </select>

              <input
                type="number"
                min={0}
                value={netAmount}
                onChange={(e) => setNetAmount(e.target.value)}
                placeholder="Valor neto sin IVA (COP)..."
                className="rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white"
                required
              />

              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Código OS Anexo 1 (opcional)"
                className="rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white"
              />

              <div className="sm:col-span-2 grid grid-cols-2 gap-2.5">
                <input
                  type="date"
                  value={closeDate}
                  onChange={(e) => setCloseDate(e.target.value)}
                  className="w-full min-w-0 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-800 dark:text-slate-100"
                />
                <select
                  value={cutoff}
                  onChange={(e) => setCutoff(e.target.value as 'Q1' | 'Q2')}
                  className="w-full min-w-0 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
                >
                  <option value="Q1">Corte Q1 (días 1–15)</option>
                  <option value="Q2">Corte Q2 (días 16–fin)</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-emerald-500 text-white dark:text-slate-950 font-semibold text-xs px-4 py-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Agregar orden
              </button>
            </div>
          </form>

          {/* Orders List */}
          <div className="space-y-2.5">
            {state.serviceOrders.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-xs text-slate-500 space-y-1">
                <ShieldAlert className="w-7 h-7 mx-auto text-slate-400" />
                <p className="font-medium text-slate-600 dark:text-slate-300">
                  Aún no has registrado órdenes de servicio este mes.
                </p>
                <p>
                  Registra aquí cierres (10% neto) e implementaciones pagas aparte (25% neto) para controlar el tope del 90% SMMLV.
                </p>
              </div>
            ) : (
              state.serviceOrders.map((o) => {
                const comm = computeCommission(
                  o.type,
                  o.netAmount,
                  q.planCommissionRate,
                  q.implementationCommissionRate
                );
                const causacion = addBusinessDays(o.closeDate, 5);
                const st = ORDER_STATUS_META[o.status];
                const typeInfo = ORDER_TYPES.find((t) => t.value === o.type);
                return (
                  <div
                    key={o.id}
                    className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          {o.code}
                        </span>
                        <span className="font-bold text-sm text-slate-900 dark:text-white">
                          {o.clientName}
                        </span>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-700 dark:text-indigo-300">
                          {o.cutoff}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {typeInfo?.label} · Base neta: {formatCOP(o.netAmount)} · Cierre{' '}
                        {formatShortDate(o.closeDate)} → Causa {formatShortDate(causacion)}
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <div className="text-right">
                        <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                          {formatCOP(comm)}
                        </div>
                        <div className="text-[10px] text-slate-400">{typeInfo?.rateTag}</div>
                      </div>
                      <button
                        onClick={() => cycleOrderStatus(o.id)}
                        className={`text-[11px] font-semibold px-2.5 py-1 rounded-full cursor-pointer ${st.cls}`}
                        title="Clic para cambiar estado"
                      >
                        {st.label}
                      </button>
                      <button
                        onClick={() => deleteOrder(o.id)}
                        className="text-slate-400 hover:text-rose-500 p-1 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Transport Expenses Sidebar */}
        <div className="lg:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Receipt className="w-4 h-4 text-emerald-500" />
              Soportes de transporte
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Hasta {formatCOP(q.transportCap)}/mes con comprobantes
            </p>
          </div>

          <form onSubmit={addTransport} className="space-y-2">
            <input
              type="text"
              value={tConcept}
              onChange={(e) => setTConcept(e.target.value)}
              placeholder="Ej: Visita Licores Kai Kai"
              className="w-full rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white"
              required
            />
            <div className="flex gap-2">
              <input
                type="number"
                min={0}
                value={tAmount}
                onChange={(e) => setTAmount(e.target.value)}
                placeholder="Valor COP"
                className="flex-1 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white"
                required
              />
              <button
                type="submit"
                className="rounded-xl bg-emerald-600 text-white font-semibold text-xs px-3.5 py-2 cursor-pointer"
              >
                +
              </button>
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={tReceipt}
                onChange={(e) => setTReceipt(e.target.checked)}
                className="accent-emerald-500"
              />
              Tengo recibo / soporte guardado
            </label>
          </form>

          <div className="space-y-2 max-h-64 overflow-y-auto">
            {state.transportExpenses.length === 0 ? (
              <p className="text-xs text-slate-400">Sin registros de transporte este mes.</p>
            ) : (
              state.transportExpenses.map((tr) => (
                <div
                  key={tr.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-slate-800 dark:text-slate-100 truncate">
                      {tr.concept}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {formatShortDate(tr.date)} · {tr.hasReceipt ? 'Con soporte ✓' : 'Sin soporte'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-bold text-slate-800 dark:text-white tabular-nums">
                      {formatCOP(tr.amount)}
                    </span>
                    <button
                      onClick={() => deleteTransport(tr.id)}
                      className="text-slate-400 hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
