import {
  AppState,
  ContractConfig,
  MonthlyTarget,
  PaymentEntry,
  QuickNote,
  SimpleClient,
  SimpleTask,
  TransportItem,
} from '../types';
import { supabase } from './supabase';

export type CloudStateSlice = Pick<
  AppState,
  'target' | 'contract' | 'tasks' | 'notes' | 'payments' | 'transport' | 'clients'
>;

function mapSettingsRow(target: MonthlyTarget, contract: ContractConfig) {
  return {
    id: 'default',
    month_key: target.monthKey,
    target_title: target.title,
    target_metric_label: target.metricLabel,
    target_current_value: target.currentValue,
    target_value: target.targetValue,
    target_completed: target.completed,
    target_completed_at: target.completedAt ?? null,
    smmlv: contract.smmlv,
    cap_percent: contract.capPercent,
    plan_rate: contract.planRate,
    impl_rate: contract.implRate,
    transport_cap: contract.transportCap,
    anexo1_ok: contract.anexo1Ok,
    anexo2_ok: contract.anexo2Ok,
    anexo3_ok: contract.anexo3Ok,
    updated_at: new Date().toISOString(),
  };
}

function mapTaskRow(t: SimpleTask, sortOrder: number) {
  return {
    id: t.id,
    text: t.text,
    done: t.done,
    category: t.category,
    created_at_date: t.createdAt,
    sort_order: sortOrder,
    updated_at: new Date().toISOString(),
  };
}

function mapNoteRow(n: QuickNote, sortOrder: number) {
  return {
    id: n.id,
    text: n.text,
    pinned: n.pinned,
    updated_at_date: n.updatedAt,
    sort_order: sortOrder,
    updated_at: new Date().toISOString(),
  };
}

function mapPaymentRow(p: PaymentEntry, sortOrder: number) {
  return {
    id: p.id,
    concept: p.concept,
    type: p.type,
    gross_amount: p.grossAmount,
    includes_iva: p.includesIva,
    net_amount: p.netAmount,
    rate: p.rate,
    commission: p.commission,
    payment_date: p.date,
    cutoff: p.cutoff,
    status: p.status,
    has_order: p.hasOrder,
    sort_order: sortOrder,
    updated_at: new Date().toISOString(),
  };
}

function mapTransportRow(t: TransportItem, sortOrder: number) {
  return {
    id: t.id,
    concept: t.concept,
    amount: t.amount,
    expense_date: t.date,
    sort_order: sortOrder,
    updated_at: new Date().toISOString(),
  };
}

function mapClientRow(c: SimpleClient, sortOrder: number) {
  return {
    id: c.id,
    name: c.name,
    note: c.note,
    active: c.active,
    steps_done: c.stepsDone,
    sort_order: sortOrder,
    updated_at: new Date().toISOString(),
  };
}

export async function fetchCloudState(): Promise<CloudStateSlice | null> {
  const [settingsRes, tasksRes, notesRes, paymentsRes, transportRes, clientsRes] =
    await Promise.all([
      supabase.from('vendix_settings').select('*').eq('id', 'default').maybeSingle(),
      supabase.from('vendix_tasks').select('*').order('sort_order', { ascending: false }),
      supabase.from('vendix_notes').select('*').order('sort_order', { ascending: false }),
      supabase.from('vendix_payments').select('*').order('sort_order', { ascending: false }),
      supabase.from('vendix_transport').select('*').order('sort_order', { ascending: false }),
      supabase.from('vendix_clients').select('*').order('sort_order', { ascending: false }),
    ]);

  const firstError =
    settingsRes.error ||
    tasksRes.error ||
    notesRes.error ||
    paymentsRes.error ||
    transportRes.error ||
    clientsRes.error;

  if (firstError) {
    throw firstError;
  }

  // Brand-new empty cloud database -> signal caller to seed it
  if (!settingsRes.data) {
    return null;
  }

  const s = settingsRes.data;
  const target: MonthlyTarget = {
    monthKey: s.month_key,
    title: s.target_title,
    metricLabel: s.target_metric_label,
    currentValue: Number(s.target_current_value) || 0,
    targetValue: Number(s.target_value) || 10,
    completed: Boolean(s.target_completed),
    completedAt: s.target_completed_at || undefined,
  };

  const contract: ContractConfig = {
    smmlv: Number(s.smmlv) || 1423500,
    capPercent: Number(s.cap_percent) || 90,
    planRate: Number(s.plan_rate) || 10,
    implRate: Number(s.impl_rate) || 25,
    transportCap: Number(s.transport_cap) || 50000,
    anexo1Ok: Boolean(s.anexo1_ok),
    anexo2Ok: Boolean(s.anexo2_ok),
    anexo3Ok: Boolean(s.anexo3_ok),
  };

  const tasks: SimpleTask[] = (tasksRes.data || []).map((r) => ({
    id: r.id,
    text: r.text,
    done: Boolean(r.done),
    category: r.category,
    createdAt: r.created_at_date,
  }));

  const notes: QuickNote[] = (notesRes.data || []).map((r) => ({
    id: r.id,
    text: r.text,
    pinned: Boolean(r.pinned),
    updatedAt: r.updated_at_date,
  }));

  const payments: PaymentEntry[] = (paymentsRes.data || []).map((r) => ({
    id: r.id,
    concept: r.concept,
    type: r.type,
    grossAmount: Number(r.gross_amount) || 0,
    includesIva: Boolean(r.includes_iva),
    netAmount: Number(r.net_amount) || 0,
    rate: Number(r.rate) || 0,
    commission: Number(r.commission) || 0,
    date: r.payment_date,
    cutoff: r.cutoff,
    status: r.status,
    hasOrder: Boolean(r.has_order),
  }));

  const transport: TransportItem[] = (transportRes.data || []).map((r) => ({
    id: r.id,
    concept: r.concept,
    amount: Number(r.amount) || 0,
    date: r.expense_date,
  }));

  const clients: SimpleClient[] = (clientsRes.data || []).map((r) => ({
    id: r.id,
    name: r.name,
    note: r.note || '',
    active: Boolean(r.active),
    stepsDone: Boolean(r.steps_done),
  }));

  return { target, contract, tasks, notes, payments, transport, clients };
}

