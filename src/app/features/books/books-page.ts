import { httpResource } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormField, FormRoot, form, maxLength, min, required, validate } from '@angular/forms/signals';
import { ApiService, cleanParams } from '@core/api';
import { AuthStore } from '@core/auth.store';
import { Lookups } from '@core/lookups';
import { Book, Option, Paginated } from '@core/models';
import { debounced, emptyToNull, errorMessage, toId } from '@core/utils';
import { Badge } from '@shared/ui/badge';
import { BookCover } from '@shared/ui/book-cover';
import { Combobox } from '@shared/ui/combobox';
import { ConfirmService } from '@shared/ui/confirm';
import { Field, errorOf } from '@shared/ui/field';
import { Icon } from '@shared/ui/icon';
import { Modal } from '@shared/ui/modal';
import { PageHeader } from '@shared/ui/page-header';
import { Pagination } from '@shared/ui/pagination';
import { PdfViewerDialog } from '@shared/ui/pdf-viewer-dialog';
import { State } from '@shared/ui/state';
import { ToastService } from '@shared/ui/toast';
import { Tooltip } from '@shared/ui/tooltip';
import { BookDigitalManager, PendingDigital } from './book-digital-manager';

const ISBN = /^(?:97[89]\d{10}|\d{9}[\dX])$/;

interface BookModel {
  title: string;
  isbn: string;
  description: string;
  publicationYear: number | null;
  pages: number | null;
  language: string;
  publisherId: string;
  categoryId: string;
  coverUrl: string;
  author: Option | null;
}

const emptyModel = (): BookModel => ({
  title: '',
  isbn: '',
  description: '',
  publicationYear: null,
  pages: null,
  language: '',
  publisherId: '',
  categoryId: '',
  coverUrl: '',
  author: null,
});

