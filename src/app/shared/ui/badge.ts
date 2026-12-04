import { Component, computed, input } from '@angular/core';

export type Tone = 'slate' | 'green' | 'red' | 'amber' | 'blue' | 'indigo' | 'purple';

const TONES: Record<Tone, string> = {
  slate: 'bg-surface-container-high text-on-surface',
  green: 'bg-emerald-100 text-emerald-900',
  red: 'bg-error-container text-status-danger',
  amber: 'bg-amber-100 text-amber-900',
  blue: 'bg-sky-100 text-sky-900',
  indigo: 'bg-primary-fixed text-primary-ink',
  purple: 'bg-purple-100 text-purple-900',
};

/** Etiqueta de estado. El color nunca es la única señal: siempre lleva texto. */
@Component({
  selector: 'app-badge',
  host: { class: 'inline-flex' },
  template: `<span class="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wide whitespace-nowrap uppercase" [class]="classes()"><ng-content /></span>`,
})
export class Badge {
  readonly tone = input<Tone>('slate');
  protected readonly classes = computed(() => TONES[this.tone()]);
}

const STATUS_TONES: Record<string, Tone> = {
  // Préstamos
  REQUESTED: 'blue',
  PENDING: 'amber',
  OVERDUE: 'red',
  RETURNED: 'green',
  CANCELLED: 'slate',
  LOST: 'red',
  // Ejemplares
  AVAILABLE: 'green',
  LOANED: 'amber',
  RESERVED: 'purple',
  DAMAGED: 'red',
  // Multas
  PAID: 'green',
  WAIVED: 'slate',
  // Reservas
  WAITING: 'blue',
  READY: 'green',
  FULFILLED: 'green',
  EXPIRED: 'slate',
};

/** Tono de color según el código de estado que devuelve la API. */
export function statusTone(code: string): Tone {
  if (code === 'PENDING') return 'amber';
  return STATUS_TONES[code] ?? 'slate';
}
