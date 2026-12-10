import { httpResource } from '@angular/common/http';
import { Component, computed, inject, input, signal } from '@angular/core';
import { FormField, FormRoot, disabled, form, maxLength, required, validate } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { ApiService, cleanParams } from '../../core/api';
import { AuthStore } from '../../core/auth.store';
import { Lookups } from '../../core/lookups';
import {
  Book,
  BookCopy,
  COPY_CONDITION_LABELS,
  COPY_STATUS_LABELS,
  CopyCondition,
  CopyStatus,
  Option,
  Paginated,
} from '../../core/models';
import { debounced, errorMessage, toId } from '../../core/utils';
import { LabelPipe, MoneyPipe } from '../../shared/pipes';
import { Badge, statusTone } from '../../shared/ui/badge';
import { Combobox } from '../../shared/ui/combobox';
import { ConfirmService } from '../../shared/ui/confirm';
import { Field, errorOf } from '../../shared/ui/field';
import { Icon } from '../../shared/ui/icon';
import { Modal } from '../../shared/ui/modal';
import { PageHeader } from '../../shared/ui/page-header';
import { Pagination } from '../../shared/ui/pagination';
import { State } from '../../shared/ui/state';
import { ToastService } from '../../shared/ui/toast';
import { Tooltip } from '../../shared/ui/tooltip';

interface CopyModel {
  book: Option | null;
  code: string;
  status: CopyStatus;
  condition: CopyCondition | '';
  acquisitionDate: string;
  price: number | null;
  locationId: string;
}

const emptyModel = (): CopyModel => ({
  book: null,
  code: '',
  status: 'AVAILABLE',
  condition: 'NEW',
  acquisitionDate: '',
  price: null,
  locationId: '',
});

