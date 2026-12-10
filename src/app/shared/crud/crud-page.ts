import { httpResource } from '@angular/common/http';
import { Component, computed, inject, input, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';
import { ApiService, cleanParams } from '@core/api';
import { AuthStore } from '@core/auth.store';
import { Lookups } from '@core/lookups';
import { Option, Paginated } from '@core/models';
import { debounced, errorMessage } from '@core/utils';
import { Badge } from '@shared/ui/badge';
import { ConfirmService } from '@shared/ui/confirm';
import { Icon } from '@shared/ui/icon';
import { Modal } from '@shared/ui/modal';
import { PageHeader } from '@shared/ui/page-header';
import { Pagination } from '@shared/ui/pagination';
import { State } from '@shared/ui/state';
import { ToastService } from '@shared/ui/toast';
import { CrudConfig, CrudField, CrudRow, RawValues } from './crud.types';
import { Tooltip } from '@shared/ui/tooltip';

/**
 * Pantalla de mantenimiento genérica: búsqueda, filtros, paginación, alta/edición en diálogo,
 * activar/desactivar y eliminar. Cada catálogo la usa con su propia `CrudConfig` (ver `data.config` en las rutas).
 */
@Component({
  selector: 'app-crud-page',
  imports: [ReactiveFormsModule, PageHeader, Modal, Pagination, Badge, Icon, State, Tooltip],
  template: `
    <app-page-header [title]="cfg().title" [subtitle]="cfg().subtitle">
      @if (canWrite()) {
        <button type="button" class="btn btn-primary" (click)="openForm(null)">
          <app-icon name="plus" /> Nuev{{ sfx() }} {{ cfg().singular }}
        </button>
      }
    </app-page-header>

    <section class="card">
      <div class="flex flex-wrap items-end gap-3 border-b border-outline-variant p-4">
        <div class="min-w-56 flex-1">
          <label class="label" for="crud-search">Buscar</label>
          <div class="relative">
            <app-icon name="search" class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-on-surface-variant" />
            <input
              id="crud-search"
              type="search"
              class="input pl-9"
              [placeholder]="cfg().searchPlaceholder"
              [value]="search()"
              (input)="onSearch($event)"
            />
          </div>
        </div>
        @for (f of cfg().filters ?? []; track f.key) {
          <div class="w-52">
            <label class="label" [for]="'filter-' + f.key">{{ f.label }}</label>
            <select class="input" [id]="'filter-' + f.key" (change)="onFilter(f.key, $event)">
              <option value="">Todas</option>
              @for (o of filterOptions()[f.key] ?? []; track o.id) {
                <option [value]="o.id">{{ o.label }}</option>
              }
            </select>
          </div>
        }
        @if (cfg().toggleable) {
          <div class="w-40">
            <label class="label" for="crud-active">Estado</label>
            <select class="input" id="crud-active" (change)="onActiveFilter($event)">
              <option value="">Todos</option>
              <option value="true">Activos</option>
              <option value="false">Inactivos</option>
            </select>
          </div>
        }
      </div>

      @if (list.isLoading()) {
        <app-state kind="loading" />
      } @else if (list.error()) {
        <app-state kind="error" [message]="loadError()">
          <button type="button" class="btn btn-secondary mt-2" (click)="list.reload()">Reintentar</button>
        </app-state>
      } @else if (rows().length === 0) {
        <app-state [icon]="cfg().icon" message="No se encontraron registros" />
      } @else {
        <div class="overflow-x-auto">
          <table class="data-table">
            <caption class="sr-only">{{ cfg().title }}</caption>
            <thead>
              <tr>
                @for (c of cfg().columns; track c.header) {
                  <th scope="col">{{ c.header }}</th>
                }
                @if (cfg().toggleable) {
                  <th scope="col">Estado</th>
                }
                <th scope="col" class="text-right"><span class="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              @for (row of rows(); track row.id) {
                <tr>
                  @for (c of cfg().columns; track c.header) {
                    <td>{{ c.cell(row) }}</td>
                  }
                  @if (cfg().toggleable) {
                    <td>
                      <app-badge [tone]="row.active ? 'green' : 'slate'">{{ row.active ? 'Activo' : 'Inactivo' }}</app-badge>
                    </td>
                  }
                  <td>
                    <div class="flex justify-end gap-1">
                      @if (canWrite()) {
                        <button [appTooltip]="'Editar ' + cfg().nameOf(row)" appTooltipPosition="top" type="button" class="btn btn-ghost btn-icon" [attr.aria-label]="'Editar ' + cfg().nameOf(row)" (click)="openForm(row)">
                          <app-icon name="edit" />
                        </button>
                        @if (cfg().toggleable) {
                          <button [appTooltip]="(row.active ? 'Desactivar ' : 'Activar ') + cfg().nameOf(row)" appTooltipPosition="top"
                            type="button"
                            class="btn btn-ghost btn-icon"
                            [attr.aria-label]="(row.active ? 'Desactivar ' : 'Activar ') + cfg().nameOf(row)"
                            (click)="toggle(row)"
                          >
                            <app-icon [name]="row.active ? 'ban' : 'check'" />
                          </button>
                        }
                      }
                      @if (canDelete()) {
                        <button [appTooltip]="'Eliminar ' + cfg().nameOf(row)" appTooltipPosition="top"
                          type="button"
                          class="btn btn-ghost btn-icon text-status-danger hover:bg-error-container"
                          [attr.aria-label]="'Eliminar ' + cfg().nameOf(row)"
                          (click)="remove(row)"
                        >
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
      <app-modal [title]="(editing() ? 'Editar ' : 'Nuev' + sfx() + ' ') + cfg().singular" size="lg" (closed)="formOpen.set(false)">
        @if (form(); as fg) {
          <form id="crud-form" [formGroup]="fg" (ngSubmit)="save()" class="grid gap-4 sm:grid-cols-2" novalidate>
            @for (f of cfg().fields; track f.key) {
              <div [class.sm:col-span-2]="f.wide || f.type === 'textarea'">
                <label class="label" [for]="'f-' + f.key">
                  {{ f.label }}
                  @if (f.required) {
                    <span class="text-status-danger" aria-hidden="true"> *</span>
                    <span class="sr-only">(obligatorio)</span>
                  }
                </label>
                @switch (f.type) {
                  @case ('textarea') {
                    <textarea
                      class="input"
                      rows="3"
                      [id]="'f-' + f.key"
                      [formControlName]="f.key"
                      [attr.aria-invalid]="errorFor(f) ? 'true' : null"
                      [attr.aria-describedby]="describedBy(f)"
                    ></textarea>
                  }
                  @case ('select') {
                    <select
                      class="input"
                      [id]="'f-' + f.key"
                      [formControlName]="f.key"
                      [attr.aria-invalid]="errorFor(f) ? 'true' : null"
                      [attr.aria-describedby]="describedBy(f)"
                    >
                      <option value="">Seleccione…</option>
                      @for (o of options()[f.key] ?? []; track o.id) {
                        <option [value]="o.id">{{ o.label }}</option>
                      }
                    </select>
                  }
                  @default {
                    <input
                      class="input"
                      [type]="f.type"
                      [id]="'f-' + f.key"
                      [formControlName]="f.key"
                      [attr.maxlength]="f.maxLength ?? null"
                      [attr.min]="f.min ?? null"
                      [attr.max]="f.max ?? null"
                      [attr.aria-invalid]="errorFor(f) ? 'true' : null"
                      [attr.aria-describedby]="describedBy(f)"
                    />
                  }
                }
                @if (errorFor(f); as err) {
                  <p class="mt-1 text-xs font-medium text-status-danger" role="alert" [id]="'f-' + f.key + '-error'">{{ err }}</p>
                } @else if (f.hint) {
                  <p class="mt-1 text-xs text-on-surface-variant" [id]="'f-' + f.key + '-hint'">{{ f.hint }}</p>
                }
              </div>
            }
          </form>
        }
        <ng-container modal-footer>
          <button type="button" class="btn btn-secondary" (click)="formOpen.set(false)">Cancelar</button>
          <button type="submit" form="crud-form" class="btn btn-primary" [disabled]="saving()">
            {{ saving() ? 'Guardando…' : 'Guardar' }}
          </button>
        </ng-container>
      </app-modal>
    }
  `,
})
export class CrudPage {
  /** Llega desde `data.config` de la ruta. */
  readonly config = input.required<CrudConfig>();
  protected readonly cfg = this.config;

  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthStore);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly lookups = inject(Lookups);

  protected readonly perPage = 10;
  protected readonly search = signal('');
  protected readonly page = signal(1);
  protected readonly activeFilter = signal('');
  protected readonly filterValues = signal<Record<string, string>>({});
  protected readonly filterOptions = signal<Record<string, Option[]>>({});
  private readonly debouncedSearch = debounced(this.search);

  protected readonly list = httpResource<Paginated<CrudRow>>(() => ({
    url: this.api.url(this.cfg().path),
    params: cleanParams({
      q: this.debouncedSearch(),
      active: this.activeFilter(),
      page: this.page(),
      perPage: this.perPage,
      ...this.filterValues(),
    }),
  }));

  protected readonly data = computed(() => this.list.value());
  protected readonly rows = computed(() => this.data()?.data ?? []);
  protected readonly loadError = computed(() => (this.list.error() ? errorMessage(this.list.error()) : ''));

  protected readonly sfx = computed(() => (this.cfg().feminine ? 'a' : 'o'));

  protected readonly canWrite = computed(() => this.cfg().writeRoles.includes(this.auth.role()!));
  protected readonly canDelete = computed(() => this.cfg().deleteRoles.includes(this.auth.role()!));

  protected readonly formOpen = signal(false);
  protected readonly editing = signal<CrudRow | null>(null);
  protected readonly form = signal<FormGroup | null>(null);
  protected readonly options = signal<Record<string, Option[]>>({});
  protected readonly saving = signal(false);

  constructor() {
    queueMicrotask(() => void this.loadFilterOptions());
  }

  private async loadFilterOptions(): Promise<void> {
    const result: Record<string, Option[]> = {};
    for (const f of this.cfg().filters ?? []) result[f.key] = await f.options().catch(() => []);
    this.filterOptions.set(result);
  }

  protected onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
    this.page.set(1);
  }

  protected onActiveFilter(event: Event): void {
    this.activeFilter.set((event.target as HTMLSelectElement).value);
    this.page.set(1);
  }

  protected onFilter(key: string, event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.filterValues.update((v) => ({ ...v, [key]: value }));
    this.page.set(1);
  }

  protected async openForm(row: CrudRow | null): Promise<void> {
    const optionMap: Record<string, Option[]> = {};
    try {
      for (const f of this.cfg().fields) {
        if (f.type === 'select' && f.options) optionMap[f.key] = await f.options();
      }
    } catch (err) {
      this.toast.error(errorMessage(err));
      return;
    }
    this.options.set(optionMap);
    this.editing.set(row);
    this.form.set(this.buildForm(this.cfg().toForm(row)));
    this.formOpen.set(true);
  }

  private buildForm(initial: RawValues): FormGroup {
    const controls: Record<string, FormControl<string | number | null>> = {};
    for (const f of this.cfg().fields) {
      const validators: ValidatorFn[] = [];
      if (f.required) validators.push(Validators.required);
      if (f.maxLength) validators.push(Validators.maxLength(f.maxLength));
      if (f.min !== undefined) validators.push(Validators.min(f.min));
      if (f.max !== undefined) validators.push(Validators.max(f.max));
      if (f.type === 'email') validators.push(Validators.email);
      const value = initial[f.key] ?? (f.type === 'number' ? null : '');
      controls[f.key] = new FormControl<string | number | null>(value, validators);
    }
    return new FormGroup(controls);
  }

  protected errorFor(f: CrudField): string | null {
    const control = this.form()?.get(f.key);
    if (!control?.touched || !control.errors) return null;
    const e = control.errors;
    if (e['required']) return 'Este campo es obligatorio';
    if (e['maxlength']) return `Máximo ${f.maxLength} caracteres`;
    if (e['email']) return 'Ingresa un correo válido';
    if (e['min']) return `El valor mínimo es ${f.min}`;
    if (e['max']) return `El valor máximo es ${f.max}`;
    return 'Valor no válido';
  }

  protected describedBy(f: CrudField): string | null {
    if (this.errorFor(f)) return `f-${f.key}-error`;
    return f.hint ? `f-${f.key}-hint` : null;
  }

  protected async save(): Promise<void> {
    const fg = this.form();
    if (!fg) return;
    if (fg.invalid) {
      fg.markAllAsTouched();
      return;
    }
    const row = this.editing();
    const body = this.cfg().toPayload(fg.getRawValue() as RawValues);
    this.saving.set(true);
    try {
      if (row) await this.api.put(`${this.cfg().path}/${row.id}`, body);
      else await this.api.post(this.cfg().path, body);
      this.toast.success(row ? `${this.capitalized()} actualizad${this.sfx()} correctamente` : `${this.capitalized()} cread${this.sfx()} correctamente`);
      this.afterMutation();
      this.formOpen.set(false);
    } catch (err) {
      this.toast.error(errorMessage(err));
    } finally {
      this.saving.set(false);
    }
  }

  protected async toggle(row: CrudRow): Promise<void> {
    const name = this.cfg().nameOf(row);
    const action = row.active ? 'desactivar' : 'activar';
    const ok = await this.confirm.ask({
      title: `${action.charAt(0).toUpperCase()}${action.slice(1)} ${this.cfg().singular}`,
      message: `¿Seguro que deseas ${action} «${name}»?`,
      confirmText: action.charAt(0).toUpperCase() + action.slice(1),
    });
    if (!ok) return;
    try {
      await this.api.patch(`${this.cfg().path}/${row.id}/${row.active ? 'deactivate' : 'activate'}`);
      this.toast.success(`${this.capitalized()} ${row.active ? 'desactivad' + this.sfx() : 'activad' + this.sfx()}`);
      this.afterMutation();
    } catch (err) {
      this.toast.error(errorMessage(err));
    }
  }

  protected async remove(row: CrudRow): Promise<void> {
    const ok = await this.confirm.ask({
      title: `Eliminar ${this.cfg().singular}`,
      message: `¿Eliminar «${this.cfg().nameOf(row)}»? ${this.cfg().deleteWarning ?? 'Esta acción no se puede deshacer.'}`,
      confirmText: 'Eliminar',
      danger: true,
    });
    if (!ok) return;
    try {
      await this.api.delete(`${this.cfg().path}/${row.id}`);
      this.toast.success(`${this.capitalized()} eliminad${this.sfx()}`);
      if (this.rows().length === 1 && this.page() > 1) this.page.update((p) => p - 1);
      this.afterMutation();
    } catch (err) {
      this.toast.error(errorMessage(err));
    }
  }

  private afterMutation(): void {
    this.lookups.invalidate();
    this.list.reload();
  }

  private capitalized(): string {
    const s = this.cfg().singular;
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
}