@Component({
  selector: 'app-books-page',
  imports: [RouterLink, FormRoot, FormField, Field, Combobox, Modal, PageHeader, Pagination, Badge, BookCover, Icon, State, Tooltip, BookDigitalManager, PdfViewerDialog],
  template: `
    <app-page-header title="Libros" subtitle="Títulos del catálogo con su autor, editorial y categoría.">
      <button type="button" class="btn btn-primary" (click)="openForm(null)"><app-icon name="plus" /> Nuevo libro</button>
    </app-page-header>

    <section class="card">
      <div class="flex flex-wrap items-end gap-3 border-b border-outline-variant p-4">
        <div class="min-w-56 flex-1">
          <label class="label" for="book-search">Buscar</label>
          <div class="relative">
            <app-icon name="search" class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-on-surface-variant" />
            <input id="book-search" type="search" class="input pl-9" placeholder="Título, ISBN o editorial…" [value]="search()" (input)="onSearch($event)" />
          </div>
        </div>
        <div class="w-52">
          <label class="label" for="book-category">Categoría</label>
          <select id="book-category" class="input" (change)="onCategory($event)">
            <option value="">Todas</option>
            @for (c of categories(); track c.id) {
              <option [value]="c.id">{{ c.label }}</option>
            }
          </select>
        </div>
        <div class="w-40">
          <label class="label" for="book-active">Estado</label>
          <select id="book-active" class="input" (change)="onActive($event)">
            <option value="">Todos</option>
            <option value="true">Activos</option>
            <option value="false">Inactivos</option>
          </select>
        </div>
      </div>

      @if (list.isLoading()) {
        <app-state kind="loading" />
      } @else if (list.error()) {
        <app-state kind="error" [message]="errorText()">
          <button type="button" class="btn btn-secondary mt-2" (click)="list.reload()">Reintentar</button>
        </app-state>
      } @else if (rows().length === 0) {
        <app-state icon="book" message="No se encontraron libros" />
      } @else {
        <div class="overflow-x-auto">
          <table class="data-table">
            <caption class="sr-only">Libros</caption>
            <thead>
              <tr>
                <th scope="col">Libro</th>
                <th scope="col">Autor</th>
                <th scope="col">Categoría</th>
                <th scope="col">Editorial</th>
                <th scope="col">Estado</th>
                <th scope="col" class="text-right"><span class="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              @for (b of rows(); track b.id) {
                <tr>
                  <td>
                    <div class="flex items-center gap-3">
                      <app-book-cover [src]="b.coverUrl" [alt]="'Portada de ' + b.title" [width]="36" [height]="48" />
                      <div class="min-w-0">
                        <p class="flex flex-wrap items-center gap-x-2 font-medium text-on-surface">
                          {{ b.title }}
                          @if (b.digital) {
                            <app-badge tone="indigo">PDF</app-badge>
                          }
                        </p>
                        <p class="text-xs text-on-surface-variant">{{ b.isbn ? 'ISBN ' + b.isbn : 'Sin ISBN' }}@if (b.publicationYear) { · {{ b.publicationYear }} }</p>
                      </div>
                    </div>
                  </td>
                  <td>{{ b.authorName }}</td>
                  <td>{{ b.categoryName }}</td>
                  <td>{{ b.publisher ?? '—' }}</td>
                  <td><app-badge [tone]="b.active ? 'green' : 'slate'">{{ b.active ? 'Activo' : 'Inactivo' }}</app-badge></td>
                  <td>
                    <div class="flex justify-end gap-1">
                      @if (b.digital) {
                        <button [appTooltip]="'Leer el PDF de ' + b.title" appTooltipPosition="top" type="button" class="btn btn-ghost btn-icon" [attr.aria-label]="'Leer el PDF de ' + b.title" (click)="reading.set(b)"><app-icon name="eye" /></button>
                      }
                      <a class="btn btn-ghost btn-icon" routerLink="/book-copies" [queryParams]="{ bookId: b.id }" [attr.aria-label]="'Ver ejemplares de ' + b.title">
                        <app-icon name="layers" />
                      </a>
                      <button [appTooltip]="'Editar ' + b.title" appTooltipPosition="top" type="button" class="btn btn-ghost btn-icon" [attr.aria-label]="'Editar ' + b.title" (click)="openForm(b)"><app-icon name="edit" /></button>
                      <button [appTooltip]="(b.active ? 'Desactivar ' : 'Activar ') + b.title" appTooltipPosition="top" type="button" class="btn btn-ghost btn-icon" [attr.aria-label]="(b.active ? 'Desactivar ' : 'Activar ') + b.title" (click)="toggle(b)">
                        <app-icon [name]="b.active ? 'ban' : 'check'" />
                      </button>
                      @if (auth.isAdmin()) {
                        <button [appTooltip]="'Eliminar ' + b.title" appTooltipPosition="top" type="button" class="btn btn-ghost btn-icon text-status-danger hover:bg-error-container" [attr.aria-label]="'Eliminar ' + b.title" (click)="remove(b)">
                          <app-icon name="trash" />
                        </button>
                      }
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <app-pagination [(page)]="page" [lastPage]="data()?.lastPage ?? 1" [total]="data()?.total ?? 0" [perPage]="perPage" />
      }
    </section>

    @if (formOpen()) {
      <app-modal [title]="editing() ? 'Editar libro' : 'Nuevo libro'" size="xl" (closed)="formOpen.set(false)">
        <form id="book-form" [formRoot]="bookForm" class="grid gap-4 sm:grid-cols-2" novalidate>
          <div class="sm:col-span-2">
            <app-field label="Título" for="b-title" [required]="true" [error]="errorOf(bookForm.title)">
              <input id="b-title" class="input" [formField]="bookForm.title" [attr.aria-invalid]="errorOf(bookForm.title) ? 'true' : null" [attr.aria-describedby]="errorOf(bookForm.title) ? 'b-title-error' : null" />
            </app-field>
          </div>

          <app-field label="Autor principal" for="b-author" [required]="true" [error]="errorOf(bookForm.author)">
            <app-combobox inputId="b-author" placeholder="Busca un autor…" [search]="lookups.searchAuthors" [formField]="bookForm.author" />
          </app-field>

          <app-field label="Categoría" for="b-category" [required]="true" [error]="errorOf(bookForm.categoryId)">
            <select id="b-category" class="input" [formField]="bookForm.categoryId" [attr.aria-invalid]="errorOf(bookForm.categoryId) ? 'true' : null" [attr.aria-describedby]="errorOf(bookForm.categoryId) ? 'b-category-error' : null">
              <option value="">Seleccione…</option>
              @for (c of categories(); track c.id) {
                <option [value]="c.id">{{ c.label }}</option>
              }
            </select>
          </app-field>

          <div class="sm:col-span-2">
            <span class="label" id="coauthors-label">Coautores (opcional)</span>
            @if (coAuthors().length > 0) {
              <ul class="mb-2 flex flex-wrap gap-2" aria-labelledby="coauthors-label">
                @for (a of coAuthors(); track a.id) {
                  <li class="inline-flex items-center gap-1 rounded-full bg-primary-fixed py-1 pl-3 pr-1 text-sm text-primary-ink">
                    {{ a.label }}
                    <button [appTooltip]="'Quitar a ' + a.label" appTooltipPosition="top" type="button" class="btn btn-ghost btn-icon p-1" [attr.aria-label]="'Quitar a ' + a.label" (click)="removeCoAuthor(a)">
                      <app-icon name="x" class="size-4" />
                    </button>
                  </li>
                }
              </ul>
            }
            <app-combobox inputId="b-coauthor" placeholder="Agregar un coautor…" [clearOnSelect]="true" [search]="lookups.searchAuthors" (selected)="addCoAuthor($event)" />
          </div>

          <app-field label="ISBN" for="b-isbn" hint="ISBN-10 o ISBN-13, sin guiones." [error]="errorOf(bookForm.isbn)">
            <input id="b-isbn" class="input" inputmode="numeric" [formField]="bookForm.isbn" [attr.aria-invalid]="errorOf(bookForm.isbn) ? 'true' : null" [attr.aria-describedby]="errorOf(bookForm.isbn) ? 'b-isbn-error' : 'b-isbn-hint'" />
          </app-field>

          <app-field label="Editorial" for="b-publisher">
            <select id="b-publisher" class="input" [formField]="bookForm.publisherId">
              <option value="">Sin editorial</option>
              @for (p of publishers(); track p.id) {
                <option [value]="p.id">{{ p.label }}</option>
              }
            </select>
          </app-field>

          <app-field label="Año de publicación" for="b-year" [error]="errorOf(bookForm.publicationYear)">
            <input id="b-year" type="number" class="input" [formField]="bookForm.publicationYear" [attr.aria-invalid]="errorOf(bookForm.publicationYear) ? 'true' : null" [attr.aria-describedby]="errorOf(bookForm.publicationYear) ? 'b-year-error' : null" />
          </app-field>

          <app-field label="Páginas" for="b-pages" [error]="errorOf(bookForm.pages)">
            <input id="b-pages" type="number" class="input" [formField]="bookForm.pages" [attr.aria-invalid]="errorOf(bookForm.pages) ? 'true' : null" [attr.aria-describedby]="errorOf(bookForm.pages) ? 'b-pages-error' : null" />
          </app-field>

          <app-field label="Idioma" for="b-language">
            <input id="b-language" class="input" [formField]="bookForm.language" />
          </app-field>

          <app-field label="URL de la portada" for="b-cover" [error]="errorOf(bookForm.coverUrl)">
            <input id="b-cover" type="url" class="input" [formField]="bookForm.coverUrl" [attr.aria-invalid]="errorOf(bookForm.coverUrl) ? 'true' : null" [attr.aria-describedby]="errorOf(bookForm.coverUrl) ? 'b-cover-error' : null" />
          </app-field>

          <div class="sm:col-span-2">
            <app-field label="Descripción" for="b-desc" [error]="errorOf(bookForm.description)">
              <textarea id="b-desc" rows="3" class="input" [formField]="bookForm.description"></textarea>
            </app-field>
          </div>
        </form>
        <div class="mt-4">
          <app-book-digital-manager [bookId]="editing()?.id ?? null" (selection)="pendingDigital.set($event)" (changed)="list.reload()" />
        </div>
        <ng-container modal-footer>
          <button type="button" class="btn btn-secondary" (click)="formOpen.set(false)">Cancelar</button>
          <button type="submit" form="book-form" class="btn btn-primary" [disabled]="saving()">{{ saving() ? 'Guardando…' : 'Guardar' }}</button>
        </ng-container>
      </app-modal>
    }

    @if (reading(); as r) {
      <app-pdf-viewer-dialog
        [bookId]="r.id"
        [title]="r.title"
        [subtitle]="r.authorName"
        [fileName]="r.digitalFileName ?? 'libro.pdf'"
        [allowDownload]="true"
        (closed)="reading.set(null)"
      />
    }
  `,
})
export class BooksPage {
  protected readonly api = inject(ApiService);
  protected readonly auth = inject(AuthStore);
  protected readonly lookups = inject(Lookups);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly errorOf = errorOf;
  protected readonly perPage = 10;
  protected readonly search = signal('');
  protected readonly page = signal(1);
  protected readonly categoryFilter = signal('');
  protected readonly activeFilter = signal('');
  private readonly debouncedSearch = debounced(this.search);