@Component({
  selector: 'app-copies-page',
  imports: [FormRoot, FormField, Field, Combobox, Modal, PageHeader, Pagination, Badge, Icon, State, LabelPipe, MoneyPipe, Tooltip],
  template: `
    <app-page-header title="Ejemplares" subtitle="Copias físicas de cada libro, con su código, estado y ubicación.">
      <button type="button" class="btn btn-primary" (click)="openForm(null)"><app-icon name="plus" /> Nuevo ejemplar</button>
    </app-page-header>

    <section class="card">
      <div class="flex flex-wrap items-end gap-3 border-b border-outline-variant p-4">
        <div class="min-w-56 flex-1">
          <label class="label" for="copy-search">Buscar</label>
          <div class="relative">
            <app-icon name="search" class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-on-surface-variant" />
            <input id="copy-search" type="search" class="input pl-9" placeholder="Código o ubicación…" [value]="search()" (input)="onSearch($event)" />
          </div>
        </div>
        <div class="w-44">
          <label class="label" for="copy-status">Estado</label>
          <select id="copy-status" class="input" (change)="onStatus($event)">
            <option value="">Todos</option>
            @for (s of statusOptions; track s) {
              <option [value]="s">{{ s | label: statusLabels }}</option>
            }
          </select>
        </div>
        <div class="w-44">
          <label class="label" for="copy-condition">Condición</label>
          <select id="copy-condition" class="input" (change)="onCondition($event)">
            <option value="">Todas</option>
            @for (c of conditionOptions; track c) {
              <option [value]="c">{{ c | label: conditionLabels }}</option>
            }
          </select>
        </div>
      </div>

      @if (bookId()) {
        <div class="flex items-center gap-2 border-b border-outline-variant bg-primary-fixed px-4 py-2 text-sm text-primary-ink">
          <app-icon name="book" class="size-4" />
          Mostrando ejemplares de: <strong>{{ filterBook.value()?.title ?? 'libro seleccionado' }}</strong>
          <button type="button" class="btn btn-ghost btn-sm ml-auto" (click)="clearBookFilter()">Quitar filtro</button>
        </div>
      }

      @if (list.isLoading()) {
        <app-state kind="loading" />
      } @else if (list.error()) {
        <app-state kind="error" [message]="errorText()">
          <button type="button" class="btn btn-secondary mt-2" (click)="list.reload()">Reintentar</button>
        </app-state>
      } @else if (rows().length === 0) {
        <app-state icon="layers" message="No se encontraron ejemplares" />
      } @else {
        <div class="overflow-x-auto">
          <table class="data-table">
            <caption class="sr-only">Ejemplares</caption>
            <thead>
              <tr>
                <th scope="col">Código</th>
                <th scope="col">Libro</th>
                <th scope="col">Estado</th>
                <th scope="col">Condición</th>
                <th scope="col">Ubicación</th>
                <th scope="col">Precio</th>
                <th scope="col" class="text-right"><span class="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              @for (c of rows(); track c.id) {
                <tr>
                  <td class="font-mono text-xs font-semibold">{{ c.code }}</td>
                  <td>{{ c.bookTitle }}</td>
                  <td><app-badge [tone]="tone(c.status)">{{ c.status | label: statusLabels }}</app-badge></td>
                  <td>{{ c.condition | label: conditionLabels }}</td>
                  <td>{{ c.location ?? '—' }}</td>
                  <td>{{ c.price | money }}</td>
                  <td>
                    <div class="flex justify-end gap-1">
                      <button [appTooltip]="'Editar ejemplar ' + c.code" appTooltipPosition="top" type="button" class="btn btn-ghost btn-icon" [attr.aria-label]="'Editar ejemplar ' + c.code" (click)="openForm(c)"><app-icon name="edit" /></button>
                      @if (c.status === 'DAMAGED' || c.status === 'LOST') {
                        <button [appTooltip]="'Restaurar ejemplar ' + c.code" appTooltipPosition="top" type="button" class="btn btn-ghost btn-icon" [attr.aria-label]="'Restaurar ejemplar ' + c.code" (click)="restore(c)"><app-icon name="refresh" /></button>
                      }
                      @if (c.status === 'AVAILABLE' || c.status === 'RESERVED') {
                        <button [appTooltip]="'Marcar ' + c.code + ' como dañado'" appTooltipPosition="top" type="button" class="btn btn-ghost btn-icon" [attr.aria-label]="'Marcar ' + c.code + ' como dañado'" (click)="markDamaged(c)"><app-icon name="warning" /></button>
                      }
                      @if (c.status !== 'LOST' && c.status !== 'LOANED') {
                        <button [appTooltip]="'Marcar ' + c.code + ' como perdido'" appTooltipPosition="top" type="button" class="btn btn-ghost btn-icon" [attr.aria-label]="'Marcar ' + c.code + ' como perdido'" (click)="markLost(c)"><app-icon name="ban" /></button>
                      }
                      @if (auth.isAdmin()) {
                        <button [appTooltip]="'Eliminar ejemplar ' + c.code" appTooltipPosition="top" type="button" class="btn btn-ghost btn-icon text-status-danger hover:bg-error-container" [attr.aria-label]="'Eliminar ejemplar ' + c.code" (click)="remove(c)"><app-icon name="trash" /></button>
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
      <app-modal [title]="editing() ? 'Editar ejemplar' : 'Nuevo ejemplar'" size="lg" (closed)="formOpen.set(false)">
        <form id="copy-form" [formRoot]="copyForm" class="grid gap-4 sm:grid-cols-2" novalidate>
          <div class="sm:col-span-2">
            @if (editing(); as e) {
              <p class="label">Libro</p>
              <p class="rounded-lg bg-surface-container-high px-3 py-2 text-sm text-on-surface">{{ e.bookTitle }}</p>
            } @else {
              <app-field label="Libro" for="c-book" [required]="true" [error]="errorOf(copyForm.book)">
                <app-combobox inputId="c-book" placeholder="Busca un libro por título…" [search]="lookups.searchBooks" [formField]="copyForm.book" />
              </app-field>
            }
          </div>

          <app-field label="Código del ejemplar" for="c-code" [required]="true" [error]="errorOf(copyForm.code)">
            <input id="c-code" class="input" [formField]="copyForm.code" [attr.aria-invalid]="errorOf(copyForm.code) ? 'true' : null" [attr.aria-describedby]="errorOf(copyForm.code) ? 'c-code-error' : null" />
          </app-field>

          <app-field label="Condición" for="c-condition" [required]="true" [error]="errorOf(copyForm.condition)">
            <select id="c-condition" class="input" [formField]="copyForm.condition" [attr.aria-invalid]="errorOf(copyForm.condition) ? 'true' : null" [attr.aria-describedby]="errorOf(copyForm.condition) ? 'c-condition-error' : null">
              <option value="">Seleccione…</option>
              @for (c of conditionOptions; track c) {
                <option [value]="c">{{ c | label: conditionLabels }}</option>
              }
            </select>
          </app-field>

          <app-field label="Estado" for="c-status" [hint]="statusLocked() ? 'El estado lo controlan los préstamos y reservas.' : ''">
            <select id="c-status" class="input" [formField]="copyForm.status">
              @for (s of formStatusOptions(); track s) {
                <option [value]="s">{{ s | label: statusLabels }}</option>
              }
            </select>
          </app-field>

          <app-field label="Ubicación" for="c-location">
            <select id="c-location" class="input" [formField]="copyForm.locationId">
              <option value="">Sin ubicación</option>
              @for (l of locations(); track l.id) {
                <option [value]="l.id">{{ l.label }}</option>
              }
            </select>
          </app-field>

          <app-field label="Fecha de adquisición" for="c-date" [error]="errorOf(copyForm.acquisitionDate)">
            <input id="c-date" type="date" class="input" [formField]="copyForm.acquisitionDate" [attr.aria-invalid]="errorOf(copyForm.acquisitionDate) ? 'true' : null" [attr.aria-describedby]="errorOf(copyForm.acquisitionDate) ? 'c-date-error' : null" />
          </app-field>

          <app-field label="Precio (S/)" for="c-price" hint="Se usa para calcular la multa por pérdida." [error]="errorOf(copyForm.price)">
            <input id="c-price" type="number" step="0.01" class="input" [formField]="copyForm.price" [attr.aria-invalid]="errorOf(copyForm.price) ? 'true' : null" [attr.aria-describedby]="errorOf(copyForm.price) ? 'c-price-error' : 'c-price-hint'" />
          </app-field>
        </form>
        <ng-container modal-footer>
          <button type="button" class="btn btn-secondary" (click)="formOpen.set(false)">Cancelar</button>
          <button type="submit" form="copy-form" class="btn btn-primary" [disabled]="saving()">{{ saving() ? 'Guardando…' : 'Guardar' }}</button>
        </ng-container>
      </app-modal>
    }
  `,
})
export class CopiesPage {
  /** Filtro opcional por libro, desde el enlace «Ver ejemplares» (`?bookId=`). */
  readonly bookId = input<string>();

