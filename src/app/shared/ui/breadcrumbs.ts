import { Component, inject } from '@angular/core';
import { Icon } from './icon';
import { RouterLink } from '@angular/router';
import { LucideChevronRight } from '@lucide/angular';
import { BreadcrumbService } from '../../core/breadcrumbs';

@Component({
  imports: [RouterLink, Icon],
  selector: 'app-breadcrumbs',
  host: { class: 'block min-w-0' },
  template: `<nav aria-label="Breadcrumb">
    <ol class="text-outline flex items-center gap-1 text-[11px] font-medium">
      <li class="flex shrink-0 items-center">
        <a routerLink="/" class="hover:text-on-surface transition-colors"
          >Biblioteca</a
        >
      </li>
      @for (crumb of crumbs(); track crumb.url; let last = $last) {
        <li class="flex min-w-0 items-center gap-1">
          <app-icon [name]="chevron" [size]="12" class="shrink-0" />
          @if (last) {
            <span aria-current="page" class="text-on-surface-variant truncate">{{
              crumb.label
            }}</span>
          } @else {
            <a [routerLink]="crumb.url" class="hover:text-on-surface truncate transition-colors">{{
              crumb.label
            }}</a>
          }
        </li>
      }
    </ol>
  </nav>`,
})
export class Breadcrumbs {
  protected readonly crumbs = inject(BreadcrumbService).crumbs;
  protected readonly chevron = LucideChevronRight;
}
