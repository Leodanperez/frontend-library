import { httpResource } from '@angular/common/http';
import { Component, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ApiService, cleanParams } from '@core/api';
import { CatalogBook, Paginated } from '@core/models';
import { debounced, errorMessage } from '@core/utils';
import { Badge } from '@shared/ui/badge';
import { BookCover } from '@shared/ui/book-cover';
import { Icon } from '@shared/ui/icon';
import { PageHeader } from '@shared/ui/page-header';
import { Pagination } from '@shared/ui/pagination';
import { State } from '@shared/ui/state';
import { BookDetailDialog } from './book-detail-dialog';

@Component({
  selector: 'app-catalog-page',
  imports: [PageHeader, Pagination, Badge, BookCover, Icon, State, BookDetailDialog],
  template: `
    <app-page-header title="Catálogo" subtitle="Busca libros, pídelos en préstamo o resérvalos si no hay ejemplares." />

    <section class="card mb-4 p-3 sm:mb-6 sm:p-4" aria-label="Búsqueda">
      <div class="grid gap-3 sm:grid-cols-[minmax(0,1fr)_13rem] sm:items-end">
        <div class="min-w-0">
          <label class="label" for="cat-search">Buscar libros</label>
          <div class="relative">
            <app-icon name="search" class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-on-surface-variant" />
            <input
              id="cat-search"
              type="search"
              enterkeyhint="search"
              autocomplete="off"
              class="input pl-9"
              placeholder="Título, ISBN o editorial…"
              [value]="search()"
              (input)="onSearch($event)"
            />
          </div>
        </div>
        <div class="min-w-0">
          <label class="label" for="cat-lang">Idioma</label>
          <input
            id="cat-lang"
            type="search"
            enterkeyhint="search"
            autocomplete="off"
            class="input"
            placeholder="Ej. Español"
            [value]="language()"
            (input)="onLanguage($event)"
          />
        </div>
      </div>
      <label class="mt-3 flex w-fit cursor-pointer items-center gap-2 text-sm text-on-surface">
        <input
          type="checkbox"
          class="size-4 rounded border-outline accent-primary-container"
          [checked]="digitalOnly()"
          (change)="onDigitalOnly($event)"
        />
        Solo libros digitales (se leen en línea)
      </label>
    </section>

    @if (list.isLoading()) {
      <!-- Skeleton con la misma rejilla para evitar saltos de layout -->
      <ul class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))] gap-3 sm:gap-4" aria-busy="true" aria-label="Cargando libros">
        @for (_ of skeletons; track $index) {
          <li class="card flex animate-pulse gap-3 p-3 sm:gap-4 sm:p-4">
            <div class="aspect-84/118 w-20 shrink-0 rounded-md bg-surface-container-high sm:w-24"></div>
            <div class="flex-1 space-y-2 py-1">
              <div class="h-4 w-3/4 rounded bg-surface-container-high"></div>
              <div class="h-3 w-1/2 rounded bg-surface-container-high"></div>
              <div class="h-3 w-1/3 rounded bg-surface-container-high"></div>
            </div>
          </li>
        }
      </ul>
    } @else if (list.error()) {
      <div class="card">
        <app-state kind="error" [message]="errorText()">
          <button type="button" class="btn btn-secondary mt-2" (click)="list.reload()">Reintentar</button>
        </app-state>
      </div>
    } @else if (rows().length === 0) {
      <div class="card">
        <app-state icon="book" message="No encontramos libros con esa búsqueda" />
      </div>
    } @else {
      <p class="mb-3 text-sm text-on-surface-variant" aria-live="polite">{{ totalLabel() }}</p>

      <!-- Rejilla auto-ajustable: sin breakpoints, cada tarjeta mide mínimo 20rem -->
      <ul class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))] gap-3 sm:gap-4">
        @for (b of rows(); track b.id; let i = $index) {
          <li class="min-w-0">
            <article class="card flex h-full gap-3 p-3 transition-shadow focus-within:shadow-md hover:shadow-md sm:gap-4 sm:p-4">
              <app-book-cover
                class="w-20 sm:w-24"
                [fluid]="true"
                [src]="b.coverUrl"
                [alt]="'Portada de ' + b.title"
                [width]="84"
                [height]="118"
                [priority]="i < 4"
              />
              <div class="flex min-w-0 flex-1 flex-col">
                <h2 class="line-clamp-2 wrap-break-word text-base font-semibold leading-snug text-on-surface">{{ b.title }}</h2>
                <p class="mt-0.5 line-clamp-1 text-sm text-on-surface-variant">{{ b.authorFullName }}</p>
                <p class="mt-1 line-clamp-1 text-xs text-on-surface-variant">{{ b.category }}@if (b.publicationYear) { · {{ b.publicationYear }} }</p>
                <div class="mt-2 flex flex-wrap gap-1.5">
                  <app-badge [tone]="b.available ? 'green' : 'amber'">{{ b.available ? 'Disponible' : 'No disponible' }}</app-badge>
                  @if (b.digital) {
                    <app-badge tone="indigo">Digital</app-badge>
                  }
                </div>
                <div class="mt-auto pt-3">
                  <button type="button" class="btn btn-secondary btn-sm w-full" [attr.aria-label]="'Ver detalle de ' + b.title" (click)="open(b.id)">
                    Ver detalle
                  </button>
                </div>
              </div>
            </article>
          </li>
        }
      </ul>

      <div class="card mt-4 sm:mt-6">
        <app-pagination [(page)]="page" [lastPage]="data()?.lastPage ?? 1" [total]="data()?.total ?? 0" [perPage]="perPage" />
      </div>
    }

    @if (selected(); as id) {
      <app-book-detail-dialog [bookId]="id" (closed)="close()" (changed)="list.reload()" />
    }
  `,
})
export class CatalogPage {
  /** Abre directamente el detalle de un libro (`?book=ID`), por ejemplo desde una reserva lista. */
  readonly book = input<string>();

  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  protected readonly perPage = 12;
  protected readonly skeletons = Array.from({ length: 8 });
  protected readonly search = signal('');
  protected readonly language = signal('');
  protected readonly digitalOnly = signal(false);
  protected readonly page = signal(1);
  private readonly debouncedSearch = debounced(this.search);
  private readonly debouncedLanguage = debounced(this.language);
  private readonly opened = signal<number | null>(null);

