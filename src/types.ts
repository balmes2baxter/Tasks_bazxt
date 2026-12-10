export type Pillar =
  | 'autoservicio'
  | 'implementadores'
  | 'marketing'
  | 'cuentas'
  | 'general';

export type WorkMode = 'autonomo' | 'manual';

export type Priority = 'alta' | 'media' | 'baja';

export interface Task {
  id: string;
  title: string;
  done: boolean;
  pillar: Pillar;
  workMode: WorkMode;
  priority: Priority;
  date: string; // YYYY-MM-DD
  note?: string;
  createdAt: string;
}

export interface DailyLog {
  id: string;
  date: string;
  ayer: string;
  hoy: string;
  bloqueante: string;
  autonomoPercent: number;
  createdAt: string;
}

export interface CheckItem {
  id: string;
  text: string;
  done: boolean;
}

export interface MonthlyGoal {
  monthKey: string; // YYYY-MM
  title: string;
  description: string;
  metricLabel: string;
  currentValue: number;
  targetValue: number;
  milestones: CheckItem[];
}

export interface Goal {
  id: string;
  title: string;
  description: string;
  pillar: Pillar;
  horizon: 'mensual' | 'semanal' | 'estrategico';
  deadline?: string;
  checks: CheckItem[];
}

export type ClientStage =
  | 'prospecto'
  | 'demo_autoservicio'
  | 'implementacion'
  | 'activo_pagado';

export type ClientChannel =
  | 'autoservicio'
  | 'implementacion_paga'
  | 'plan_directo'
  | 'referido_implementador';

export interface OnboardingSteps {
  cuenta: boolean;
  productos: boolean;
  cajaHardware: boolean;
  despachosRemisiones: boolean;
  analiticas: boolean;
}

export interface Client {
  id: string;
  name: string;
  locations: number;
  stage: ClientStage;
  channel: ClientChannel;
  implementerName: string;
  planValueNet: number;
  implementationFeeNet: number;
  hasServiceOrder: boolean;
  serviceOrderRef: string;
  notes: string;
  escalationNote: string;
  onboarding: OnboardingSteps;
  updatedAt: string;
}

export type TutorialStep = keyof OnboardingSteps | 'redes';
export type TutorialStatus = 'pendiente' | 'grabado' | 'editado' | 'publicado';

export interface Tutorial {
  id: string;
  title: string;
  step: TutorialStep;
  status: TutorialStatus;
  youtubeUrl: string;
  vendixUrl: string;
}

export type ServiceOrderType =
  | 'plan_nuevo'
  | 'renovacion'
  | 'implementacion_aparte'
  | 'incluida_en_plan';

export type ServiceOrderStatus = 'en_retracto' | 'causada' | 'liquidada';

export interface ServiceOrder {
  id: string;
  code: string;
  clientName: string;
  type: ServiceOrderType;
  netAmount: number;
  closeDate: string; // YYYY-MM-DD
  cutoff: 'Q1' | 'Q2';
  status: ServiceOrderStatus;
  notes: string;
}

export interface TransportExpense {
  id: string;
  date: string;
  concept: string;
  amount: number;
  hasReceipt: boolean;
}

export interface QuickssConfig {
  smmlv: number;
  capPercentage: number; // 90
  planCommissionRate: number; // 10
  implementationCommissionRate: number; // 25
  transportCap: number; // 50000
  anexo1Checked: boolean;
  anexo2Checked: boolean;
  anexo2Note: string;
  anexo3Signed: boolean;
}

export type NoteTag = 'Operación' | 'Comercial' | 'Ideas' | 'Acuerdos';

export interface Note {
  id: string;
  title: string;
  content: string;
  tag: NoteTag;
  pinned: boolean;
  updatedAt: string;
}

export type TabKey = 'hoy' | 'metas' | 'clientes' | 'comisiones' | 'notas';

export interface AppState {
  version: number;
  theme: 'light' | 'dark';
  tasks: Task[];
  dailyLogs: DailyLog[];
  monthlyGoal: MonthlyGoal;
  goals: Goal[];
  clients: Client[];
  tutorials: Tutorial[];
  serviceOrders: ServiceOrder[];
  transportExpenses: TransportExpense[];
  quickss: QuickssConfig;
  notes: Note[];
}
