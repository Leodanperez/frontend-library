import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { FormField, FormRoot, form, min, required, validate } from '@angular/forms/signals';
import { ApiService, cleanParams } from '../../core/api';
import { Lookups } from '../../core/lookups';
import {
  ActiveLoan,
  LOAN_STATUS_LABELS,
  LoanRequestSummary,
  LoanStatus,
  LoanSummary,
  Option,
  Paginated,
} from '../../core/models';
import { dateInDays, debounced, emptyToNull, endOfDay, errorMessage } from '../../core/utils';
import { LabelPipe } from '../../shared/pipes';
import { Badge, statusTone } from '../../shared/ui/badge';
import { BookCover } from '../../shared/ui/book-cover';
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

type Tab = 'requests' | 'active' | 'all';
type ActionKind = 'return' | 'renew' | 'damaged' | 'lost';

interface ActionTarget {
  kind: ActionKind;
  loan: ActiveLoan;
}

const ACTION_TITLES: Record<ActionKind, string> = {
  return: 'Registrar devolución',
  renew: 'Renovar préstamo',
  damaged: 'Devolver con daño',
  lost: 'Reportar pérdida',
};

@Component({
  selector: 'app-staff-loans-page',
  imports: [DatePipe, FormRoot, FormField, Field, Combobox, Modal, PageHeader, Pagination, Badge, BookCover, Icon, State, LabelPipe, Tooltip],
  template: `
    <app-page-header title="Préstamos" subtitle="Aprueba solicitudes, registra devoluciones y consulta el historial.">
      <button type="button" class="btn btn-primary" (click)="openNewLoan()"><app-icon name="plus" /> Nuevo préstamo</button>
    </app-page-header>

    <div class="mb-4 flex gap-1 border-b border-outline-variant" role="tablist" aria-label="Secciones de préstamos">
      @for (t of tabs; track t.id) {
        <button
          type="button"
          role="tab"
          class="-mb-px border-b-2 px-4 py-2.5 text-sm font-medium"
          [class.border-primary]="tab() === t.id"
          [class.text-primary-ink]="tab() === t.id"
          [class.border-transparent]="tab() !== t.id"
          [class.text-on-surface-variant]="tab() !== t.id"
          [attr.aria-selected]="tab() === t.id"
          [attr.tabindex]="tab() === t.id ? 0 : -1"
          [id]="'tab-' + t.id"
          [attr.aria-controls]="'panel-' + t.id"
          (click)="setTab(t.id)"
          (keydown)="onTabKey($event, t.id)"
        >
          {{ t.label }}
          @if (t.id === 'requests' && pendingCount() > 0) {
            <span class="ml-1 rounded-full bg-primary-container px-2 py-0.5 text-xs font-semibold text-white">{{ pendingCount() }}</span>
          }
        </button>
      }
    </div>

    <div role="tabpanel" [id]="'panel-' + tab()" [attr.aria-labelledby]="'tab-' + tab()">
      @if (tab() === 'requests') {
        <div class="mb-4 grid gap-3 sm:grid-cols-3">
          <div class="card p-4"><p class="text-sm text-on-surface-variant">Solicitudes pendientes</p><p class="mt-1 text-2xl font-semibold text-on-surface">{{ requests.value()?.totalPending ?? 0 }}</p></div>
          <div class="card p-4"><p class="text-sm text-on-surface-variant">Aprobadas hoy</p><p class="mt-1 text-2xl font-semibold text-emerald-800">{{ requests.value()?.approvedToday ?? 0 }}</p></div>
          <div class="card p-4"><p class="text-sm text-on-surface-variant">Canceladas hoy</p><p class="mt-1 text-2xl font-semibold text-on-surface">{{ requests.value()?.rejectedToday ?? 0 }}</p></div>
        </div>
      }

      <section class="card">
        <div class="flex flex-wrap items-end gap-3 border-b border-outline-variant p-4">
          <div class="min-w-56 flex-1">
            <label class="label" for="loan-search">Buscar</label>
            <div class="relative">
              <app-icon name="search" class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-on-surface-variant" />
              <input id="loan-search" type="search" class="input pl-9" placeholder="Usuario, libro o código…" [value]="search()" (input)="onSearch($event)" />
            </div>
          </div>
          @if (tab() === 'requests') {
            <div class="w-48">
              <label class="label" for="loan-req-status">Estado</label>
              <select id="loan-req-status" class="input" (change)="onStatus($event)">
                <option value="REQUESTED">Solicitadas</option>
                <option value="PENDING">Aprobadas</option>
                <option value="CANCELLED">Canceladas</option>
              </select>
            </div>
          }
          @if (tab() === 'all') {
            <div class="w-48">
              <label class="label" for="loan-all-status">Estado</label>
              <select id="loan-all-status" class="input" (change)="onStatus($event)">
                <option value="">Todos</option>
                @for (s of allStatuses; track s) {
                  <option [value]="s">{{ s | label: statusLabels }}</option>
                }
              </select>
            </div>
          }
        </div>

        @if (loading()) {
          <app-state kind="loading" />
        } @else if (errorText()) {
          <app-state kind="error" [message]="errorText()">
            <button type="button" class="btn btn-secondary mt-2" (click)="reloadAll()">Reintentar</button>
          </app-state>
        } @else {
          @switch (tab()) {
            @case ('requests') {
              @if ((requests.value()?.requests?.data ?? []).length === 0) {
                <app-state icon="swap" message="No hay solicitudes en este estado" />
              } @else {
                <div class="overflow-x-auto">
                  <table class="data-table">
                    <caption class="sr-only">Solicitudes de préstamo</caption>
                    <thead>
                      <tr>
                        <th scope="col">Solicitante</th>
                        <th scope="col">Libro</th>
                        <th scope="col">Ejemplar</th>
                        <th scope="col">Solicitado</th>
                        <th scope="col">Vencimiento pedido</th>
                        <th scope="col" class="text-right"><span class="sr-only">Acciones</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (r of requests.value()?.requests?.data ?? []; track r.id) {
                        <tr>
                          <td>
                            <p class="font-medium text-on-surface">{{ r.studentName }}</p>
                            <p class="text-xs text-on-surface-variant">{{ r.studentEmail }}</p>
                            <p class="mt-1 flex flex-wrap gap-1">
                              <app-badge tone="blue">{{ r.studentActiveLoans }} activos</app-badge>
                              @if (r.studentOverdueLoans > 0) {
                                <app-badge tone="red">{{ r.studentOverdueLoans }} vencidos</app-badge>
                              }
                            </p>
                          </td>
                          <td>
                            <div class="flex items-center gap-3">
                              <app-book-cover [src]="r.coverUrl" [alt]="'Portada de ' + r.bookTitle" [width]="36" [height]="48" />
                              <div>
                                <p class="font-medium text-on-surface">{{ r.bookTitle }}</p>
                                <p class="text-xs text-on-surface-variant">{{ r.authorFullName }} · {{ r.availableCopies }} disp.</p>
                              </div>
                            </div>
                          </td>
                          <td>
                            <p class="font-mono text-xs font-semibold">{{ r.bookCopyCode }}</p>
                            <p class="text-xs text-on-surface-variant">{{ r.bookCopyLocation ?? 'Sin ubicación' }}</p>
                          </td>
                          <td>{{ r.loanDate | date: 'dd/MM/yyyy HH:mm' }}</td>
                          <td>{{ r.dueDate | date: 'dd/MM/yyyy' }}</td>
                          <td>
                            <div class="flex justify-end gap-1">
                              @if (r.status === 'REQUESTED') {
                                <button type="button" class="btn btn-primary btn-sm" [attr.aria-label]="'Aprobar solicitud de ' + r.studentName" (click)="approve(r.id, r.studentName, r.bookTitle)">Aprobar</button>
                                <button type="button" class="btn btn-secondary btn-sm" [attr.aria-label]="'Cancelar solicitud de ' + r.studentName" (click)="cancel(r.id, r.studentName, r.bookTitle)">Cancelar</button>
                              } @else {
                                <app-badge [tone]="tone(r.status)">{{ r.status | label: statusLabels }}</app-badge>
                              }
                            </div>
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
                <app-pagination [(page)]="page" [lastPage]="requests.value()?.requests?.lastPage ?? 1" [total]="requests.value()?.requests?.total ?? 0" [perPage]="perPage" />
              }
            }
            @case ('active') {
              @if ((active.value()?.data ?? []).length === 0) {
                <app-state icon="swap" message="No hay préstamos activos" />
              } @else {
                <div class="overflow-x-auto">
                  <table class="data-table">
                    <caption class="sr-only">Préstamos activos</caption>
                    <thead>
                      <tr>
                        <th scope="col">Libro</th>
                        <th scope="col">Usuario</th>
                        <th scope="col">Prestado</th>
                        <th scope="col">Vence</th>
                        <th scope="col">Estado</th>
                        <th scope="col" class="text-right"><span class="sr-only">Acciones</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (l of active.value()?.data ?? []; track l.id) {
                        <tr>
                          <td>
                            <div class="flex items-center gap-3">
                              <app-book-cover [src]="l.coverUrl" [alt]="'Portada de ' + l.bookTitle" [width]="36" [height]="48" />
                              <div>
                                <p class="font-medium text-on-surface">{{ l.bookTitle }}</p>
                                <p class="font-mono text-xs text-on-surface-variant">{{ l.bookCopyCode }}</p>
                              </div>
                            </div>
                          </td>
                          <td>{{ l.studentName }}</td>
                          <td>{{ l.loanDate | date: 'dd/MM/yyyy' }}</td>
                          <td [class.text-status-danger]="l.status === 'OVERDUE'" [class.font-semibold]="l.status === 'OVERDUE'">{{ l.dueDate | date: 'dd/MM/yyyy' }}</td>
                          <td><app-badge [tone]="tone(l.status)">{{ l.status | label: statusLabels }}</app-badge></td>
                          <td>
                            <div class="flex justify-end gap-1">
                              <button [appTooltip]="'Registrar devolución de ' + l.bookTitle" appTooltipPosition="top" type="button" class="btn btn-ghost btn-icon" [attr.aria-label]="'Registrar devolución de ' + l.bookTitle" (click)="openAction('return', l)"><app-icon name="check" /></button>
                              <button [appTooltip]="'Renovar ' + l.bookTitle" appTooltipPosition="top" type="button" class="btn btn-ghost btn-icon" [attr.aria-label]="'Renovar ' + l.bookTitle" (click)="openAction('renew', l)"><app-icon name="refresh" /></button>
                              <button [appTooltip]="'Devolver con daño ' + l.bookTitle" appTooltipPosition="top" type="button" class="btn btn-ghost btn-icon" [attr.aria-label]="'Devolver con daño ' + l.bookTitle" (click)="openAction('damaged', l)"><app-icon name="warning" /></button>
                              <button [appTooltip]="'Reportar pérdida de ' + l.bookTitle" appTooltipPosition="top" type="button" class="btn btn-ghost btn-icon text-status-danger hover:bg-error-container" [attr.aria-label]="'Reportar pérdida de ' + l.bookTitle" (click)="openAction('lost', l)"><app-icon name="ban" /></button>
                            </div>
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
                <app-pagination [(page)]="page" [lastPage]="active.value()?.lastPage ?? 1" [total]="active.value()?.total ?? 0" [perPage]="perPage" />
              }
            }
            @default {
              @if ((all.value()?.data ?? []).length === 0) {
                <app-state icon="swap" message="No se encontraron préstamos" />
              } @else {
                <div class="overflow-x-auto">
                  <table class="data-table">
                    <caption class="sr-only">Historial de préstamos</caption>
                    <thead>
                      <tr>
                        <th scope="col">Libro</th>
                        <th scope="col">Usuario</th>
                        <th scope="col">Prestado</th>
                        <th scope="col">Vence</th>
                        <th scope="col">Devuelto</th>
                        <th scope="col">Renov.</th>
                        <th scope="col">Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (l of all.value()?.data ?? []; track l.id) {
                        <tr>
                          <td>
                            <p class="font-medium text-on-surface">{{ l.bookTitle }}</p>
                            <p class="font-mono text-xs text-on-surface-variant">{{ l.bookCopyCode }}</p>
                          </td>
                          <td>
                            <p>{{ l.studentName }}</p>
                            <p class="text-xs text-on-surface-variant">{{ l.studentEmail }}</p>
                          </td>
                          <td>{{ l.loanDate | date: 'dd/MM/yyyy' }}</td>
                          <td>{{ l.dueDate | date: 'dd/MM/yyyy' }}</td>
                          <td>{{ l.returnDate ? (l.returnDate | date: 'dd/MM/yyyy') : '—' }}</td>
                          <td>{{ l.renewalCount }}</td>
                          <td><app-badge [tone]="tone(l.status)">{{ l.status | label: statusLabels }}</app-badge></td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
                <app-pagination [(page)]="page" [lastPage]="all.value()?.lastPage ?? 1" [total]="all.value()?.total ?? 0" [perPage]="perPage" />
              }
            }
          }
        }
      </section>
    </div>

    @if (newOpen()) {
      <app-modal title="Nuevo préstamo" subtitle="Préstamo en mostrador: queda activo de inmediato." size="lg" (closed)="newOpen.set(false)">
        <form id="new-loan-form" [formRoot]="newLoanForm" class="grid gap-4 sm:grid-cols-2" novalidate>
          <div class="sm:col-span-2">
            <app-field label="Usuario" for="nl-user" [required]="true" [error]="errorOf(newLoanForm.user)">
              <app-combobox inputId="nl-user" placeholder="Busca por nombre, correo o código…" [search]="lookups.searchUsers" [formField]="newLoanForm.user" />
            </app-field>
          </div>
          <div class="sm:col-span-2">
            <app-field label="Ejemplar disponible" for="nl-copy" [required]="true" [error]="errorOf(newLoanForm.copy)">
              <app-combobox inputId="nl-copy" placeholder="Código del ejemplar…" [search]="lookups.searchAvailableCopies" [formField]="newLoanForm.copy" />
            </app-field>
          </div>
          <app-field label="Fecha de vencimiento" for="nl-due" [required]="true" [error]="errorOf(newLoanForm.dueDate)">
            <input id="nl-due" type="date" class="input" [formField]="newLoanForm.dueDate" [attr.aria-invalid]="errorOf(newLoanForm.dueDate) ? 'true' : null" [attr.aria-describedby]="errorOf(newLoanForm.dueDate) ? 'nl-due-error' : null" />
          </app-field>
          <div class="sm:col-span-2">
            <app-field label="Observaciones" for="nl-obs">
              <textarea id="nl-obs" rows="2" class="input" [formField]="newLoanForm.observations"></textarea>
            </app-field>
          </div>
        </form>
        <ng-container modal-footer>
          <button type="button" class="btn btn-secondary" (click)="newOpen.set(false)">Cancelar</button>
          <button type="submit" form="new-loan-form" class="btn btn-primary" [disabled]="saving()">{{ saving() ? 'Guardando…' : 'Registrar préstamo' }}</button>
        </ng-container>
      </app-modal>
    }

    @if (action(); as a) {
      <app-modal [title]="titles[a.kind]" [subtitle]="a.loan.bookTitle + ' · ' + a.loan.studentName" size="md" (closed)="action.set(null)">
        <form id="action-form" [formRoot]="actionForm" class="space-y-4" novalidate>
          @switch (a.kind) {
            @case ('renew') {
              <app-field label="Días de renovación" for="ac-days" hint="Déjalo vacío para usar los días que define la política del rol." [error]="errorOf(actionForm.days)">
                <input id="ac-days" type="number" class="input" [formField]="actionForm.days" [attr.aria-invalid]="errorOf(actionForm.days) ? 'true' : null" [attr.aria-describedby]="errorOf(actionForm.days) ? 'ac-days-error' : 'ac-days-hint'" />
              </app-field>
            }
            @case ('damaged') {
              <app-field label="Monto de la multa por daño (S/)" for="ac-amount" hint="Opcional. Si es 0 o está vacío no se genera multa por daño." [error]="errorOf(actionForm.amount)">
                <input id="ac-amount" type="number" step="0.01" class="input" [formField]="actionForm.amount" [attr.aria-invalid]="errorOf(actionForm.amount) ? 'true' : null" [attr.aria-describedby]="errorOf(actionForm.amount) ? 'ac-amount-error' : 'ac-amount-hint'" />
              </app-field>
            }
            @case ('lost') {
              <app-field label="Monto de la multa por pérdida (S/)" for="ac-amount" hint="Si lo dejas vacío se usa el precio del ejemplar." [error]="errorOf(actionForm.amount)">
                <input id="ac-amount" type="number" step="0.01" class="input" [formField]="actionForm.amount" [attr.aria-invalid]="errorOf(actionForm.amount) ? 'true' : null" [attr.aria-describedby]="errorOf(actionForm.amount) ? 'ac-amount-error' : 'ac-amount-hint'" />
              </app-field>
            }
          }
          @if (a.kind !== 'renew') {
            <app-field label="Observaciones" for="ac-obs">
              <textarea id="ac-obs" rows="3" class="input" [formField]="actionForm.observations"></textarea>
            </app-field>
          }
          @if (a.kind === 'return') {
            <p class="text-sm text-on-surface-variant">Si la devolución es tardía se generará automáticamente una multa por atraso.</p>
          }
        </form>
        <ng-container modal-footer>
          <button type="button" class="btn btn-secondary" (click)="action.set(null)">Cancelar</button>
          <button type="submit" form="action-form" class="btn" [class.btn-danger]="a.kind === 'lost'" [class.btn-primary]="a.kind !== 'lost'" [disabled]="saving()">
            {{ saving() ? 'Guardando…' : titles[a.kind] }}
          </button>
        </ng-container>
      </app-modal>
    }
  `,
})
export class StaffLoansPage {
  protected readonly api = inject(ApiService);
  protected readonly lookups = inject(Lookups);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly errorOf = errorOf;
  protected readonly titles = ACTION_TITLES;
  protected readonly statusLabels = LOAN_STATUS_LABELS;
  protected readonly allStatuses = Object.keys(LOAN_STATUS_LABELS) as LoanStatus[];
  protected readonly tone = statusTone;
  protected readonly tabs: { id: Tab; label: string }[] = [
    { id: 'requests', label: 'Solicitudes' },
    { id: 'active', label: 'Activos' },
    { id: 'all', label: 'Historial' },
  ];