async function syncCollection<T extends { id: string }>(
  table: string,
  prevItems: T[],
  nextItems: T[],
  mapper: (item: T, sortOrder: number) => Record<string, unknown>
) {
  const prevMap = new Map(prevItems.map((item, idx) => [item.id, { item, order: prevItems.length - idx }]));
  const nextIds = new Set(nextItems.map((i) => i.id));

  const deletedIds = prevItems.filter((i) => !nextIds.has(i.id)).map((i) => i.id);

  const upserts: Record<string, unknown>[] = [];
  nextItems.forEach((item, idx) => {
    const order = nextItems.length - idx;
    const prevEntry = prevMap.get(item.id);
    if (
      !prevEntry ||
      prevEntry.order !== order ||
      JSON.stringify(prevEntry.item) !== JSON.stringify(item)
    ) {
      upserts.push(mapper(item, order));
    }
  });

  if (upserts.length > 0) {
    const { error } = await supabase.from(table).upsert(upserts, { onConflict: 'id' });
    if (error) throw error;
  }

  if (deletedIds.length > 0) {
    const { error } = await supabase.from(table).delete().in('id', deletedIds);
    if (error) throw error;
  }
}

export async function pushFullStateToCloud(state: CloudStateSlice): Promise<void> {
  const { error: settingsErr } = await supabase
    .from('vendix_settings')
    .upsert(mapSettingsRow(state.target, state.contract), { onConflict: 'id' });
  if (settingsErr) throw settingsErr;

  await Promise.all([
    state.tasks.length > 0
      ? supabase
          .from('vendix_tasks')
          .upsert(
            state.tasks.map((t, i) => mapTaskRow(t, state.tasks.length - i)),
            { onConflict: 'id' }
          )
          .then(({ error }) => {
            if (error) throw error;
          })
      : Promise.resolve(),
    state.notes.length > 0
      ? supabase
          .from('vendix_notes')
          .upsert(
            state.notes.map((n, i) => mapNoteRow(n, state.notes.length - i)),
            { onConflict: 'id' }
          )
          .then(({ error }) => {
            if (error) throw error;
          })
      : Promise.resolve(),
    state.payments.length > 0
      ? supabase
          .from('vendix_payments')
          .upsert(
            state.payments.map((p, i) => mapPaymentRow(p, state.payments.length - i)),
            { onConflict: 'id' }
          )
          .then(({ error }) => {
            if (error) throw error;
          })
      : Promise.resolve(),
    state.transport.length > 0
      ? supabase
          .from('vendix_transport')
          .upsert(
            state.transport.map((t, i) => mapTransportRow(t, state.transport.length - i)),
            { onConflict: 'id' }
          )
          .then(({ error }) => {
            if (error) throw error;
          })
      : Promise.resolve(),
    state.clients.length > 0
      ? supabase
          .from('vendix_clients')
          .upsert(
            state.clients.map((c, i) => mapClientRow(c, state.clients.length - i)),
            { onConflict: 'id' }
          )
          .then(({ error }) => {
            if (error) throw error;
          })
      : Promise.resolve(),
  ]);
}

export async function syncDiffToCloud(
  prev: CloudStateSlice,
  next: CloudStateSlice
): Promise<void> {
  const ops: PromiseLike<unknown>[] = [];

  if (
    JSON.stringify(prev.target) !== JSON.stringify(next.target) ||
    JSON.stringify(prev.contract) !== JSON.stringify(next.contract)
  ) {
    ops.push(
      supabase
        .from('vendix_settings')
        .upsert(mapSettingsRow(next.target, next.contract), { onConflict: 'id' })
        .then(({ error }) => {
          if (error) throw error;
        })
    );
  }

  if (prev.tasks !== next.tasks) {
    ops.push(syncCollection('vendix_tasks', prev.tasks, next.tasks, mapTaskRow));
  }
  if (prev.notes !== next.notes) {
    ops.push(syncCollection('vendix_notes', prev.notes, next.notes, mapNoteRow));
  }
  if (prev.payments !== next.payments) {
    ops.push(syncCollection('vendix_payments', prev.payments, next.payments, mapPaymentRow));
  }
  if (prev.transport !== next.transport) {
    ops.push(syncCollection('vendix_transport', prev.transport, next.transport, mapTransportRow));
  }
  if (prev.clients !== next.clients) {
    ops.push(syncCollection('vendix_clients', prev.clients, next.clients, mapClientRow));
  }

  if (ops.length > 0) {
    await Promise.all(ops);
  }
}
