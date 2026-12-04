import { Component, computed, input } from '@angular/core';

export interface ChartItem {
  label: string;
  value: number;
}

/** Gráfico de barras verticales. Incluye una tabla oculta con los mismos datos para lectores de pantalla. */
@Component({
  selector: 'app-bar-chart',
  host: { class: 'block' },
  template: `
    <figure class="m-0">
      <div class="flex h-44 items-end gap-1 border-b border-outline-variant px-1" aria-hidden="true">
        @for (i of items(); track i.label) {
          <div class="flex h-full flex-1 flex-col justify-end" [attr.title]="i.label + ': ' + i.value">
            <div class="w-full rounded-t bg-primary-container transition-all" [style.height.%]="height(i.value)"></div>
          </div>
        }
      </div>
      <div class="mt-1 flex justify-between px-1 text-xs text-on-surface-variant" aria-hidden="true">
        <span>{{ items()[0]?.label }}</span>
        <span>Máx. {{ max() }}</span>
        <span>{{ items()[items().length - 1]?.label }}</span>
      </div>
      <table class="sr-only">
        <caption>{{ caption() }}</caption>
        <thead>
          <tr><th scope="col">Período</th><th scope="col">Cantidad</th></tr>
        </thead>
        <tbody>
          @for (i of items(); track i.label) {
            <tr><th scope="row">{{ i.label }}</th><td>{{ i.value }}</td></tr>
          }
        </tbody>
      </table>
    </figure>
  `,
})
export class BarChart {
  readonly items = input.required<ChartItem[]>();
  readonly caption = input('Datos del gráfico');

  protected readonly max = computed(() => Math.max(1, ...this.items().map((i) => i.value)));

  protected height(value: number): number {
    return value <= 0 ? 0 : Math.max(3, (value / this.max()) * 100);
  }
}

/** Lista de barras horizontales con etiqueta y valor (texto siempre visible). */
@Component({
  selector: 'app-hbars',
  host: { class: 'block' },
  template: `
    <ul class="space-y-3">
      @for (i of items(); track i.label) {
        <li>
          <div class="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span class="truncate text-on-surface">{{ i.label }}</span>
            <span class="shrink-0 font-semibold text-on-surface">{{ i.value }}</span>
          </div>
          <div class="h-2 overflow-hidden rounded-full bg-surface-container-high" aria-hidden="true">
            <div class="h-full rounded-full" [class]="barClass()" [style.width.%]="width(i.value)"></div>
          </div>
        </li>
      } @empty {
        <li class="text-sm text-on-surface-variant">Sin datos para mostrar.</li>
      }
    </ul>
  `,
})
export class HBars {
  readonly items = input.required<ChartItem[]>();
  readonly barClass = input('bg-primary-container');

  private readonly max = computed(() => Math.max(1, ...this.items().map((i) => i.value)));

  protected width(value: number): number {
    return value <= 0 ? 0 : Math.max(2, (value / this.max()) * 100);
  }
}
