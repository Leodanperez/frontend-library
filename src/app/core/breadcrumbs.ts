import { computed, inject, Service } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRouteSnapshot, NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';

export interface Crumb {
  label: string;
  url: string;
}

@Service()
export class BreadcrumbService {
  private readonly router = inject(Router);

  readonly crumbs = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => this.build()),
    ),
    { initialValue: this.build() },
  );

  readonly title = computed(() => this.crumbs().at(-1)?.label ?? '');

  private build(): Crumb[] {
    const crumbs: Crumb[] = [];
    let route: ActivatedRouteSnapshot | null = this.router.routerState.snapshot.root;
    let url = '';

    while (route) {
      const segment = route.url.map((s) => s.path).join('/');
      if (segment) {
        url += `/${segment}`;
        const label = (route.data['breadcrumb'] as string | undefined) ?? route.title;
        if (label) crumbs.push({ label, url });
      }
      route = route.firstChild;
    }
    return crumbs;
  }
}
