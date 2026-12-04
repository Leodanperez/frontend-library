import { Component, input } from '@angular/core';

@Component({
  selector: 'app-page-header',
  host: { class: 'mb-6 block' },
  template: `
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-primary-ink">{{ title() }}</h1>
        @if (subtitle()) {
          <p class="mt-1 text-sm text-on-surface-variant">{{ subtitle() }}</p>
        }
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <ng-content />
      </div>
    </div>
  `,
})
export class PageHeader {
  readonly title = input.required<string>();
  readonly subtitle = input<string>('');
}
