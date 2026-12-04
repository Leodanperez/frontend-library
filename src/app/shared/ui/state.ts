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
        <div class="flex items-center justify-center gap-3 px-4 py-12 text-sm text-slate-700" role="status">
          <span class="size-5 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-700" aria-hidden="true"></span>
          Cargando…
        </div>
      }
      @case ('error') {
        <div class="flex flex-col items-center gap-2 px-4 py-12 text-center" role="alert">
          <app-icon name="warning" class="size-8 text-red-700" />
          <p class="text-sm font-medium text-slate-900">No se pudieron cargar los datos</p>
          @if (message()) {
            <p class="text-sm text-slate-600">{{ message() }}</p>
          }
          <ng-content />
        </div>
      }
      @default {
        <div class="flex flex-col items-center gap-2 px-4 py-12 text-center">
          <app-icon [name]="icon()" class="size-8 text-slate-500" />
          <p class="text-sm font-medium text-slate-900">{{ message() || 'No hay resultados' }}</p>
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
