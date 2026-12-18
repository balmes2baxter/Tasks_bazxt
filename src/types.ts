export type TaskCategory = 'tarea' | 'meta' | 'autonomo' | 'manual';

export interface SimpleTask {
  id: string;
  text: string;
  done: boolean;
  category: TaskCategory;
  createdAt: string;
}

export interface MonthlyTarget {
  monthKey: string; // YYYY-MM
  title: string;
  metricLabel: string;
  currentValue: number;
  targetValue: number;
  completed: boolean;
  completedAt?: string;
}

export type PaymentType =
  | 'plan_nuevo'
  | 'renovacion'
  | 'implementacion_aparte'
  | 'incluida_en_plan';

export type PaymentStatus = 'pendiente' | 'causada' | 'pagada';

export interface PaymentEntry {
  id: string;
  concept: string; // Cliente o cualquier pago
  type: PaymentType;
  grossAmount: number;
  includesIva: boolean;
  netAmount: number; // Base sin IVA
  rate: number; // 10, 25, 0
  commission: number; // Tu ganancia calculada
  date: string; // YYYY-MM-DD
  cutoff: 'Q1' | 'Q2';
  status: PaymentStatus;
  hasOrder: boolean; // Orden de servicio Anexo 1
}

export interface TransportItem {
  id: string;
  concept: string;
  amount: number;
  date: string;
}

export interface SimpleClient {
  id: string;
  name: string;
  note: string;
  active: boolean;
  stepsDone: boolean; // Onboarding listo
}

export interface QuickNote {
  id: string;
  text: string;
  pinned: boolean;
  updatedAt: string;
}

export interface ContractConfig {
  smmlv: number;
  capPercent: number; // 90
  planRate: number; // 10
  implRate: number; // 25
  transportCap: number; // 50000
  anexo1Ok: boolean;
  anexo2Ok: boolean;
  anexo3Ok: boolean;
}

export interface NotificationConfig {
  whatsappPhone: string;
  callmebotApikey: string;
  autoWhatsappOnPayment: boolean;
  browserAlertsEnabled: boolean;
  dailyReminderTime: string; // "08:00"
  lastReminderDate?: string;
}

export type SimpleTab = 'hoy' | 'pagos' | 'clientes';

export interface AppState {
  version: number;
  theme: 'light' | 'dark';
  target: MonthlyTarget;
  tasks: SimpleTask[];
  notes: QuickNote[];
  payments: PaymentEntry[];
  transport: TransportItem[];
  clients: SimpleClient[];
  contract: ContractConfig;
  notifications: NotificationConfig;
}
