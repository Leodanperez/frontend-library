import { Component, input } from '@angular/core';
import { Icon } from './icon';

/** Estado de carga, vacío o error para tablas y listas. */
@Component({
  selector: 'app-state',
  imports: [Icon],
  host: { class: 'block' },
  template: `
    @switch (kind()) {
      @case ('loading') {
        <div class="flex items-center justify-center gap-3 px-4 py-12 text-sm text-on-surface-variant" role="status">
          <span class="size-5 animate-spin rounded-full border-2 border-outline-variant border-t-primary" aria-hidden="true"></span>
          Cargando…
        </div>
      }
      @case ('error') {
        <div class="flex flex-col items-center gap-2 px-4 py-12 text-center" role="alert">
          <app-icon name="warning" class="size-8 text-status-danger" />
          <p class="text-sm font-medium text-on-surface">No se pudieron cargar los datos</p>
          @if (message()) {
            <p class="text-sm text-on-surface-variant">{{ message() }}</p>
          }
          <ng-content />
        </div>
      }
      @default {
        <div class="flex flex-col items-center gap-2 px-4 py-12 text-center">
          <app-icon [name]="icon()" class="size-8 text-on-surface-variant" />
          <p class="text-sm font-medium text-on-surface">{{ message() || 'No hay resultados' }}</p>
          <ng-content />
        </div>
      }
    }
  `,
})
export class State {
  readonly kind = input<'loading' | 'empty' | 'error'>('empty');
  readonly message = input<string>('');
  readonly icon = input<string>('search');
}
