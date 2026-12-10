import { Component, ElementRef, Service, effect, inject, signal, viewChild } from '@angular/core';
import { LucideCircleAlert, LucideCircleCheck, LucideIconInput, LucideInfo } from '@lucide/angular';
import { Icon } from './icon';
import { Tooltip } from './tooltip';

const TOAST_STYLES: Record<ToastKind, { icon: LucideIconInput; accent: string; iconBox: string; bar: string }> = {
  success: { icon: LucideCircleCheck, accent: 'border-l-status-active', iconBox: 'bg-status-active/15 text-status-active', bar: 'bg-status-active' },
  error: { icon: LucideCircleAlert, accent: 'border-l-status-danger', iconBox: 'bg-status-danger/15 text-status-danger', bar: 'bg-status-danger' },
  info: { icon: LucideInfo, accent: 'border-l-primary', iconBox: 'bg-primary/15 text-primary-ink', bar: 'bg-primary' },
};

export type ToastKind = 'success' | 'error' | 'info';

interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
  duration: number;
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
    this.toasts.update((list) => [...list, { id, kind, message, duration: ms }]);
    setTimeout(() => this.dismiss(id), ms);
  }
}

/** Región `aria-live` con los avisos; se declara una sola vez en la raíz. */
@Component({
  selector: 'app-toast-host',
  imports: [Icon, Tooltip],
  template: `
    <div
      #region
      popover="manual"
      class="pointer-events-none fixed inset-auto right-4 top-20 z-[100] m-0 flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-3 overflow-visible border-0 bg-transparent p-0"
      role="region"
      aria-label="Notificaciones del sistema"
      aria-live="polite"
    >
      @for (t of service.toasts(); track t.id) {
        <div
          class="toast-in pointer-events-auto relative w-full overflow-hidden rounded-xl border border-l-4 border-outline-variant/40 bg-surface-container shadow-xl ring-1 ring-black/5"
          [class]="styles[t.kind].accent"
          [attr.role]="t.kind === 'error' ? 'alert' : 'status'"
        >
          <div class="flex items-start gap-3 p-4 pr-10">
            <span class="flex size-9 shrink-0 items-center justify-center rounded-lg" [class]="styles[t.kind].iconBox">
              <app-icon [name]="styles[t.kind].icon" [size]="20" />
            </span>
            <p class="min-w-0 flex-1 pt-1.5 text-sm font-medium wrap-break-word text-on-surface">{{ t.message }}</p>
          </div>
          <button appTooltip="Cerrar aviso" appTooltipPosition="top" type="button" class="btn-icon absolute right-2 top-2 size-8" aria-label="Cerrar aviso" (click)="service.dismiss(t.id)">
            <app-icon name="x" [size]="16" />
          </button>
          <div class="absolute inset-x-0 bottom-0 h-1 bg-surface-container-high" aria-hidden="true">
            <div class="toast-progress h-full origin-left" [class]="styles[t.kind].bar" [style.animation-duration.ms]="t.duration"></div>
          </div>
        </div>
      }
    </div>
  `,
})
export class ToastHost {
  protected readonly service = inject(ToastService);
  protected readonly styles = TOAST_STYLES;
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
