import { Component, computed, input } from '@angular/core';

@Component({
  imports: [],
  selector: 'app-skeleton-table',
  host: { class: 'block', role: 'status', 'aria-busy': 'true', 'aria-label': 'Cargando' },
  template: `<div class="table-wrap divide-outline-variant/50 divide-y">
    @for (r of rowList(); track r) {
      <div class="flex items-center gap-4 px-4 py-3.5">
        <div class="skeleton size-9 shrink-0 rounded-xl"></div>
        @for (c of colList(); track c) {
          <div
            class="skeleton h-3.5"
            [style.width.%]="(c === 0 ? 30 : 14) + ((r + c) % 3) * 8"
          ></div>
        }
        <div class="skeleton ml-auto h-7 w-16 rounded-lg"></div>
      </div>
    }
  </div>`,
})
export class SkeletonTable {
  readonly rows = input(5);
  readonly cols = input(3);
  protected readonly rowList = computed(() => Array.from({ length: this.rows() }, (_, i) => i));
  protected readonly colList = computed(() => Array.from({ length: this.cols() }, (_, i) => i));
}
