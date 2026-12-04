import { Component, ElementRef, Service, effect, inject, signal, viewChild } from '@angular/core';
import { Icon } from './icon';

export type ToastKind = 'success' | 'error' | 'info';

interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
}

@Service()
export class ToastService {
  readonly toasts = signal<Toast[]>([]);
  private nextId = 0;

  success(message: string): void {
    this.push('success', message, 4000);
  }

  error(message: string): void {
    this.push('error', message, 7000);
  }

  info(message: string): void {
    this.push('info', message, 4000);
  }

  dismiss(id: number): void {
    this.toasts.update((list) => list.filter((t) => t.id !== id));
  }

  private push(kind: ToastKind, message: string, ms: number): void {
    const id = this.nextId++;
    this.toasts.update((list) => [...list, { id, kind, message }]);
    setTimeout(() => this.dismiss(id), ms);
  }
}

/** Región `aria-live` con los avisos; se declara una sola vez en la raíz. */
@Component({
  selector: 'app-toast-host',
  imports: [Icon],
  template: `
    <div
      #region
      popover="manual"
      class="pointer-events-none fixed inset-auto right-4 top-4 z-[100] m-0 flex w-full max-w-sm flex-col gap-2 overflow-visible border-0 bg-transparent p-0"
      role="region"
      aria-label="Notificaciones del sistema"
      aria-live="polite"
    >
      @for (t of service.toasts(); track t.id) {
        <div
          class="pointer-events-auto flex items-start gap-3 rounded-xl border bg-white p-3 shadow-lg"
          [class.border-emerald-300]="t.kind === 'success'"
          [class.border-red-300]="t.kind === 'error'"
          [class.border-slate-300]="t.kind === 'info'"
          [attr.role]="t.kind === 'error' ? 'alert' : 'status'"
        >
          <app-icon
            class="mt-0.5"
            [class.text-emerald-700]="t.kind === 'success'"
            [class.text-red-700]="t.kind === 'error'"
            [class.text-slate-700]="t.kind === 'info'"
            [name]="t.kind === 'success' ? 'check' : t.kind === 'error' ? 'warning' : 'info'"
          />
          <p class="flex-1 text-sm text-slate-800">{{ t.message }}</p>
          <button type="button" class="btn btn-ghost btn-icon -m-1 p-1" aria-label="Cerrar aviso" (click)="service.dismiss(t.id)">
            <app-icon name="x" class="size-4" />
          </button>
        </div>
      }
    </div>
  `,
})
export class ToastHost {
  protected readonly service = inject(ToastService);
  private readonly region = viewChild.required<ElementRef<HTMLElement>>('region');

  constructor() {
    // Un <dialog> modal vive en la "capa superior" del navegador y tapa cualquier elemento normal.
    // Mostrar los avisos como popover los sube a esa misma capa, siempre por encima del diálogo abierto.
    effect(() => {
      const visible = this.service.toasts().length > 0;
      const el = this.region().nativeElement;
      if (typeof el.showPopover !== 'function') return;
      try {
        if (el.matches(':popover-open')) el.hidePopover();
        if (visible) el.showPopover();
      } catch {
        /* navegador sin soporte de popover: los avisos siguen en pantalla normal */
      }
    });
  }
}
