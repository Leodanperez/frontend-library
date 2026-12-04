import { Component, Service, inject, signal } from '@angular/core';
import { Icon } from './icon';
import { Modal } from './modal';

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  /** Pinta el botón de confirmación en rojo (acciones destructivas). */
  danger?: boolean;
}

interface PendingConfirm extends ConfirmOptions {
  resolve: (accepted: boolean) => void;
}

/** Diálogo de confirmación imperativo: `if (await confirm.ask({...})) { ... }`. */
@Service()
export class ConfirmService {
  readonly pending = signal<PendingConfirm | null>(null);

  ask(options: ConfirmOptions): Promise<boolean> {
    return new Promise<boolean>((resolve) => this.pending.set({ ...options, resolve }));
  }

  resolve(accepted: boolean): void {
    const current = this.pending();
    this.pending.set(null);
    current?.resolve(accepted);
  }
}

/** Se declara una sola vez en la raíz de la app. */
@Component({
  selector: 'app-confirm-host',
  imports: [Modal, Icon],
  template: `
    @if (service.pending(); as c) {
      <app-modal [title]="c.title" size="sm" (closed)="service.resolve(false)">
        <div class="flex items-start gap-4">
          <span
            class="flex size-11 shrink-0 items-center justify-center rounded-xl"
            [class]="c.danger ? 'bg-status-danger/10 text-status-danger' : 'bg-primary-fixed text-primary-ink'"
          >
            <app-icon [name]="c.danger ? 'warning' : 'info'" [size]="22" />
          </span>
          <p class="pt-2.5 text-sm text-on-surface-variant">{{ c.message }}</p>
        </div>
        <ng-container modal-footer>
          <button type="button" class="btn btn-secondary" (click)="service.resolve(false)">
            {{ c.cancelText ?? 'Cancelar' }}
          </button>
          <button
            type="button"
            class="btn"
            [class.btn-danger]="c.danger"
            [class.btn-primary]="!c.danger"
            (click)="service.resolve(true)"
          >
            {{ c.confirmText ?? 'Confirmar' }}
          </button>
        </ng-container>
      </app-modal>
    }
  `,
})
export class ConfirmHost {
  protected readonly service = inject(ConfirmService);
}
