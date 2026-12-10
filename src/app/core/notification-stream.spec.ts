import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ToastService } from '../shared/ui/toast';
import { NotificationStream, parseNotificationEvent, parseUnreadCount } from './notification-stream';

/** `EventSource` simulado: permite emitir eventos y fallos como lo haría el servidor. */
class FakeEventSource {
  static instances: FakeEventSource[] = [];

  onerror: (() => void) | null = null;
  closed = false;
  private readonly listeners = new Map<string, ((event: Event) => void)[]>();

  constructor(
    readonly url: string,
    readonly init?: EventSourceInit,
  ) {
    FakeEventSource.instances.push(this);
  }

  addEventListener(name: string, listener: (event: Event) => void): void {
    this.listeners.set(name, [...(this.listeners.get(name) ?? []), listener]);
  }

  close(): void {
    this.closed = true;
  }

  emit(name: string, data: string): void {
    for (const listener of this.listeners.get(name) ?? []) listener(new MessageEvent(name, { data }));
  }

  fail(): void {
    this.onerror?.();
  }
}

const sample = (unread: number, title = 'Préstamo aprobado') =>
  JSON.stringify({
    notification: { id: 7, type: 'LOAN_APPROVED', title, message: 'Ya puedes retirarlo', read: false, createdAt: '2027-01-10T12:00:00Z' },
    unread,
  });

