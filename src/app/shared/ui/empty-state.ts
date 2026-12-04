import { Component, input } from '@angular/core';
import { Icon } from './icon';
import { LucideIconInput, LucideInbox } from '@lucide/angular';

@Component({
  imports: [Icon],
  selector: 'app-empty-state',
  host: { class: 'block' },
  template: `<div class="flex flex-col items-center justify-center px-6 py-14 text-center">
    <span
      class="bg-primary/10 text-primary-ink ring-primary/20 mb-4 grid size-14 place-items-center rounded-2xl ring-1"
    >
      <app-icon [name]="icon()" [size]="26" [strokeWidth]="1.5" />
    </span>
    <h3 class="text-on-surface text-base font-semibold">{{ title() }}</h3>
    @if (description()) {
      <p class="text-on-surface-variant mt-1 max-w-sm text-sm">{{ description() }}</p>
    }
    <div class="mt-5 flex flex-wrap items-center justify-center gap-2">
      <ng-content />
    </div>
  </div>`,
})
export class EmptyState {
  readonly icon = input<LucideIconInput>(LucideInbox);
  readonly title = input.required<string>();
  readonly description = input<string>();
}