  protected readonly perPage = 10;
  protected readonly tab = signal<Tab>('requests');
  protected readonly search = signal('');
  protected readonly status = signal('REQUESTED');
  protected readonly page = signal(1);
  private readonly debouncedSearch = debounced(this.search);

  protected readonly requests = httpResource<LoanRequestSummary>(() =>
    this.tab() === 'requests'
      ? {
          url: this.api.url('loans/requests'),
          params: cleanParams({ status: this.status(), q: this.debouncedSearch(), page: this.page(), perPage: this.perPage }),
        }
      : undefined,
  );
  protected readonly active = httpResource<Paginated<ActiveLoan>>(() =>
    this.tab() === 'active'
      ? { url: this.api.url('loans/active'), params: cleanParams({ q: this.debouncedSearch(), page: this.page(), perPage: this.perPage }) }
      : undefined,
  );
  protected readonly all = httpResource<Paginated<LoanSummary>>(() =>
    this.tab() === 'all'
      ? {
          url: this.api.url('loans'),
          params: cleanParams({ status: this.status(), q: this.debouncedSearch(), page: this.page(), perPage: this.perPage }),
        }
      : undefined,
  );

  protected readonly pendingCount = computed(() => this.requests.value()?.totalPending ?? 0);
  protected readonly loading = computed(() =>
    this.tab() === 'requests' ? this.requests.isLoading() : this.tab() === 'active' ? this.active.isLoading() : this.all.isLoading(),
  );
  protected readonly errorText = computed(() => {
    const err = this.tab() === 'requests' ? this.requests.error() : this.tab() === 'active' ? this.active.error() : this.all.error();
    return err ? errorMessage(err) : '';
  });

