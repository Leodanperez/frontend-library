import { HttpClient } from '@angular/common/http';
import { DOCUMENT } from '@angular/common';
import { Service, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ToastService } from '../shared/ui/toast';
import { AuthStore } from './auth.store';
import { API_URL } from './config';
import { AppNotification, NotificationEvent, NotificationType } from './models';

const NOTIFICATION_TYPES: readonly NotificationType[] = [
  'LOAN_APPROVED',
  'LOAN_DUE_SOON',
  'LOAN_OVERDUE',
  'RESERVATION_READY',
  'RESERVATION_EXPIRED',
  'FINE_ISSUED',
  'GENERAL',
];

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

const isNotification = (value: unknown): value is AppNotification =>
  isRecord(value) &&
  typeof value['id'] === 'number' &&
  typeof value['type'] === 'string' &&
  NOTIFICATION_TYPES.includes(value['type'] as NotificationType) &&
  typeof value['title'] === 'string' &&
  typeof value['message'] === 'string' &&
  typeof value['read'] === 'boolean' &&
  typeof value['createdAt'] === 'string';

/** Convierte el texto de un evento SSE en un valor tipado, o `null` si no tiene la forma esperada. */
export function parseNotificationEvent(raw: string): NotificationEvent | null {
  try {
    const data: unknown = JSON.parse(raw);
    if (isRecord(data) && isNotification(data['notification']) && typeof data['unread'] === 'number') {
      return { notification: data['notification'], unread: data['unread'] };
    }
  } catch {
    /* JSON inválido: se ignora */
  }
  return null;
}

/** Cuenta de no leídas enviada por el servidor (`{ "unread": n }`). */
export function parseUnreadCount(raw: string): number | null {
  try {
    const data: unknown = JSON.parse(raw);
    return isRecord(data) && typeof data['unread'] === 'number' ? data['unread'] : null;
  } catch {
    return null;
  }
}

const textOf = (event: Event): string | null => {
  if (!(event instanceof MessageEvent)) return null;
  const data: unknown = event.data;
  return typeof data === 'string' ? data : null;
};

const MAX_RETRY_MS = 30_000;
const SAFETY_POLL_MS = 120_000;

/**
 * Notificaciones en tiempo real por SSE (`EventSource`). Mantiene el contador de no leídas
 * y avisa cuando llega una notificación nueva.
 *
 * - Si la conexión se cae, reconecta con espera creciente. Antes de reintentar renueva el token de acceso,
 *   porque `EventSource` no pasa por el interceptor HTTP y no puede hacerlo solo.
 * - Cada reconexión vuelve a consultar el contador, así no se pierden avisos ocurridos mientras estuvo caída.
 * - Una consulta periódica cada 2 minutos actúa como respaldo si algún proxy corta las conexiones largas.
 */
@Service()
export class NotificationStream {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthStore);
  private readonly toast = inject(ToastService);
  private readonly base = inject(API_URL);
  private readonly window = inject(DOCUMENT).defaultView;

  /** Notificaciones sin leer del usuario. */
  readonly unread = signal(0);
  /** Se incrementa con cada notificación nueva; permite a las pantallas reaccionar y recargar su lista. */
  readonly arrivals = signal(0);
  readonly connected = signal(false);

  private source: EventSource | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private pollTimer: ReturnType<typeof setInterval> | undefined;
  private attempts = 0;
  private active = false;

  connect(): void {
    if (this.active) return;
    this.active = true;
    void this.refreshUnread();
    this.open();
    this.pollTimer = setInterval(() => void this.refreshUnread(), SAFETY_POLL_MS);
  }

  disconnect(): void {
    this.active = false;
    clearTimeout(this.retryTimer);
    clearInterval(this.pollTimer);
    this.source?.close();
    this.source = null;
    this.attempts = 0;
    this.connected.set(false);
    this.unread.set(0);
  }

  /** Consulta el contador al servidor (al conectar, al reconectar y como respaldo). */
  async refreshUnread(): Promise<void> {
    try {
      const body = await firstValueFrom(this.http.get<unknown>(`${this.base}/notifications/my/unread-count`));
      if (isRecord(body) && typeof body['unread'] === 'number') this.unread.set(body['unread']);
    } catch {
      /* sin red o sesión vencida: el interceptor ya gestiona la redirección */
    }
  }

  private open(): void {
    const Source = this.window?.EventSource;
    if (!Source) return;

    const source = new Source(`${this.base}/notifications/stream`, { withCredentials: true });
    this.source = source;

    source.addEventListener('ready', () => {
      this.attempts = 0;
      this.connected.set(true);
      void this.refreshUnread();
    });

    source.addEventListener('notification', (event) => {
      const payload = parseNotificationEvent(textOf(event) ?? '');
      if (!payload) return;
      this.unread.set(payload.unread);
      this.arrivals.update((n) => n + 1);
      this.toast.info(`${payload.notification.title}: ${payload.notification.message}`);
    });

    source.addEventListener('unread', (event) => {
      const count = parseUnreadCount(textOf(event) ?? '');
      if (count !== null) this.unread.set(count);
    });

    source.onerror = () => this.onError(source);
  }

  private onError(failed: EventSource): void {
    failed.close();
    if (this.source === failed) this.source = null;
    this.connected.set(false);
    if (!this.active) return;

    const delay = Math.min(MAX_RETRY_MS, 1000 * 2 ** this.attempts);
    this.attempts += 1;
    clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => void this.reconnect(), delay);
  }

  private async reconnect(): Promise<void> {
    if (!this.active) return;
    // El token de acceso puede haber vencido mientras la conexión estuvo abierta.
    const renewed = await this.auth.refresh();
    if (!this.active) return;
    if (!renewed) {
      // Sin sesión válida: una llamada normal dispara el cierre de sesión y la redirección al login.
      void this.refreshUnread();
      return;
    }
    this.open();
  }
}
