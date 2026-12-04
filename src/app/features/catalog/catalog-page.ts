import { httpResource } from '@angular/common/http';
import { Component, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ApiService, cleanParams } from '../../core/api';
import { CatalogBook, Paginated } from '../../core/models';
import { debounced, errorMessage } from '../../core/utils';
import { Badge } from '../../shared/ui/badge';
import { BookCover } from '../../shared/ui/book-cover';
import { Icon } from '../../shared/ui/icon';
import { PageHeader } from '../../shared/ui/page-header';
import { Pagination } from '../../shared/ui/pagination';
import { State } from '../../shared/ui/state';
import { BookDetailDialog } from './book-detail-dialog';

@Component({
  selector: 'app-catalog-page',
  imports: [PageHeader, Pagination, Badge, BookCover, Icon, State, BookDetailDialog],
  template: `
    <app-page-header title="Catálogo" subtitle="Busca libros, pídelos en préstamo o resérvalos si no hay ejemplares." />

    <section class="card mb-6 p-4" aria-label="Búsqueda">
      <div class="flex flex-wrap items-end gap-3">
        <div class="min-w-64 flex-1">
          <label class="label" for="cat-search">Buscar libros</label>
          <div class="relative">
            <app-icon name="search" class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-500" />
            <input id="cat-search" type="search" class="input pl-9" placeholder="Título, ISBN o editorial…" [value]="search()" (input)="onSearch($event)" />
          </div>
        </div>
        <div class="w-48">
          <label class="label" for="cat-lang">Idioma</label>
          <input id="cat-lang" type="search" class="input" placeholder="Ej. Español" [value]="language()" (input)="onLanguage($event)" />
        </div>
      </div>
    </section>

    @if (list.isLoading()) {
      <app-state kind="loading" />
    } @else if (list.error()) {
      <app-state kind="error" [message]="errorText()">
        <button type="button" class="btn btn-secondary mt-2" (click)="list.reload()">Reintentar</button>
      </app-state>
    } @else if (rows().length === 0) {
      <app-state icon="book" message="No encontramos libros con esa búsqueda" />
    } @else {
      <ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        @for (b of rows(); track b.id) {
          <li>
            <article class="card flex h-full gap-4 p-4 transition-shadow focus-within:shadow-md hover:shadow-md">
              <app-book-cover [src]="b.coverUrl" [alt]="'Portada de ' + b.title" [width]="84" [height]="118" />
              <div class="flex min-w-0 flex-1 flex-col">
                <h2 class="text-base font-semibold leading-snug text-slate-900">{{ b.title }}</h2>
                <p class="mt-0.5 text-sm text-slate-700">{{ b.authorFullName }}</p>
                <p class="mt-1 text-xs text-slate-600">{{ b.category }}@if (b.publicationYear) { · {{ b.publicationYear }} }</p>
                <div class="mt-2"><app-badge [tone]="b.available ? 'green' : 'amber'">{{ b.available ? 'Disponible' : 'No disponible' }}</app-badge></div>
                <button type="button" class="btn btn-secondary btn-sm mt-auto self-start" [attr.aria-label]="'Ver detalle de ' + b.title" (click)="open(b.id)">
                  Ver detalle
                </button>
              </div>
            </article>
          </li>
        }
      </ul>
      <div class="card mt-6">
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
  protected readonly search = signal('');
  protected readonly language = signal('');
  protected readonly page = signal(1);
  private readonly debouncedSearch = debounced(this.search);
  private readonly debouncedLanguage = debounced(this.language);
  private readonly opened = signal<number | null>(null);

  protected readonly selected = computed(() => this.opened() ?? (this.book() ? Number(this.book()) : null));

  protected readonly list = httpResource<Paginated<CatalogBook>>(() => ({
    url: this.api.url('catalog'),
    params: cleanParams({ q: this.debouncedSearch(), language: this.debouncedLanguage(), page: this.page(), perPage: this.perPage }),
  }));
  protected readonly data = computed(() => this.list.value());
  protected readonly rows = computed(() => this.data()?.data ?? []);
  protected readonly errorText = computed(() => (this.list.error() ? errorMessage(this.list.error()) : ''));

  protected onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
    this.page.set(1);
  }

  protected onLanguage(event: Event): void {
    this.language.set((event.target as HTMLInputElement).value);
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