  protected readonly saving = signal(false);

  // ---- Nuevo préstamo
  protected readonly newOpen = signal(false);
  private readonly newModel = signal<{ user: Option | null; copy: Option | null; dueDate: string; observations: string }>({
    user: null,
    copy: null,
    dueDate: '',
    observations: '',
  });
  protected readonly newLoanForm = form(
    this.newModel,
    (p) => {
      required(p.user, { message: 'Selecciona el usuario' });
      required(p.copy, { message: 'Selecciona un ejemplar disponible' });
      required(p.dueDate, { message: 'La fecha de vencimiento es obligatoria' });
      validate(p.dueDate, ({ value }) =>
        value() && value() <= dateInDays(0) ? { kind: 'past', message: 'Debe ser una fecha futura' } : undefined,
      );
    },
    { submission: { action: async () => this.createLoan() } },
  );

  // ---- Acciones sobre préstamos activos
  protected readonly action = signal<ActionTarget | null>(null);
  private readonly actionModel = signal<{ days: number | null; amount: number | null; observations: string }>({
    days: null,
    amount: null,
    observations: '',
  });
  protected readonly actionForm = form(
    this.actionModel,
    (p) => {
      min(p.days, 1, { message: 'Debe ser al menos 1 día' });
      min(p.amount, 0, { message: 'El monto no puede ser negativo' });
    },
    { submission: { action: async () => this.runAction() } },
  );