  protected readonly selected = computed(() => this.opened() ?? (this.book() ? Number(this.book()) : null));

  protected readonly list = httpResource<Paginated<CatalogBook>>(() => ({
    url: this.api.url('catalog'),
    params: cleanParams({
      q: this.debouncedSearch(),
      language: this.debouncedLanguage(),
      digital: this.digitalOnly() ? true : null,
      page: this.page(),
      perPage: this.perPage,
    }),
  }));
  protected readonly data = computed(() => this.list.value());
  protected readonly rows = computed(() => this.data()?.data ?? []);
  protected readonly errorText = computed(() => (this.list.error() ? errorMessage(this.list.error()) : ''));
  protected readonly totalLabel = computed(() => {
    const total = this.data()?.total ?? 0;
    return `${total} ${total === 1 ? 'libro encontrado' : 'libros encontrados'}`;
  });

  protected onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
    this.page.set(1);
  }

  protected onLanguage(event: Event): void {
    this.language.set((event.target as HTMLInputElement).value);
    this.page.set(1);
  }

  protected onDigitalOnly(event: Event): void {
    this.digitalOnly.set((event.target as HTMLInputElement).checked);
    this.page.set(1);
  }

  protected open(id: number): void {
    this.opened.set(id);
  }

  protected close(): void {
    this.opened.set(null);
    if (this.book()) void this.router.navigate([], { queryParams: { book: null }, queryParamsHandling: 'merge' });
  }
}
