import React, { useState } from 'react';
import {
  Bell,
  Check,
  ExternalLink,
  MessageCircle,
  Send,
  Smartphone,
  X,
} from 'lucide-react';
import { AppState } from '../types';
import {
  buildDailySummaryMessage,
  normalizePhone,
  openWhatsAppChat,
  PRODUCTION_APP_URL,
  requestPhoneNotifications,
  sendCallMeBotAutoWhatsApp,
  triggerLocalPhoneNotification,
} from '../utils/notifications';

interface NotificationsModalProps {
  open: boolean;
  onClose: () => void;
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  onToast: (msg: string) => void;
}

export function NotificationsModal({
  open,
  onClose,
  state,
  setState,
  onToast,
}: NotificationsModalProps) {
  const [sendingAuto, setSendingAuto] = useState(false);

  if (!open) return null;

  const cfg = state.notifications;

  const updateCfg = (patch: Partial<typeof cfg>) => {
    setState((prev) => ({
      ...prev,
      notifications: { ...prev.notifications, ...patch },
    }));
  };

  const handleSendManualWhatsApp = () => {
    const msg = buildDailySummaryMessage(state);
    openWhatsAppChat(cfg.whatsappPhone, msg);
    onToast('Abriendo tu WhatsApp con el resumen');
  };

  const handleTestAutoWhatsApp = async () => {
    if (!normalizePhone(cfg.whatsappPhone) || !cfg.callmebotApikey.trim()) {
      onToast('Ingresa tu número con indicativo (ej. 57...) y tu API Key');
      return;
    }
    setSendingAuto(true);
    const ok = await sendCallMeBotAutoWhatsApp(
      cfg.whatsappPhone,
      cfg.callmebotApikey,
      buildDailySummaryMessage(state)
    );
    setSendingAuto(false);
    onToast(
      ok
        ? 'WhatsApp automático enviado — revisa tu teléfono'
        : 'No se pudo contactar a CallMeBot'
    );
  };

  const handleEnableBrowserNotif = async () => {
    const perm = await requestPhoneNotifications();
    if (perm === 'unsupported') {
      onToast('Este navegador no soporta notificaciones nativas');
      return;
    }
    if (perm === 'granted') {
      updateCfg({ browserAlertsEnabled: true });
      await triggerLocalPhoneNotification(
        'Vendix Focus activado',
        'Recibirás tus recordatorios aquí en tu teléfono.'
      );
      onToast('Notificaciones del teléfono activadas');
    } else {
      onToast('Permiso de notificaciones bloqueado en el navegador');
    }
  };

  const handleTestBrowserNotif = async () => {
    const pending = state.tasks.filter((t) => !t.done).length;
    const ok = await triggerLocalPhoneNotification(
      'Vendix Focus · Pendientes hoy',
      pending > 0
        ? `Tienes ${pending} tareas pendientes. Toca para dictar o tachar.`
        : 'Todo al día. Toca para dictar tu plan de hoy por voz.'
    );
    if (!ok) {
      await handleEnableBrowserNotif();
    } else {
      onToast('Notificación enviada al dispositivo');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl max-h-[90vh] overflow-y-auto"
      >
        {/* Header */}
        <div className="sticky top-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Notificaciones al teléfono y WhatsApp
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Link producción: {PRODUCTION_APP_URL.replace('https://', '')}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Section 1: WhatsApp Directo */}
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
              <MessageCircle className="w-4 h-4 text-emerald-500" />
              1. Tu WhatsApp (resumen en 1 toque)
            </div>
            <div>
              <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block mb-1">
                Tu número con indicativo de país (ej: 573001234567)
              </label>
              <input
                type="tel"
                value={cfg.whatsappPhone}
                onChange={(e) => updateCfg({ whatsappPhone: e.target.value })}
                placeholder="573001234567"
                className="w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>
            <button
              type="button"
              onClick={handleSendManualWhatsApp}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs py-2.5 px-3 transition cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              Enviar mi resumen de hoy a WhatsApp ahora
            </button>
          </div>

          {/* Section 2: WhatsApp Automático (CallMeBot gratis) */}
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                2. WhatsApp automático (CallMeBot gratis)
              </div>
              <a
                href="https://wa.me/34644719838?text=I%20allow%20callmebot%20to%20send%20me%20messages"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
              >
                Activar gratis (20s)
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Toca <strong>Activar gratis</strong>, envía el mensaje a CallMeBot en WhatsApp y pega aquí la <strong>API Key</strong> que te responde al instante.
            </p>
            <input
              type="text"
              value={cfg.callmebotApikey}
              onChange={(e) => updateCfg({ callmebotApikey: e.target.value })}
              placeholder="Tu API Key de CallMeBot (ej: 1234567)"
              className="w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none"
            />

            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={cfg.autoWhatsappOnPayment}
                onChange={(e) => updateCfg({ autoWhatsappOnPayment: e.target.checked })}
                className="accent-emerald-500"
              />
              Mandarme WhatsApp automático cuando registre un pago (%)
            </label>

            <button
              type="button"
              disabled={sendingAuto}
              onClick={handleTestAutoWhatsApp}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 dark:bg-emerald-500 hover:bg-slate-800 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-semibold text-xs py-2.5 px-3 transition cursor-pointer disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              {sendingAuto ? 'Enviando…' : 'Probar WhatsApp automático ahora'}
            </button>
          </div>

          {/* Section 3: Notificaciones Nativas del Teléfono */}
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
              <Smartphone className="w-4 h-4 text-emerald-500" />
              3. Notificaciones nativas del celular (PWA)
            </div>

            <div className="flex items-center justify-between gap-3">
              <label className="text-xs text-slate-600 dark:text-slate-300">
                Hora recordatorio diario:
              </label>
              <input
                type="time"
                value={cfg.dailyReminderTime}
                onChange={(e) => updateCfg({ dailyReminderTime: e.target.value })}
                className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold text-slate-900 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleEnableBrowserNotif}
                className="rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs py-2 px-3 cursor-pointer"
              >
                {cfg.browserAlertsEnabled ? 'Activadas ✓' : 'Activar alertas'}
              </button>
              <button
                type="button"
                onClick={handleTestBrowserNotif}
                className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs py-2 px-3 cursor-pointer"
              >
                Probar alerta
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