  protected readonly categories = signal<Option[]>([]);
  protected readonly publishers = signal<Option[]>([]);

  protected readonly list = httpResource<Paginated<Book>>(() => ({
    url: this.api.url('books'),
    params: cleanParams({
      q: this.debouncedSearch(),
      categoryId: this.categoryFilter(),
      active: this.activeFilter(),
      page: this.page(),
      perPage: this.perPage,
    }),
  }));
  protected readonly data = computed(() => this.list.value());
  protected readonly rows = computed(() => this.data()?.data ?? []);
  protected readonly errorText = computed(() => (this.list.error() ? errorMessage(this.list.error()) : ''));

  protected readonly formOpen = signal(false);
  protected readonly editing = signal<Book | null>(null);
  protected readonly saving = signal(false);
  protected readonly coAuthors = signal<Option[]>([]);
  /** PDF elegido al crear un libro nuevo; se sube cuando el libro ya existe. */
  protected readonly pendingDigital = signal<PendingDigital | null>(null);
  /** Libro cuyo PDF se está leyendo. */
  protected readonly reading = signal<Book | null>(null);

  private readonly model = signal<BookModel>(emptyModel());
  protected readonly bookForm = form(
    this.model,
    (p) => {
      required(p.title, { message: 'El título es obligatorio' });
      maxLength(p.title, 200, { message: 'Máximo 200 caracteres' });
      required(p.author, { message: 'Selecciona el autor principal' });
      required(p.categoryId, { message: 'Selecciona una categoría' });
      validate(p.isbn, ({ value }) =>
        value().trim() && !ISBN.test(value().trim()) ? { kind: 'isbn', message: 'ISBN no válido (10 o 13 dígitos, sin guiones)' } : undefined,
      );
      min(p.publicationYear, 1000, { message: 'El año debe ser 1000 o posterior' });
      min(p.pages, 1, { message: 'Debe ser mayor a cero' });
      validate(p.coverUrl, ({ value }) =>
        value().trim() && !/^https?:\/\//i.test(value().trim()) ? { kind: 'url', message: 'Ingresa una URL que empiece con http:// o https://' } : undefined,
      );
    },
    { submission: { action: async () => this.save() } },
  );

