import { DOCUMENT } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { Icon } from './icon';
import { Tooltip } from './tooltip';

let nextId = 0;

/**
 * Diálogo modal sobre el elemento nativo `<dialog>`: el navegador gestiona el foco,
 * la tecla Escape y devuelve el foco al elemento que lo abrió.
 *
 * Se monta dentro de un `@if`: aparece al crearse y se cierra emitiendo `closed`.
 */
@Component({
  selector: 'app-modal',
  imports: [Icon, Tooltip],
  template: `
    <dialog
      #dialog
      class="max-h-[90dvh] w-full animate-scale-in overflow-hidden rounded-2xl bg-surface-container p-0 text-on-surface shadow-xl"
      [class]="widthClass()"
      [attr.aria-labelledby]="titleId"
      (cancel)="onCancel($event)"
      (close)="closed.emit()"
      (click)="onBackdropClick($event)"
    >
      <div class="flex max-h-[90dvh] min-h-0 flex-col">
        <header class="flex items-start justify-between gap-4 border-b border-outline-variant px-6 py-4">
          <div>
            <h2 [id]="titleId" class="text-lg font-semibold text-on-surface">{{ title() }}</h2>
            @if (subtitle()) {
              <p class="mt-0.5 text-sm text-on-surface-variant">{{ subtitle() }}</p>
            }
          </div>
          <button appTooltip="Cerrar" appTooltipPosition="top" type="button" class="btn btn-ghost btn-icon -mr-2" aria-label="Cerrar" (click)="close()">
            <app-icon name="x" />
          </button>
        </header>
        <div class="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          <ng-content />
        </div>
        <footer
          class="flex flex-wrap items-center justify-end gap-2 border-t border-outline-variant bg-surface-container-low px-6 py-4 empty:hidden"
        >
          <ng-content select="[modal-footer]" />
        </footer>
      </div>
    </dialog>
  `,
})
export class Modal {
  readonly title = input.required<string>();
  readonly subtitle = input<string>('');
  readonly size = input<'sm' | 'md' | 'lg' | 'xl'>('md');
  readonly closed = output<void>();

  protected readonly titleId = `modal-title-${nextId++}`;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  protected readonly widthClass = computed(
    () => ({ sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' })[this.size()],
  );

  constructor() {
    const document = inject(DOCUMENT);
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    afterNextRender(() => this.dialog().nativeElement.showModal());
    // Al destruirse el diálogo, devuelve el foco a quien lo abrió (si sigue en pantalla).
    inject(DestroyRef).onDestroy(() => {
      if (opener?.isConnected) queueMicrotask(() => opener.focus());
    });
  }

  close(): void {
    const el = this.dialog().nativeElement;
    if (el.open) el.close();
    else this.closed.emit();
  }

  protected onCancel(event: Event): void {
    // Escape: dejamos que el navegador cierre el diálogo (dispara `close`).
    event.stopPropagation();
  }

  protected onBackdropClick(event: MouseEvent): void {
    // El clic en el fondo oscuro llega con el propio <dialog> como destino.
    if (event.target === this.dialog().nativeElement) this.close();
  }
}
