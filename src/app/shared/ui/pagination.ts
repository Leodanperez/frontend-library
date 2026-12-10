import { Component, computed, input, model } from '@angular/core';
import { Icon } from './icon';
import { Tooltip } from './tooltip';

/** Paginación con resumen "Mostrando X–Y de Z". La página actual es de doble vía con `[(page)]`. */
@Component({
  selector: 'app-pagination',
  imports: [Icon, Tooltip],
  template: `
    @if (total() > 0) {
      <nav
        class="flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant px-4 py-3 text-sm"
        aria-label="Paginación"
      >
        <p class="text-on-surface-variant">Mostrando {{ from() }}–{{ to() }} de {{ total() }}</p>
        @if (lastPage() > 1) {
          <ul class="flex items-center gap-1">
            <li>
              <button appTooltip="Página anterior" appTooltipPosition="top"
                type="button"
                class="btn btn-secondary btn-sm"
                [disabled]="page() <= 1"
                aria-label="Página anterior"
                (click)="page.set(page() - 1)"
              >
                <app-icon name="left" class="size-4" />
              </button>
            </li>
            @for (p of pages(); track $index) {
              <li>
                @if (p === null) {
                  <span class="px-1 text-on-surface-variant" aria-hidden="true">…</span>
                } @else {
                  <button
                    type="button"
                    class="btn btn-sm min-w-8"
                    [class.btn-primary]="p === page()"
                    [class.btn-secondary]="p !== page()"
                    [attr.aria-current]="p === page() ? 'page' : null"
                    [attr.aria-label]="'Página ' + p"
                    (click)="page.set(p)"
                  >
                    {{ p }}
                  </button>
                }
              </li>
            }
            <li>
              <button appTooltip="Página siguiente" appTooltipPosition="top"
                type="button"
                class="btn btn-secondary btn-sm"
                [disabled]="page() >= lastPage()"
                aria-label="Página siguiente"
                (click)="page.set(page() + 1)"
              >
                <app-icon name="right" class="size-4" />
              </button>
            </li>
          </ul>
        }
      </nav>
    }
  `,
})
export class Pagination {
  readonly page = model.required<number>();
  readonly lastPage = input(1);
  readonly total = input(0);
  readonly perPage = input(10);

  protected readonly from = computed(() => (this.page() - 1) * this.perPage() + 1);
  protected readonly to = computed(() => Math.min(this.page() * this.perPage(), this.total()));

  /** Hasta 7 botones con puntos suspensivos (`null`) cuando hay muchas páginas. */
  protected readonly pages = computed<(number | null)[]>(() => {
    const last = this.lastPage();
    const current = this.page();
    if (last <= 7) return Array.from({ length: last }, (_, i) => i + 1);
    const result: (number | null)[] = [1];
    const start = Math.max(2, current - 1);
    const end = Math.min(last - 1, current + 1);
    if (start > 2) result.push(null);
    for (let p = start; p <= end; p++) result.push(p);
    if (end < last - 1) result.push(null);
    result.push(last);
    return result;
  });
}
