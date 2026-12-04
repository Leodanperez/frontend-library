import { Component, Service, inject, signal } from '@angular/core';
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
  imports: [Modal],
  template: `
    @if (service.pending(); as c) {
      <app-modal [title]="c.title" size="sm" (closed)="service.resolve(false)">
        <p class="text-sm text-slate-700">{{ c.message }}</p>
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