describe('NotificationStream', () => {
  let stream: NotificationStream;
  let http: HttpTestingController;
  let toast: ToastService;
  const original = (window as unknown as { EventSource?: unknown }).EventSource;

  const countRequest = () => http.expectOne((r) => r.method === 'GET' && r.url.endsWith('/notifications/my/unread-count'));
  const latest = () => FakeEventSource.instances[FakeEventSource.instances.length - 1];
  /** Responde la consulta del contador y deja pasar las microtareas que lo asignan. */
  const answerCount = async (unread: number): Promise<void> => {
    countRequest().flush({ unread });
    await Promise.resolve();
    await Promise.resolve();
  };

  beforeEach(() => {
    FakeEventSource.instances = [];
    Object.defineProperty(window, 'EventSource', { value: FakeEventSource, configurable: true, writable: true });
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    stream = TestBed.inject(NotificationStream);
    http = TestBed.inject(HttpTestingController);
    toast = TestBed.inject(ToastService);
  });

  afterEach(() => {
    stream.disconnect();
    vi.useRealTimers();
    Object.defineProperty(window, 'EventSource', { value: original, configurable: true, writable: true });
  });

  it('al conectar abre el flujo con las cookies de sesión y consulta el contador', async () => {
    stream.connect();

    expect(FakeEventSource.instances).toHaveLength(1);
    expect(latest().url).toMatch(/\/notifications\/stream$/);
    expect(latest().init?.withCredentials).toBe(true);

    countRequest().flush({ unread: 2 });
    await Promise.resolve();
    expect(stream.unread()).toBe(2);
  });

  it('conectar dos veces no abre dos conexiones', () => {
    stream.connect();
    stream.connect();
    countRequest().flush({ unread: 0 });
    expect(FakeEventSource.instances).toHaveLength(1);
  });

  it('una notificación nueva actualiza el contador, avisa a las pantallas y muestra un aviso', () => {
    stream.connect();
    countRequest().flush({ unread: 0 });

    latest().emit('notification', sample(4));

    expect(stream.unread()).toBe(4);
    expect(stream.arrivals()).toBe(1);
    expect(toast.toasts()[0].message).toContain('Préstamo aprobado');
  });

  it('ignora eventos con formato inesperado', async () => {
    stream.connect();
    await answerCount(1);

    latest().emit('notification', '{"notification": {"id": "no-es-número"}, "unread": 9}');
    latest().emit('notification', 'esto no es json');
    latest().emit('unread', '{"unread": "tampoco"}');

    expect(stream.unread()).toBe(1);
    expect(stream.arrivals()).toBe(0);
    expect(toast.toasts()).toHaveLength(0);
  });

  it('el evento "unread" actualiza el contador sin mostrar aviso (p. ej. leídas en otra pestaña)', () => {
    stream.connect();
    countRequest().flush({ unread: 5 });

    latest().emit('unread', '{"unread": 0}');

    expect(stream.unread()).toBe(0);
    expect(stream.arrivals()).toBe(0);
    expect(toast.toasts()).toHaveLength(0);
  });

  it('al estar listo el flujo vuelve a consultar el contador para no perder avisos', () => {
    stream.connect();
    countRequest().flush({ unread: 0 });

    latest().emit('ready', 'ok');

    expect(stream.connected()).toBe(true);
    countRequest().flush({ unread: 3 });
  });

  it('si la conexión se cae renueva el token y reconecta', async () => {
    vi.useFakeTimers();
    stream.connect();
    countRequest().flush({ unread: 0 });
    const first = latest();

    first.fail();
    expect(first.closed).toBe(true);
    expect(stream.connected()).toBe(false);

    await vi.advanceTimersByTimeAsync(1000);
    http.expectOne((r) => r.method === 'POST' && r.url.endsWith('/auth/refresh-token')).flush({});
    await vi.advanceTimersByTimeAsync(0);

    expect(FakeEventSource.instances).toHaveLength(2);
    expect(latest()).not.toBe(first);
  });

  it('si no se puede renovar la sesión no reabre el flujo', async () => {
    vi.useFakeTimers();
    stream.connect();
    countRequest().flush({ unread: 0 });

    latest().fail();
    await vi.advanceTimersByTimeAsync(1000);
    http.expectOne((r) => r.url.endsWith('/auth/refresh-token')).flush({}, { status: 401, statusText: 'Unauthorized' });
    await vi.advanceTimersByTimeAsync(0);

    expect(FakeEventSource.instances).toHaveLength(1);
  });

  it('la espera entre reintentos crece con cada fallo', async () => {
    vi.useFakeTimers();
    stream.connect();
    countRequest().flush({ unread: 0 });

    latest().fail();
    await vi.advanceTimersByTimeAsync(999);
    http.expectNone((r) => r.url.endsWith('/auth/refresh-token'));
    await vi.advanceTimersByTimeAsync(1);
    http.expectOne((r) => r.url.endsWith('/auth/refresh-token')).flush({});
    await vi.advanceTimersByTimeAsync(0);

    latest().fail();
    await vi.advanceTimersByTimeAsync(1999);
    http.expectNone((r) => r.url.endsWith('/auth/refresh-token'));
    await vi.advanceTimersByTimeAsync(1);
    http.expectOne((r) => r.url.endsWith('/auth/refresh-token')).flush({});
  });

  it('al desconectar cierra el flujo, limpia el contador y no reconecta', async () => {
    vi.useFakeTimers();
    stream.connect();
    await answerCount(6);
    const source = latest();

    stream.disconnect();
    source.fail();
    await vi.advanceTimersByTimeAsync(60_000);

    expect(source.closed).toBe(true);
    expect(stream.unread()).toBe(0);
    expect(FakeEventSource.instances).toHaveLength(1);
    http.expectNone((r) => r.url.endsWith('/auth/refresh-token'));
  });

  it('sin soporte de EventSource solo mantiene el contador por consulta', () => {
    Object.defineProperty(window, 'EventSource', { value: undefined, configurable: true, writable: true });

    stream.connect();
    countRequest().flush({ unread: 2 });

    expect(FakeEventSource.instances).toHaveLength(0);
  });
});

describe('lectura segura de eventos', () => {
  it('acepta un evento válido', () => {
    expect(parseNotificationEvent(sample(2))).toMatchObject({ unread: 2, notification: { id: 7, title: 'Préstamo aprobado', read: false } });
  });

  it('rechaza un tipo de notificación desconocido', () => {
    const raw = JSON.stringify({
      notification: { id: 1, type: 'OTRO', title: 't', message: 'm', read: false, createdAt: 'x' },
      unread: 1,
    });
    expect(parseNotificationEvent(raw)).toBeNull();
  });

  it('rechaza JSON roto o incompleto', () => {
    expect(parseNotificationEvent('{')).toBeNull();
    expect(parseNotificationEvent('{"unread": 1}')).toBeNull();
    expect(parseNotificationEvent('null')).toBeNull();
  });

  it('lee el contador de no leídas', () => {
    expect(parseUnreadCount('{"unread": 4}')).toBe(4);
    expect(parseUnreadCount('{"unread": "4"}')).toBeNull();
    expect(parseUnreadCount('basura')).toBeNull();
  });
});
