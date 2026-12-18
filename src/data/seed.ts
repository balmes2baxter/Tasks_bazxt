import { AppState } from '../types';
import { currentMonthKey, todayISO } from '../utils/format';

export function createInitialState(): AppState {
  const today = todayISO();
  const monthKey = currentMonthKey();

  return {
    version: 2,
    theme: 'light',
    target: {
      monthKey,
      title: 'Llegar al tope mensual y activar clientes autónomos Vendix',
      metricLabel: 'Cierres / metas cumplidas',
      currentValue: 4,
      targetValue: 10,
      completed: false,
    },
    tasks: [
      {
        id: 't_1',
        text: 'Subir y enlazar tutoriales base (Caja, Despachos, Analíticas) en YouTube + Vendix',
        done: false,
        category: 'autonomo',
        createdAt: today,
      },
      {
        id: 't_2',
        text: 'Validar prórroga Anexo 2 y completar firma Anexo 3 con QUICKSS S.A.S.',
        done: false,
        category: 'meta',
        createdAt: today,
      },
      {
        id: 't_3',
        text: 'Cerrar seguimiento de Licores Kai Kai (2 locales) y verificar si es impl. aparte (25%)',
        done: false,
        category: 'tarea',
        createdAt: today,
      },
      {
        id: 't_4',
        text: 'Publicar lote de contenido en redes con enlace de autoservicio',
        done: false,
        category: 'autonomo',
        createdAt: today,
      },
    ],
    notes: [
      {
        id: 'n_1',
        text: 'Contrato QUICKSS: 10% neto cierre/renovación · 25% neto implementación aparte · Incluida en plan = $0 · Causa a los 5 días hábiles · Tope mes: 90% de 1 SMMLV · Transporte: hasta $50.000/mes con soportes.',
        pinned: true,
        updatedAt: today,
      },
      {
        id: 'n_2',
        text: 'Antes de agendar capacitación 1 a 1, enviar primero el tutorial de autoservicio.',
        pinned: false,
        updatedAt: today,
      },
    ],
    payments: [],
    transport: [],
    clients: [
      { id: 'c_1', name: 'Licores Kai Kai (2 locales)', note: 'Implementación en dos locales', active: false, stepsDone: false },
      { id: 'c_2', name: 'Comercializadora PR', note: 'Seguimiento operativo', active: false, stepsDone: false },
      { id: 'c_3', name: 'Bombón / Bun Bun', note: 'Cliente activo / posible referidor', active: true, stepsDone: true },
      { id: 'c_4', name: 'Omeiro Restaurante', note: 'Enviar videos de autoservicio', active: false, stepsDone: false },
      { id: 'c_5', name: 'Pizzería Bambino', note: 'Operando en Vendix', active: true, stepsDone: true },
      { id: 'c_6', name: 'Homeyou Pizza', note: 'Demo / autoservicio', active: false, stepsDone: false },
      { id: 'c_7', name: 'Oria Boutique', note: 'Configuración de catálogo y caja', active: false, stepsDone: false },
      { id: 'c_8', name: "Risso's", note: 'Cuenta activa', active: true, stepsDone: true },
      { id: 'c_9', name: 'Cava 11', note: 'Multitarifas y caja', active: false, stepsDone: false },
      { id: 'c_10', name: 'Mundo de Risos', note: 'Prospecto inicial', active: false, stepsDone: false },
      { id: 'c_11', name: 'Alecum', note: 'Revisar despachos y remisiones', active: true, stepsDone: true },
    ],
    contract: {
      smmlv: 1423500,
      capPercent: 90,
      planRate: 10,
      implRate: 25,
      transportCap: 50000,
      anexo1Ok: false,
      anexo2Ok: false,
      anexo3Ok: false,
    },
    notifications: {
      whatsappPhone: '',
      callmebotApikey: '',
      autoWhatsappOnPayment: true,
      browserAlertsEnabled: false,
      dailyReminderTime: '08:00',
    },
  };
}