  constructor() {
    void this.loadOptions();
  }

  private async loadOptions(): Promise<void> {
    try {
      const [categories, publishers] = await Promise.all([this.lookups.categories(), this.lookups.publishers()]);
      this.categories.set(categories);
      this.publishers.set(publishers);
    } catch (err) {
      this.toast.error(errorMessage(err));
    }
  }

  protected onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
    this.page.set(1);
  }

  protected onCategory(event: Event): void {
    this.categoryFilter.set((event.target as HTMLSelectElement).value);
    this.page.set(1);
  }

  protected onActive(event: Event): void {
    this.activeFilter.set((event.target as HTMLSelectElement).value);
    this.page.set(1);
  }

  protected async openForm(book: Book | null): Promise<void> {
    await this.loadOptions();
    this.pendingDigital.set(null);
    this.editing.set(book);
    if (book) {
      const [main, ...others] = book.authors;
      this.model.set({
        title: book.title,
        isbn: book.isbn ?? '',
        description: book.description ?? '',
        publicationYear: book.publicationYear,
        pages: book.pages,
        language: book.language ?? '',
        publisherId: book.publisherId ? String(book.publisherId) : '',
        categoryId: String(book.categoryId),
        coverUrl: book.coverUrl ?? '',
        author: main ? { id: main.id, label: main.name } : null,
      });
      this.coAuthors.set(others.map((a) => ({ id: a.id, label: a.name })));
    } else {
      this.model.set(emptyModel());
      this.coAuthors.set([]);
    }
    this.bookForm().reset();
    this.formOpen.set(true);
  }

  protected addCoAuthor(option: Option): void {
    if (option.id === this.model().author?.id) {
      this.toast.info('Ese autor ya es el autor principal');
      return;
    }
    this.coAuthors.update((list) => (list.some((a) => a.id === option.id) ? list : [...list, option]));
  }

  protected removeCoAuthor(option: Option): void {
    this.coAuthors.update((list) => list.filter((a) => a.id !== option.id));
  }

  private async save(): Promise<void> {
    const m = this.model();
    const body = {
      title: m.title.trim(),
      isbn: emptyToNull(m.isbn),
      description: emptyToNull(m.description),
      publicationYear: m.publicationYear,
      pages: m.pages,
      language: emptyToNull(m.language),
      publisherId: toId(m.publisherId),
      coverUrl: emptyToNull(m.coverUrl),
      authorId: m.author?.id,
      coAuthorIds: this.coAuthors().map((a) => a.id),
      categoryId: toId(m.categoryId),
    };
    this.saving.set(true);
    try {
      const book = this.editing();
      if (book) {
        await this.api.put(`books/${book.id}`, body);
      } else {
        const newId = await this.api.postForId('books', body);
        await this.attachPendingPdf(newId);
      }
      this.toast.success(book ? 'Libro actualizado correctamente' : 'Libro creado correctamente');
      this.formOpen.set(false);
      this.list.reload();
    } catch (err) {
      this.toast.error(errorMessage(err));
    } finally {
      this.saving.set(false);
    }
  }

  /** Sube el PDF elegido al crear el libro. Si falla, el libro ya existe: se avisa y se puede reintentar al editarlo. */
  private async attachPendingPdf(bookId: number | null): Promise<void> {
    const pending = this.pendingDigital();
    if (!pending) return;
    if (bookId === null) {
      this.toast.info('El libro se creó, pero no se pudo adjuntar el PDF. Súbelo editando el libro.');
      return;
    }
    const body = new FormData();
    body.append('file', pending.file);
    body.append('allowDownload', String(pending.allowDownload));
    try {
      await this.api.upload(`books/${bookId}/digital`, body);
    } catch (err) {
      this.toast.error(`El libro se creó, pero el PDF no se pudo subir: ${errorMessage(err)}`);
    }
  }

  protected async toggle(book: Book): Promise<void> {
    const action = book.active ? 'desactivar' : 'activar';
    const ok = await this.confirm.ask({
      title: `${action.charAt(0).toUpperCase()}${action.slice(1)} libro`,
      message: book.active
        ? `«${book.title}» dejará de aparecer en el catálogo para los usuarios.`
        : `«${book.title}» volverá a mostrarse en el catálogo.`,
      confirmText: action.charAt(0).toUpperCase() + action.slice(1),
    });
    if (!ok) return;
    try {
      await this.api.patch(`books/${book.id}/${book.active ? 'deactivate' : 'activate'}`);
      this.toast.success(book.active ? 'Libro desactivado' : 'Libro activado');
      this.list.reload();
    } catch (err) {
      this.toast.error(errorMessage(err));
    }
  }

  protected async remove(book: Book): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Eliminar libro',
      message: `¿Eliminar «${book.title}»? Esta acción no se puede deshacer.`,
      confirmText: 'Eliminar',
      danger: true,
    });
    if (!ok) return;
    try {
      await this.api.delete(`books/${book.id}`);
      this.toast.success('Libro eliminado');
      if (this.rows().length === 1 && this.page() > 1) this.page.update((p) => p - 1);
      this.list.reload();
    } catch (err) {
      this.toast.error(errorMessage(err));
    }
  }
}
