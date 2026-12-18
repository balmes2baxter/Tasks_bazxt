import { AppState } from '../types';
import { formatCOP } from './format';

export const PRODUCTION_APP_URL = 'https://balmes2baxter.github.io/Tasks_bazxt/';

export function normalizePhone(raw: string): string {
  return (raw || '').replace(/[^\d]/g, '');
}

export function buildDailySummaryMessage(state: AppState): string {
  const pending = state.tasks.filter((t) => !t.done);
  const earned = state.payments.reduce((acc, p) => acc + p.commission, 0);
  const cap = Math.round((state.contract.smmlv * state.contract.capPercent) / 100);
  const lines = pending.slice(0, 8).map((t) => `• ${t.text}`);

  return [
    '☀️ *Vendix Focus · Resumen de hoy*',
    '',
    `🎯 *Target:* ${state.target.title} (${state.target.currentValue}/${state.target.targetValue}${state.target.completed ? ' ✅' : ''})`,
    `💵 *Comisiones mes:* ${formatCOP(earned)} / ${formatCOP(cap)}`,
    '',
    `📋 *Pendientes (${pending.length}):*`,
    lines.length ? lines.join('\n') : '• Todo tachado por hoy 🎉',
    '',
    `🎙️ Abrir y dictar hoy: ${PRODUCTION_APP_URL}`,
  ].join('\n');
}

export function openWhatsAppChat(phoneRaw: string, text: string): void {
  const phone = normalizePhone(phoneRaw);
  const base = phone ? `https://wa.me/${phone}` : 'https://wa.me/';
  const url = `${base}?text=${encodeURIComponent(text)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

export async function sendCallMeBotAutoWhatsApp(
  phoneRaw: string,
  apikeyRaw: string,
  text: string
): Promise<boolean> {
  const phone = normalizePhone(phoneRaw);
  const apikey = (apikeyRaw || '').trim();
  if (!phone || !apikey) return false;

  const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(phone)}&text=${encodeURIComponent(text)}&apikey=${encodeURIComponent(apikey)}`;
  try {
    await fetch(url, { mode: 'no-cors' });
    return true;
  } catch {
    return false;
  }
}

export async function requestPhoneNotifications(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') return 'granted';
  return Notification.requestPermission();
}

export async function triggerLocalPhoneNotification(
  title: string,
  body: string
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: './icon-192.png',
          badge: './icon-192.png',
          tag: 'vendix-focus-reminder',
        });
        return true;
      }
    }
    new Notification(title, { body, icon: './icon-192.png' });
    return true;
  } catch {
    return false;
  }
}
