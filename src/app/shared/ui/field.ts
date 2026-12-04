import { Component, input } from '@angular/core';
import type { FieldTree } from '@angular/forms/signals';

/** Mensaje de error de un campo de Signal Forms; solo se muestra después de tocarlo. */
export function errorOf(field: FieldTree<unknown>): string | null {
  const state = field();
  if (!state.touched()) return null;
  const first = state.errors()[0];
  return first ? (first.message ?? 'Valor no válido') : null;
}

/** Etiqueta + control + mensaje de error/ayuda, con los ids de accesibilidad ya enlazados. */
@Component({
  selector: 'app-field',
  host: { class: 'block' },
  template: `
    <label class="label" [for]="for()">
      {{ label() }}
      @if (required()) {
        <span class="text-red-700" aria-hidden="true"> *</span>
        <span class="sr-only">(obligatorio)</span>
      }
    </label>
    <ng-content />
    @if (error()) {
      <p class="mt-1 text-xs font-medium text-red-700" role="alert" [id]="for() + '-error'">{{ error() }}</p>
    } @else if (hint()) {
      <p class="mt-1 text-xs text-slate-600" [id]="for() + '-hint'">{{ hint() }}</p>
    }
  `,
})
export class Field {
  readonly label = input.required<string>();
  /** Id del control, para enlazar `label` y `aria-describedby`. */
  readonly for = input.required<string>();
  readonly error = input<string | null>(null);
  readonly hint = input<string>('');
  readonly required = input(false);
}
