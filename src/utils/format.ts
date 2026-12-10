import { ClientStage, Pillar, ServiceOrderType, TutorialStep } from '../types';

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function currentMonthKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function formatCOP(value: number): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(Math.round(value || 0));
}

export function formatShortDate(iso: string): string {
  if (!iso) return '';
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const monthIdx = Math.max(0, Math.min(11, Number(parts[1]) - 1));
  return `${Number(parts[2])} ${months[monthIdx]}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-');
  const months = [
    'Enero',
    'Febrero',
    'Marzo',
    'Abril',
    'Mayo',
    'Junio',
    'Julio',
    'Agosto',
    'Septiembre',
    'Octubre',
    'Noviembre',
    'Diciembre',
  ];
  const idx = Math.max(0, Math.min(11, Number(m) - 1));
  return `${months[idx]} ${y}`;
}

export function addBusinessDays(isoDate: string, businessDays: number): string {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  let added = 0;
  while (added < businessDays) {
    date.setDate(date.getDate() + 1);
    const day = date.getDay();
    if (day !== 0 && day !== 6) {
      added += 1;
    }
  }
  const ny = date.getFullYear();
  const nm = String(date.getMonth() + 1).padStart(2, '0');
  const nd = String(date.getDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

export function computeCommission(
  type: ServiceOrderType,
  netAmount: number,
  planRate = 10,
  implRate = 25
): number {
  if (type === 'incluida_en_plan') return 0;
  if (type === 'implementacion_aparte') return Math.round((netAmount * implRate) / 100);
  return Math.round((netAmount * planRate) / 100);
}

export const PILLAR_META: Record<
  Pillar,
  { label: string; short: string; badge: string; dot: string }
> = {
  autoservicio: {
    label: 'Autoservicio',
    short: 'Autoservicio',
    badge: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
    dot: 'bg-emerald-500',
  },
  implementadores: {
    label: 'Implementadores / Referidos',
    short: 'Implementadores',
    badge: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/25',
    dot: 'bg-indigo-500',
  },
  marketing: {
    label: 'Marketing / Redes',
    short: 'Marketing',
    badge: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25',
    dot: 'bg-amber-500',
  },
  cuentas: {
    label: 'Cuentas Clave / Contratos',
    short: 'Cuentas Clave',
    badge: 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25',
    dot: 'bg-sky-500',
  },
  general: {
    label: 'General',
    short: 'General',
    badge: 'bg-slate-500/12 text-slate-700 dark:text-slate-300 border-slate-500/25',
    dot: 'bg-slate-400',
  },
};

export const STAGE_META: Record<ClientStage, { label: string; color: string }> = {
  prospecto: {
    label: 'Prospecto',
    color: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
  demo_autoservicio: {
    label: 'Demo / Autoservicio',
    color: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  },
  implementacion: {
    label: 'Implementación',
    color: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-300',
  },
  activo_pagado: {
    label: 'Activo / Pagado',
    color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
  },
};

export const ONBOARDING_STEPS_META: {
  key: keyof import('../types').OnboardingSteps;
  label: string;
  short: string;
}[] = [
  { key: 'cuenta', label: 'Cuenta y configuración inicial', short: 'Cuenta' },
  { key: 'productos', label: 'Productos / Insumos y multitarifas', short: 'Productos' },
  { key: 'cajaHardware', label: 'Caja registradora y hardware', short: 'Caja' },
  { key: 'despachosRemisiones', label: 'Despachos, rutas y remisiones', short: 'Despachos' },
  { key: 'analiticas', label: 'Analíticas y control diario', short: 'Analíticas' },
];

export const TUTORIAL_STEP_LABELS: Record<TutorialStep, string> = {
  cuenta: 'Cuenta',
  productos: 'Productos',
  cajaHardware: 'Caja / Hardware',
  despachosRemisiones: 'Despachos / Rutas',
  analiticas: 'Analíticas',
  redes: 'Redes / Atracción',
};

export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
