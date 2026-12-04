import { HttpErrorResponse } from '@angular/common/http';
import { Signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { debounceTime } from 'rxjs';

/** Versión de una señal que se actualiza tras `ms` milisegundos sin cambios (útil para búsquedas). */
export function debounced<T>(source: Signal<T>, ms = 300): Signal<T> {
  return toSignal(toObservable(source).pipe(debounceTime(ms)), { initialValue: source() });
}

/** Convierte cualquier error de la API en un mensaje legible para el usuario. */
export function errorMessage(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) return 'No se pudo conectar con el servidor. Verifica tu conexión.';
    const body: unknown = err.error;
    if (body && typeof body === 'object') {
      const record = body as Record<string, unknown>;
      const single = record['error'] ?? record['message'];
      if (typeof single === 'string' && single.trim()) return single;
      const values = Object.values(record).filter((v): v is string => typeof v === 'string');
      if (values.length) return values.join(' · ');
    }
    switch (err.status) {
      case 401:
        return 'Tu sesión expiró. Inicia sesión nuevamente.';
      case 403:
        return 'No tienes permisos para realizar esta acción.';
      case 404:
        return 'No se encontró el recurso solicitado.';
      case 423:
        return 'La cuenta está bloqueada temporalmente por demasiados intentos fallidos.';
      default:
        return 'El servidor no pudo procesar la solicitud.';
    }
  }
  return 'Ocurrió un error inesperado.';
}

const pad = (n: number): string => String(n).padStart(2, '0');

/** Fecha local `YYYY-MM-DD`, sumando `days` días a hoy. */
export function dateInDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** `YYYY-MM-DD` → `YYYY-MM-DDT23:59:59` (formato que espera la API para vencimientos). */
export function endOfDay(date: string): string {
  return `${date}T23:59:59`;
}

/** Convierte el valor de un `<select>` (texto) en id numérico, o `null` si está vacío. */
export function toId(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** Texto vacío → `null`, para no enviar cadenas vacías a la API. */
export function emptyToNull(value: string | null | undefined): string | null {
  const v = value?.trim();
  return v ? v : null;
}