  protected readonly api = inject(ApiService);
  protected readonly auth = inject(AuthStore);
  protected readonly lookups = inject(Lookups);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly errorOf = errorOf;
  protected readonly statusLabels = COPY_STATUS_LABELS;
  protected readonly conditionLabels = COPY_CONDITION_LABELS;
  protected readonly statusOptions = Object.keys(COPY_STATUS_LABELS) as CopyStatus[];
  protected readonly conditionOptions = Object.keys(COPY_CONDITION_LABELS) as CopyCondition[];
  protected readonly tone = statusTone;

  protected readonly perPage = 10;
  protected readonly search = signal('');
  protected readonly page = signal(1);
  protected readonly statusFilter = signal('');
  protected readonly conditionFilter = signal('');
  private readonly debouncedSearch = debounced(this.search);

  protected readonly locations = signal<Option[]>([]);

  protected readonly list = httpResource<Paginated<BookCopy>>(() => ({
    url: this.api.url('book-copies'),
    params: cleanParams({
      q: this.debouncedSearch(),
      bookId: this.bookId(),
      status: this.statusFilter(),
      condition: this.conditionFilter(),
      page: this.page(),
      perPage: this.perPage,
    }),
  }));
  protected readonly filterBook = httpResource<Book>(() =>
    this.bookId() ? { url: this.api.url(`books/${this.bookId()}`) } : undefined,
  );
  protected readonly data = computed(() => this.list.value());
  protected readonly rows = computed(() => this.data()?.data ?? []);
  protected readonly errorText = computed(() => (this.list.error() ? errorMessage(this.list.error()) : ''));

  protected readonly formOpen = signal(false);
  protected readonly editing = signal<BookCopy | null>(null);
  protected readonly saving = signal(false);
  protected readonly statusLocked = computed(() => {
    const status = this.editing()?.status;
    return status === 'LOANED' || status === 'RESERVED';
  });
  protected readonly formStatusOptions = computed<CopyStatus[]>(() =>
    this.statusLocked() ? this.statusOptions : ['AVAILABLE', 'DAMAGED', 'LOST'],
  );