  protected setTab(tab: Tab): void {
    if (this.tab() === tab) return;
    this.tab.set(tab);
    this.search.set('');
    this.status.set(tab === 'requests' ? 'REQUESTED' : '');
    this.page.set(1);
  }

  protected onTabKey(event: KeyboardEvent, current: Tab): void {
    const ids = this.tabs.map((t) => t.id);
    const i = ids.indexOf(current);
    const next = event.key === 'ArrowRight' ? ids[(i + 1) % ids.length] : event.key === 'ArrowLeft' ? ids[(i - 1 + ids.length) % ids.length] : null;
    if (!next) return;
    event.preventDefault();
    this.setTab(next);
    queueMicrotask(() => document.getElementById(`tab-${next}`)?.focus());
  }

  protected onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
    this.page.set(1);
  }

  protected onStatus(event: Event): void {
    this.status.set((event.target as HTMLSelectElement).value);
    this.page.set(1);
  }

  protected reloadAll(): void {
    this.requests.reload();
    this.active.reload();
    this.all.reload();
  }

  protected async approve(id: number, student: string, book: string): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Aprobar solicitud',
      message: `Se entregará «${book}» a ${student}. El ejemplar quedará prestado.`,
      confirmText: 'Aprobar',
    });
    if (ok) await this.run(() => this.api.patch(`loans/${id}/approve`), 'Solicitud aprobada');
  }

  protected async cancel(id: number, student: string, book: string): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Cancelar solicitud',
      message: `¿Cancelar la solicitud de «${book}» de ${student}?`,
      confirmText: 'Cancelar solicitud',
      cancelText: 'Volver',
      danger: true,
    });
    if (ok) await this.run(() => this.api.patch(`loans/${id}/cancel`), 'Solicitud cancelada');
  }

  protected openNewLoan(): void {
    this.newModel.set({ user: null, copy: null, dueDate: dateInDays(14), observations: '' });
    this.newLoanForm().reset();
    this.newOpen.set(true);
  }

  private async createLoan(): Promise<void> {
    const m = this.newModel();
    this.saving.set(true);
    try {
      await this.api.post('loans', {
        bookCopyId: m.copy?.id,
        userId: m.user?.id,
        dueDate: endOfDay(m.dueDate),
        observations: emptyToNull(m.observations),
      });
      this.toast.success('Préstamo registrado correctamente');
      this.newOpen.set(false);
      this.reloadAll();
    } catch (err) {
      this.toast.error(errorMessage(err));
    } finally {
      this.saving.set(false);
    }
  }

  protected openAction(kind: ActionKind, loan: ActiveLoan): void {
    this.actionModel.set({ days: null, amount: null, observations: '' });
    this.actionForm().reset();
    this.action.set({ kind, loan });
  }

  private async runAction(): Promise<void> {
    const target = this.action();
    if (!target) return;
    const m = this.actionModel();
    const { kind, loan } = target;
    const obs = emptyToNull(m.observations);
    this.saving.set(true);
    try {
      switch (kind) {
        case 'return':
          await this.api.patch(`loans/${loan.id}/return`, { observations: obs });
          this.toast.success('Devolución registrada');
          break;
        case 'renew':
          await this.api.patch(`loans/${loan.id}/renew${m.days ? `?days=${m.days}` : ''}`);
          this.toast.success('Préstamo renovado');
          break;
        case 'damaged':
          await this.api.patch(`loans/${loan.id}/return-damaged`, { amount: m.amount, observations: obs });
          this.toast.success('Devolución con daño registrada');
          break;
        case 'lost':
          await this.api.patch(`loans/${loan.id}/lost`, { amount: m.amount, observations: obs });
          this.toast.success('Pérdida registrada y multa generada');
          break;
      }
      this.action.set(null);
      this.reloadAll();
    } catch (err) {
      this.toast.error(errorMessage(err));
    } finally {
      this.saving.set(false);
    }
  }

  private async run(action: () => Promise<unknown>, success: string): Promise<void> {
    try {
      await action();
      this.toast.success(success);
      this.reloadAll();
    } catch (err) {
      this.toast.error(errorMessage(err));
    }
  }
}
