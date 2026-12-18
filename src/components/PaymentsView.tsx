import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bus,
  Calculator,
  Check,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  AppState,
  PaymentEntry,
  PaymentStatus,
  PaymentType,
} from '../types';
import {
  addBusinessDays,
  calculatePayout,
  formatCOP,
  formatShortDate,
  todayISO,
  uid,
} from '../utils/format';
import {
  PRODUCTION_APP_URL,
  sendCallMeBotAutoWhatsApp,
} from '../utils/notifications';

interface PaymentsViewProps {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  prefillConcept: string;
  onClearPrefill: () => void;
  onToast: (msg: string) => void;
}

const PAYMENT_OPTIONS: { value: PaymentType; label: string; sub: string; pct: string }[] = [
  { value: 'plan_nuevo', label: 'Plan nuevo', sub: 'Cierre bajo orden', pct: '10%' },
  { value: 'renovacion', label: 'Renovación', sub: 'Renovación bajo orden', pct: '10%' },
  { value: 'implementacion_aparte', label: 'Impl. aparte', sub: 'Cliente paga impl. extra', pct: '25%' },
  { value: 'incluida_en_plan', label: 'Incluida en plan', sub: 'Soporte/impl. incluida', pct: '0%' },
];

const STATUS_FLOW: PaymentStatus[] = ['pendiente', 'causada', 'pagada'];
const STATUS_UI: Record<PaymentStatus, { label: string; cls: string }> = {
  pendiente: { label: '5d retracto', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300' },
  causada: { label: 'Causada', cls: 'bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300' },
  pagada: { label: 'Pagada ✓', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300' },
};

export function PaymentsView({
  state,
  setState,
  prefillConcept,
  onClearPrefill,
  onToast,
}: PaymentsViewProps) {
  const c = state.contract;
  const monthlyCap = Math.round((c.smmlv * c.capPercent) / 100);

  const [concept, setConcept] = useState(prefillConcept || '');
  const [amountRaw, setAmountRaw] = useState('');
  const [includesIva, setIncludesIva] = useState(false);
  const [type, setType] = useState<PaymentType>('plan_nuevo');
  const [date, setDate] = useState(todayISO());
  const [hasOrder, setHasOrder] = useState(true);

  // Transport quick add
  const [trConcept, setTrConcept] = useState('');
  const [trAmount, setTrAmount] = useState('');

  useEffect(() => {
    if (prefillConcept) {
      setConcept(prefillConcept);
      onClearPrefill();
    }
  }, [prefillConcept, onClearPrefill]);

  const numericAmount = Number(amountRaw.replace(/[^\d.]/g, '')) || 0;
  const preview = calculatePayout(numericAmount, includesIva, type, c.planRate, c.implRate);
  const previewDay = Number(date.split('-')[2]) || new Date().getDate();
  const previewCutoff: 'Q1' | 'Q2' = previewDay <= 15 ? 'Q1' : 'Q2';
  const previewCausacion = addBusinessDays(date, 5);

  const totals = useMemo(() => {
    let earned = 0;
    let q1 = 0;
    let q2 = 0;
    let paid = 0;
    state.payments.forEach((p) => {
      earned += p.commission;
      if (p.cutoff === 'Q1') q1 += p.commission;
      else q2 += p.commission;
      if (p.status === 'pagada') paid += p.commission;
    });
    const capPct = monthlyCap > 0 ? Math.round((earned / monthlyCap) * 100) : 0;
    const remainingCap = Math.max(0, monthlyCap - earned);
    const excess = Math.max(0, earned - monthlyCap);
    const transportUsed = state.transport.reduce((acc, t) => acc + t.amount, 0);
    return { earned, q1, q2, paid, capPct, remainingCap, excess, transportUsed };
  }, [state.payments, state.transport, monthlyCap]);

  const handleSavePayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!concept.trim() || numericAmount <= 0) return;

    const entry: PaymentEntry = {
      id: uid('pay'),
      concept: concept.trim(),
      type,
      grossAmount: numericAmount,
      includesIva,
      netAmount: preview.netAmount,
      rate: preview.rate,
      commission: preview.commission,
      date,
      cutoff: previewCutoff,
      status: 'pendiente',
      hasOrder,
    };

    setState((prev) => ({
      ...prev,
      payments: [entry, ...prev.payments],
    }));

    if (
      state.notifications.autoWhatsappOnPayment &&
      state.notifications.whatsappPhone &&
      state.notifications.callmebotApikey
    ) {
      const nextTotal = totals.earned + preview.commission;
      const msg = `💰 *Nuevo pago · Vendix Focus*\n\n• *Cliente:* ${entry.concept}\n• *Pagó:* ${formatCOP(entry.grossAmount)}${entry.includesIva ? ` (neto ${formatCOP(entry.netAmount)})` : ''}\n• *Tu ganancia (${entry.rate}%):* ${formatCOP(entry.commission)}\n• *Acumulado mes:* ${formatCOP(nextTotal)} / ${formatCOP(monthlyCap)}\n• *Corte:* ${entry.cutoff} · Causa ${formatShortDate(previewCausacion)}\n\n👉 ${PRODUCTION_APP_URL}`;
      void sendCallMeBotAutoWhatsApp(
        state.notifications.whatsappPhone,
        state.notifications.callmebotApikey,
        msg
      );
    }

    setConcept('');
    setAmountRaw('');
    onToast(`Pago registrado · Tu ganancia: ${formatCOP(preview.commission)}`);
  };

  const cycleStatus = (id: string) => {
    setState((prev) => ({
      ...prev,
      payments: prev.payments.map((p) => {
        if (p.id !== id) return p;
        const next = STATUS_FLOW[(STATUS_FLOW.indexOf(p.status) + 1) % STATUS_FLOW.length];
        return { ...p, status: next };
      }),
    }));
  };

  const togglePaid = (id: string) => {
    setState((prev) => ({
      ...prev,
      payments: prev.payments.map((p) =>
        p.id === id ? { ...p, status: p.status === 'pagada' ? 'causada' : 'pagada' } : p
      ),
    }));
  };

  const deletePayment = (id: string) => {
    setState((prev) => ({
      ...prev,
      payments: prev.payments.filter((p) => p.id !== id),
    }));
  };

  const addTransport = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(trAmount.replace(/[^\d.]/g, '')) || 0;
    if (!trConcept.trim() || amt <= 0) return;
    setState((prev) => ({
      ...prev,
      transport: [{ id: uid('tr'), concept: trConcept.trim(), amount: amt, date: todayISO() }, ...prev.transport],
    }));
    setTrConcept('');
    setTrAmount('');
    onToast('Transporte anotado');
  };

  const updateContract = (patch: Partial<typeof c>) => {
    setState((prev) => ({ ...prev, contract: { ...prev.contract, ...patch } }));
  };

  return (
    <div className="space-y-5">
      {/* Instant Payment -> Commission Calculator */}
      <form
        onSubmit={handleSavePayment}
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Calculator className="w-4 h-4 text-emerald-500" />
              Registrar pago y calcular mi % de una vez
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Según acuerdo QUICKSS S.A.S. (sobre valor neto sin IVA)
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block mb-1">
              ¿Quién pagó o qué fue?
            </label>
            <input
              type="text"
              value={concept}
              onChange={(e) => setConcept(e.target.value)}
              list="quick-clients-list"
              placeholder="Ej: Licores Kai Kai, plan mensual, implementación..."
              className="w-full rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              required
            />
            <datalist id="quick-clients-list">
              {state.clients.map((cl) => (
                <option key={cl.id} value={cl.name} />
              ))}
            </datalist>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                ¿Cuánto pagó? (COP)
              </label>
              <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includesIva}
                  onChange={(e) => setIncludesIva(e.target.checked)}
                  className="accent-emerald-500"
                />
                Incluye IVA (19%)
              </label>
            </div>
            <input
              type="number"
              min={0}
              value={amountRaw}
              onChange={(e) => setAmountRaw(e.target.value)}
              placeholder="Ej: 350000"
              className="w-full rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              required
            />
          </div>
        </div>

        {/* 1-click Contract Type Selector */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {PAYMENT_OPTIONS.map((opt) => {
            const active = type === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setType(opt.value)}
                className={`text-left rounded-xl p-3 border transition cursor-pointer ${
                  active
                    ? 'bg-slate-900 dark:bg-emerald-500 text-white dark:text-slate-950 border-slate-900 dark:border-emerald-500 shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-emerald-400'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">{opt.label}</span>
                  <span
                    className={`text-xs font-extrabold ${
                      active ? 'text-emerald-300 dark:text-slate-950' : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {opt.pct}
                  </span>
                </div>
                <div className={`text-[10px] mt-0.5 ${active ? 'opacity-80' : 'text-slate-500 dark:text-slate-400'}`}>
                  {opt.sub}
                </div>
              </button>
            );
          })}
        </div>

        {/* Instant Payout Result Strip */}
        <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/25 p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              Tu ganancia ({preview.rate}% neto)
            </div>
            <div className="text-3xl font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums leading-tight mt-0.5">
              {formatCOP(preview.commission)}
            </div>
            <div className="text-[11px] text-emerald-900/70 dark:text-emerald-200/70 mt-1">
              Base neta sin IVA: <strong>{formatCOP(preview.netAmount)}</strong> · Causa{' '}
              <strong>{formatShortDate(previewCausacion)}</strong> (5d hábiles) · Corte{' '}
              <strong>{previewCutoff}</strong>
            </div>
          </div>

          <div className="flex flex-col sm:items-end gap-2">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="rounded-lg bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-500/30 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-100"
              />
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-900 dark:text-emerald-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasOrder}
                  onChange={(e) => setHasOrder(e.target.checked)}
                  className="accent-emerald-600"
                />
                Con Orden (Anexo 1)
              </label>
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-5 py-2.5 transition cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              Registrar pago
            </button>
          </div>
        </div>
      </form>

      {/* Monthly Cap & Quincenas Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="rounded-2xl bg-slate-900 dark:bg-slate-800/90 text-white p-4 space-y-2.5 border border-slate-800">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-300 font-medium">Acumulado vs Tope Mes</span>
            <span className="font-bold text-emerald-400 tabular-nums">{totals.capPct}%</span>
          </div>
          <div className="text-2xl font-extrabold tabular-nums">{formatCOP(totals.earned)}</div>
          <div className="h-2 rounded-full bg-white/10 overflow-hidden">
            <div
              className={`h-full transition-all ${totals.excess > 0 ? 'bg-rose-500' : 'bg-emerald-400'}`}
              style={{ width: `${Math.min(100, totals.capPct)}%` }}
            />
          </div>
          <div className="text-[11px] text-slate-400">
            {totals.excess > 0 ? (
              <span className="text-rose-300 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                Pasado por {formatCOP(totals.excess)} (no pasa al otro mes)
              </span>
            ) : (
              <span>Disponible hasta tope: {formatCOP(totals.remainingCap)}</span>
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 flex flex-col justify-between">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Cortes Quincenales
          </div>
          <div className="grid grid-cols-2 gap-2 my-2">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-2.5">
              <div className="text-[11px] text-slate-400">Q1 (1–15)</div>
              <div className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                {formatCOP(totals.q1)}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-2.5">
              <div className="text-[11px] text-slate-400">Q2 (16–fin)</div>
              <div className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                {formatCOP(totals.q2)}
              </div>
            </div>
          </div>
          <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
            Ya liquidado / tachado: {formatCOP(totals.paid)}
          </div>
        </div>

        {/* SMMLV & Contract Checks */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-600 dark:text-slate-300">SMMLV base</span>
            <input
              type="number"
              value={c.smmlv}
              onChange={(e) => updateContract({ smmlv: Math.max(0, Number(e.target.value)) })}
              className="w-28 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-1 text-xs font-bold text-right text-slate-900 dark:text-white tabular-nums"
            />
          </div>
          <div className="text-[11px] text-slate-400">
            Tope 90%: <strong>{formatCOP(monthlyCap)}</strong>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {[
              { key: 'anexo1Ok' as const, label: 'Anexo 1 (OS)' },
              { key: 'anexo2Ok' as const, label: 'Anexo 2 (Vig.)' },
              { key: 'anexo3Ok' as const, label: 'Anexo 3 (Firma)' },
            ].map((item) => {
              const checked = c[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => updateContract({ [item.key]: !checked })}
                  className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-1 rounded-lg border cursor-pointer transition ${
                    checked
                      ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                      : 'bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300'
                  }`}
                >
                  {checked && <Check className="w-3 h-3 stroke-[3]" />}
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Payments History List (Tachable when paid) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Pagos registrados ({state.payments.length})
          </h3>
          <span className="text-[11px] text-slate-400">
            Tacha cuando te lo paguen / liquiden
          </span>
        </div>

        {state.payments.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-xs text-slate-400">
            Aún no hay pagos registrados. Cuando alguien pague un plan o una implementación, anótalo arriba para ver tu porcentaje al instante.
          </div>
        ) : (
          state.payments.map((p) => {
            const isPaid = p.status === 'pagada';
            const st = STATUS_UI[p.status];
            return (
              <div
                key={p.id}
                className={`rounded-2xl bg-white dark:bg-slate-900 border px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 transition ${
                  isPaid
                    ? 'border-emerald-200/70 dark:border-emerald-500/20 opacity-75'
                    : 'border-slate-200/80 dark:border-slate-800'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <button
                    onClick={() => togglePaid(p.id)}
                    className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 cursor-pointer transition ${
                      isPaid
                        ? 'bg-emerald-500 border-emerald-500 text-white'
                        : 'border-slate-300 dark:border-slate-600 hover:border-emerald-500'
                    }`}
                    title="Tachar como pagada"
                  >
                    {isPaid && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </button>
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-bold ${
                        isPaid ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {p.concept}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Pagó {formatCOP(p.grossAmount)}
                      {p.includesIva ? ` (neto ${formatCOP(p.netAmount)})` : ''} · {p.rate}% ·{' '}
                      {p.cutoff} · Causa {formatShortDate(addBusinessDays(p.date, 5))}
                      {!p.hasOrder && (
                        <span className="ml-1.5 text-amber-600 dark:text-amber-400 font-semibold">
                          · Falta OS
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <div className="text-right">
                    <div className="text-base font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {formatCOP(p.commission)}
                    </div>
                  </div>
                  <button
                    onClick={() => cycleStatus(p.id)}
                    className={`text-[11px] font-semibold px-2.5 py-1 rounded-full cursor-pointer ${st.cls}`}
                  >
                    {st.label}
                  </button>
                  <button
                    onClick={() => deletePayment(p.id)}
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

      {/* Compact Transport Strip ($50.000/mes) */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
            <Bus className="w-4 h-4 text-emerald-500" />
            Apoyo de transporte (con soportes)
          </div>
          <div className="text-xs font-bold tabular-nums text-slate-700 dark:text-slate-200">
            {formatCOP(totals.transportUsed)} / {formatCOP(c.transportCap)}
          </div>
        </div>

        <form onSubmit={addTransport} className="flex flex-wrap gap-2">
          <input
            type="text"
            value={trConcept}
            onChange={(e) => setTrConcept(e.target.value)}
            placeholder="Ej: Visita Kai Kai"
            className="flex-1 min-w-[160px] rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
          />
          <input
            type="number"
            min={0}
            value={trAmount}
            onChange={(e) => setTrAmount(e.target.value)}
            placeholder="Valor COP"
            className="w-28 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
          />
          <button
            type="submit"
            className="rounded-xl bg-slate-900 dark:bg-emerald-500 text-white dark:text-slate-950 font-semibold text-xs px-3.5 py-1.5 cursor-pointer"
          >
            + Sumar
          </button>
        </form>

        {state.transport.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {state.transport.map((tr) => (
              <span
                key={tr.id}
                className="inline-flex items-center gap-1.5 text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 px-2.5 py-1 rounded-lg"
              >
                {tr.concept}: <strong>{formatCOP(tr.amount)}</strong>
                <button
                  onClick={() =>
                    setState((prev) => ({
                      ...prev,
                      transport: prev.transport.filter((x) => x.id !== tr.id),
                    }))
                  }
                  className="text-slate-400 hover:text-rose-500 cursor-pointer"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