  private readonly model = signal<CopyModel>(emptyModel());
  protected readonly copyForm = form(
    this.model,
    (p) => {
      required(p.book, { message: 'Selecciona el libro', when: () => !this.editing() });
      required(p.code, { message: 'El código es obligatorio' });
      maxLength(p.code, 50, { message: 'Máximo 50 caracteres' });
      required(p.condition, { message: 'Selecciona la condición' });
      disabled(p.status, () => this.statusLocked());
      validate(p.price, ({ value }) =>
        value() !== null && value()! <= 0 ? { kind: 'price', message: 'El precio debe ser mayor a cero' } : undefined,
      );
      validate(p.acquisitionDate, ({ value }) =>
        value() && value() > this.today() ? { kind: 'future', message: 'La fecha no puede ser futura' } : undefined,
      );
    },
    { submission: { action: async () => this.save() } },
  );

  protected onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
    this.page.set(1);
  }

  protected onStatus(event: Event): void {
    this.statusFilter.set((event.target as HTMLSelectElement).value);
    this.page.set(1);
  }

  protected onCondition(event: Event): void {
    this.conditionFilter.set((event.target as HTMLSelectElement).value);
    this.page.set(1);
  }

  protected clearBookFilter(): void {
    void this.router.navigate([], { queryParams: { bookId: null }, queryParamsHandling: 'merge' });
    this.page.set(1);
  }

  private today(): string {
    const d = new Date();
    const pad = (n: number): string => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  protected async openForm(copy: BookCopy | null): Promise<void> {
    try {
      this.locations.set(await this.lookups.locations());
    } catch (err) {
      this.toast.error(errorMessage(err));
      return;
    }
    this.editing.set(copy);
    this.model.set(
      copy
        ? {
            book: { id: copy.bookId, label: copy.bookTitle },
            code: copy.code,
            status: copy.status,
            condition: copy.condition,
            acquisitionDate: copy.acquisitionDate ?? '',
            price: copy.price,
            locationId: copy.locationId ? String(copy.locationId) : '',
          }
        : emptyModel(),
    );
    this.copyForm().reset();
    this.formOpen.set(true);
  }

  private async save(): Promise<void> {
    const m = this.model();
    const copy = this.editing();
    const body = {
      bookId: copy ? copy.bookId : m.book?.id,
      code: m.code.trim(),
      status: m.status,
      condition: m.condition,
      acquisitionDate: m.acquisitionDate || null,
      price: m.price,
      locationId: toId(m.locationId),
    };
    this.saving.set(true);
    try {
      if (copy) await this.api.put(`book-copies/${copy.id}`, body);
      else await this.api.post('book-copies', body);
      this.toast.success(copy ? 'Ejemplar actualizado correctamente' : 'Ejemplar creado correctamente');
      this.formOpen.set(false);
      this.list.reload();
    } catch (err) {
      this.toast.error(errorMessage(err));
    } finally {
      this.saving.set(false);
    }
  }

  protected async markLost(copy: BookCopy): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Marcar como perdido',
      message: `El ejemplar ${copy.code} de «${copy.bookTitle}» dejará de estar disponible.`,
      confirmText: 'Marcar como perdido',
      danger: true,
    });
    if (ok) await this.run(() => this.api.patch(`book-copies/${copy.id}/lost`), 'Ejemplar marcado como perdido');
  }

  protected async markDamaged(copy: BookCopy): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Marcar como dañado',
      message: `El ejemplar ${copy.code} de «${copy.bookTitle}» dejará de estar disponible hasta que se restaure.`,
      confirmText: 'Marcar como dañado',
      danger: true,
    });
    if (ok) await this.run(() => this.api.patch(`book-copies/${copy.id}/damaged`), 'Ejemplar marcado como dañado');
  }

  protected async restore(copy: BookCopy): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Restaurar ejemplar',
      message: `El ejemplar ${copy.code} volverá a estar disponible (condición «Regular»). Si hay reservas en espera, se apartará para la primera.`,
      confirmText: 'Restaurar',
    });
    if (ok) await this.run(() => this.api.patch(`book-copies/${copy.id}/restore`), 'Ejemplar restaurado');
  }

  protected async remove(copy: BookCopy): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Eliminar ejemplar',
      message: `¿Eliminar el ejemplar ${copy.code}? Esta acción no se puede deshacer.`,
      confirmText: 'Eliminar',
      danger: true,
    });
    if (!ok) return;
    if (this.rows().length === 1 && this.page() > 1) this.page.update((p) => p - 1);
    await this.run(() => this.api.delete(`book-copies/${copy.id}`), 'Ejemplar eliminado');
  }

  private async run(action: () => Promise<unknown>, success: string): Promise<void> {
    try {
      await action();
      this.toast.success(success);
      this.list.reload();
    } catch (err) {
      this.toast.error(errorMessage(err));
    }
  }
}
