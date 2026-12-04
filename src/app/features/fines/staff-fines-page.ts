import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormField, FormRoot, form, maxLength, min, required, validate } from '@angular/forms/signals';
import { ApiService, cleanParams } from '../../core/api';
import { AuthStore } from '../../core/auth.store';
import { Lookups } from '../../core/lookups';
import {
  FINE_STATUS_LABELS,
  FINE_TYPE_LABELS,
  Fine,
  FineStatus,
  FineType,
  LOAN_STATUS_LABELS,
  LoanSummary,
  Option,
  Paginated,
} from '../../core/models';
import { emptyToNull, errorMessage } from '../../core/utils';

/** Estados de préstamo que sí implican que el libro se entregó (y por tanto se puede multar). */
const FINEABLE_STATUSES = new Set(['PENDING', 'OVERDUE', 'RETURNED', 'LOST']);
import { LabelPipe, MoneyPipe } from '../../shared/pipes';
import { Badge, statusTone } from '../../shared/ui/badge';
import { Combobox } from '../../shared/ui/combobox';
import { Field, errorOf } from '../../shared/ui/field';
import { Icon } from '../../shared/ui/icon';
import { Modal } from '../../shared/ui/modal';
import { PageHeader } from '../../shared/ui/page-header';
import { Pagination } from '../../shared/ui/pagination';
import { State } from '../../shared/ui/state';
import { ToastService } from '../../shared/ui/toast';

const PAYMENT_METHODS: Record<string, string> = {
  CASH: 'Efectivo',
  CARD: 'Tarjeta',
  TRANSFER: 'Transferencia',
  WALLET: 'Billetera digital',
};

type FineDialog = { kind: 'pay' | 'waive'; fine: Fine };

@Component({
  selector: 'app-staff-fines-page',
  imports: [DatePipe, FormRoot, FormField, Field, Combobox, Modal, PageHeader, Pagination, Badge, Icon, State, LabelPipe, MoneyPipe],
  template: `
    <app-page-header title="Multas" subtitle="Multas por atraso, pérdida o daño. Mientras exista deuda, el usuario no puede pedir nuevos préstamos.">
      <button type="button" class="btn btn-primary" (click)="openNew()"><app-icon name="plus" /> Nueva multa</button>
    </app-page-header>

    <section class="card">
      <div class="flex flex-wrap items-end gap-3 border-b border-outline-variant p-4">
        <div class="min-w-64 flex-1">
          <label class="label" for="fine-user">Usuario</label>
          <app-combobox inputId="fine-user" placeholder="Todos los usuarios" [search]="lookups.searchUsers" [value]="userFilter()" (valueChange)="onUser($event)" />
        </div>
        <div class="w-44">
          <label class="label" for="fine-status">Estado</label>
          <select id="fine-status" class="input" (change)="onStatus($event)">
            <option value="">Todos</option>
            @for (s of statuses; track s) {
              <option [value]="s">{{ s | label: statusLabels }}</option>
            }
          </select>
        </div>
        <div class="w-44">
          <label class="label" for="fine-type">Tipo</label>
          <select id="fine-type" class="input" (change)="onType($event)">
            <option value="">Todos</option>
            @for (t of types; track t) {
              <option [value]="t">{{ t | label: typeLabels }}</option>
            }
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
        <app-state icon="cash" message="No se encontraron multas" />
      } @else {
        <div class="overflow-x-auto">
          <table class="data-table">
            <caption class="sr-only">Multas</caption>
            <thead>
              <tr>
                <th scope="col">Usuario</th>
                <th scope="col">Tipo</th>
                <th scope="col">Detalle</th>
                <th scope="col">Monto</th>
                <th scope="col">Estado</th>
                <th scope="col">Emitida</th>
                <th scope="col" class="text-right"><span class="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              @for (f of rows(); track f.id) {
                <tr>
                  <td>
                    <p class="font-medium text-on-surface">{{ f.userName }}</p>
                    <p class="text-xs text-on-surface-variant">{{ f.userEmail }}</p>
                  </td>
                  <td>{{ f.type | label: typeLabels }}</td>
                  <td class="max-w-64">
                    @if (f.bookTitle) {
                      <p class="truncate text-on-surface">{{ f.bookTitle }}</p>
                    }
                    <p class="truncate text-xs text-on-surface-variant">{{ f.reason ?? '—' }}</p>
                  </td>
                  <td class="font-semibold">{{ f.amount | money }}</td>
                  <td>
                    <app-badge [tone]="tone(f.status)">{{ f.status | label: statusLabels }}</app-badge>
                    @if (f.paymentMethod) {
                      <p class="mt-1 text-xs text-on-surface-variant">{{ methodLabel(f.paymentMethod) }}{{ f.paymentReference ? ' · ' + f.paymentReference : '' }}</p>
                    }
                  </td>
                  <td>{{ f.issuedAt | date: 'dd/MM/yyyy' }}</td>
                  <td>
                    <div class="flex justify-end gap-1">
                      @if (f.status === 'PENDING') {
                        <button type="button" class="btn btn-primary btn-sm" [attr.aria-label]="'Registrar pago de multa de ' + f.userName" (click)="openDialog('pay', f)">Cobrar</button>
                        @if (auth.isAdmin()) {
                          <button type="button" class="btn btn-secondary btn-sm" [attr.aria-label]="'Condonar multa de ' + f.userName" (click)="openDialog('waive', f)">Condonar</button>
                        }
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

    @if (newOpen()) {
      <app-modal title="Nueva multa" subtitle="Solo se puede multar a un usuario por un préstamo suyo que se haya entregado. Las multas por atraso, pérdida y daño se generan solas desde Préstamos." size="lg" (closed)="newOpen.set(false)">
        <form id="new-fine-form" [formRoot]="newForm" class="grid gap-4 sm:grid-cols-2" novalidate>
          <div class="sm:col-span-2">
            <app-field label="Usuario" for="nf-user" [required]="true" [error]="errorOf(newForm.user)">
              <app-combobox inputId="nf-user" placeholder="Busca por nombre, correo o código…" [search]="lookups.searchUsers" [formField]="newForm.user" />
            </app-field>
          </div>
          <div class="sm:col-span-2">
            <app-field
              label="Préstamo que origina la multa"
              for="nf-loan"
              [required]="true"
              [hint]="loanHint()"
              [error]="errorOf(newForm.loan)"
            >
              <select id="nf-loan" class="input" [formField]="newForm.loan" [attr.aria-invalid]="errorOf(newForm.loan) ? 'true' : null" [attr.aria-describedby]="errorOf(newForm.loan) ? 'nf-loan-error' : 'nf-loan-hint'">
                <option value="">{{ loanOptions().length ? 'Seleccione un préstamo…' : '—' }}</option>
                @for (l of loanOptions(); track l.id) {
                  <option [value]="l.id">{{ l.label }}</option>
                }
              </select>
            </app-field>
          </div>
          <app-field label="Tipo" for="nf-type" [required]="true">
            <select id="nf-type" class="input" [formField]="newForm.type">
              @for (t of types; track t) {
                <option [value]="t">{{ t | label: typeLabels }}</option>
              }
            </select>
          </app-field>
          <app-field label="Monto (S/)" for="nf-amount" [required]="true" [error]="errorOf(newForm.amount)">
            <input id="nf-amount" type="number" step="0.01" class="input" [formField]="newForm.amount" [attr.aria-invalid]="errorOf(newForm.amount) ? 'true' : null" [attr.aria-describedby]="errorOf(newForm.amount) ? 'nf-amount-error' : null" />
          </app-field>
          <div class="sm:col-span-2">
            <app-field label="Motivo" for="nf-reason" [error]="errorOf(newForm.reason)">
              <textarea id="nf-reason" rows="2" class="input" [formField]="newForm.reason"></textarea>
            </app-field>
          </div>
        </form>
        <ng-container modal-footer>
          <button type="button" class="btn btn-secondary" (click)="newOpen.set(false)">Cancelar</button>
          <button type="submit" form="new-fine-form" class="btn btn-primary" [disabled]="saving()">{{ saving() ? 'Guardando…' : 'Registrar multa' }}</button>
        </ng-container>
      </app-modal>
    }

    @if (dialog(); as d) {
      <app-modal [title]="d.kind === 'pay' ? 'Registrar pago' : 'Condonar multa'" [subtitle]="d.fine.userName + ' · ' + (d.fine.amount | money)" size="md" (closed)="dialog.set(null)">
        @if (d.kind === 'pay') {
          <form id="fine-dialog-form" [formRoot]="payForm" class="space-y-4" novalidate>
            <app-field label="Método de pago" for="pay-method" [required]="true">
              <select id="pay-method" class="input" [formField]="payForm.method">
                @for (m of methodKeys; track m) {
                  <option [value]="m">{{ methodLabel(m) }}</option>
                }
              </select>
            </app-field>
            <app-field label="Referencia o número de recibo" for="pay-ref" [error]="errorOf(payForm.reference)">
              <input id="pay-ref" class="input" [formField]="payForm.reference" [attr.aria-invalid]="errorOf(payForm.reference) ? 'true' : null" [attr.aria-describedby]="errorOf(payForm.reference) ? 'pay-ref-error' : null" />
            </app-field>
          </form>
        } @else {
          <form id="fine-dialog-form" [formRoot]="waiveForm" class="space-y-4" novalidate>
            <p class="text-sm text-on-surface-variant">La multa dejará de contar como deuda del usuario. Esta acción queda registrada en la auditoría.</p>
            <app-field label="Motivo de la condonación" for="waive-reason" [required]="true" [error]="errorOf(waiveForm.reason)">
              <textarea id="waive-reason" rows="3" class="input" [formField]="waiveForm.reason" [attr.aria-invalid]="errorOf(waiveForm.reason) ? 'true' : null" [attr.aria-describedby]="errorOf(waiveForm.reason) ? 'waive-reason-error' : null"></textarea>
            </app-field>
          </form>
        }
        <ng-container modal-footer>
          <button type="button" class="btn btn-secondary" (click)="dialog.set(null)">Cancelar</button>
          <button type="submit" form="fine-dialog-form" class="btn btn-primary" [disabled]="saving()">
            {{ saving() ? 'Guardando…' : d.kind === 'pay' ? 'Registrar pago' : 'Condonar' }}
          </button>
        </ng-container>
      </app-modal>
    }
  `,
})
export class StaffFinesPage {
  protected readonly api = inject(ApiService);
  protected readonly auth = inject(AuthStore);
  protected readonly lookups = inject(Lookups);
  private readonly toast = inject(ToastService);

  protected readonly errorOf = errorOf;
  protected readonly statusLabels = FINE_STATUS_LABELS;
  protected readonly typeLabels = FINE_TYPE_LABELS;
  protected readonly statuses = Object.keys(FINE_STATUS_LABELS) as FineStatus[];
  protected readonly types = Object.keys(FINE_TYPE_LABELS) as FineType[];
  protected readonly methodKeys = Object.keys(PAYMENT_METHODS);
  protected readonly tone = statusTone;

  protected readonly perPage = 10;
  protected readonly page = signal(1);
  protected readonly userFilter = signal<Option | null>(null);
  protected readonly statusFilter = signal('');
  protected readonly typeFilter = signal('');

  protected readonly list = httpResource<Paginated<Fine>>(() => ({
    url: this.api.url('fines'),
    params: cleanParams({
      userId: this.userFilter()?.id,
      status: this.statusFilter(),
      type: this.typeFilter(),
      page: this.page(),
      perPage: this.perPage,
    }),
  }));
  protected readonly data = computed(() => this.list.value());
  protected readonly rows = computed(() => this.data()?.data ?? []);
  protected readonly errorText = computed(() => (this.list.error() ? errorMessage(this.list.error()) : ''));
  protected readonly saving = signal(false);

  // ---- Nueva multa
  protected readonly newOpen = signal(false);
  /** Solo cambia cuando se elige otro usuario (no al editar los demás campos). */
  private readonly selectedUserId = computed(() => this.newModel().user?.id ?? null);
  protected readonly loanOptions = signal<Option[]>([]);
  protected readonly loanHint = signal('Primero elige el usuario.');
  private readonly newModel = signal<{ user: Option | null; loan: string; type: FineType; amount: number | null; reason: string }>({
    user: null,
    loan: '',
    type: 'OTHER',
    amount: null,
    reason: '',
  });
  protected readonly newForm = form(
    this.newModel,
    (p) => {
      required(p.user, { message: 'Selecciona el usuario' });
      required(p.loan, { message: 'Selecciona el préstamo que origina la multa' });
      required(p.amount, { message: 'Ingresa el monto' });
      min(p.amount, 0.01, { message: 'El monto debe ser mayor a cero' });
      maxLength(p.reason, 500, { message: 'Máximo 500 caracteres' });
    },
    { submission: { action: async () => this.createFine() } },
  );

  // ---- Cobrar / condonar
  protected readonly dialog = signal<FineDialog | null>(null);
  private readonly payModel = signal({ method: 'CASH', reference: '' });
  protected readonly payForm = form(
    this.payModel,
    (p) => {
      maxLength(p.reference, 100, { message: 'Máximo 100 caracteres' });
    },
    { submission: { action: async () => this.pay() } },
  );
  private readonly waiveModel = signal({ reason: '' });
  protected readonly waiveForm = form(
    this.waiveModel,
    (p) => {
      required(p.reason, { message: 'Indica el motivo' });
      validate(p.reason, ({ value }) =>
        value().length > 500 ? { kind: 'max', message: 'Máximo 500 caracteres' } : undefined,
      );
    },
    { submission: { action: async () => this.waive() } },
  );

  constructor() {
    // Al elegir otro usuario se cargan solo sus préstamos entregados.
    effect(() => {
      const userId = this.selectedUserId();
      untracked(() => void this.loadLoans(userId));
    });
  }

  private async loadLoans(userId: number | null): Promise<void> {
    this.newModel.update((m) => (m.loan ? { ...m, loan: '' } : m));
    if (userId === null) {
      this.loanOptions.set([]);
      this.loanHint.set('Primero elige el usuario.');
      return;
    }
    try {
      const res = await this.api.get<Paginated<LoanSummary>>('loans', { userId, perPage: 100 });
      const eligible = res.data.filter((l) => FINEABLE_STATUSES.has(l.status));
      this.loanOptions.set(
        eligible.map((l) => ({ id: l.id, label: `#${l.id} · ${l.bookTitle} · ${LOAN_STATUS_LABELS[l.status]}` })),
      );
      this.loanHint.set(eligible.length ? '' : 'Este usuario no tiene préstamos entregados, por lo que no se le puede registrar una multa.');
    } catch (err) {
      this.loanOptions.set([]);
      this.toast.error(errorMessage(err));
    }
  }

  protected methodLabel(code: string): string {
    return PAYMENT_METHODS[code] ?? code;
  }

  protected onUser(option: Option | null): void {
    this.userFilter.set(option);
    this.page.set(1);
  }

  protected onStatus(event: Event): void {
    this.statusFilter.set((event.target as HTMLSelectElement).value);
    this.page.set(1);
  }

  protected onType(event: Event): void {
    this.typeFilter.set((event.target as HTMLSelectElement).value);
    this.page.set(1);
  }

  protected openNew(): void {
    this.newModel.set({ user: null, loan: '', type: 'OTHER', amount: null, reason: '' });
    this.loanOptions.set([]);
    this.newForm().reset();
    this.newOpen.set(true);
  }

  private async createFine(): Promise<void> {
    const m = this.newModel();
    this.saving.set(true);
    try {
      await this.api.post('fines', {
        userId: m.user?.id,
        loanId: Number(m.loan),
        type: m.type,
        amount: m.amount,
        reason: emptyToNull(m.reason),
      });
      this.toast.success('Multa registrada');
      this.newOpen.set(false);
      this.list.reload();
    } catch (err) {
      this.toast.error(errorMessage(err));
    } finally {
      this.saving.set(false);
    }
  }

  protected openDialog(kind: 'pay' | 'waive', fine: Fine): void {
    this.payModel.set({ method: 'CASH', reference: '' });
    this.waiveModel.set({ reason: '' });
    this.payForm().reset();
    this.waiveForm().reset();
    this.dialog.set({ kind, fine });
  }

  private async pay(): Promise<void> {
    const d = this.dialog();
    if (!d) return;
    const m = this.payModel();
    await this.submit(() => this.api.patch(`fines/${d.fine.id}/pay`, { paymentMethod: m.method, paymentReference: emptyToNull(m.reference) }), 'Pago registrado');
  }

  private async waive(): Promise<void> {
    const d = this.dialog();
    if (!d) return;
    await this.submit(() => this.api.patch(`fines/${d.fine.id}/waive`, { reason: this.waiveModel().reason.trim() }), 'Multa condonada');
  }

  private async submit(action: () => Promise<unknown>, success: string): Promise<void> {
    this.saving.set(true);
    try {
      await action();
      this.toast.success(success);
      this.dialog.set(null);
      this.list.reload();
    } catch (err) {
      this.toast.error(errorMessage(err));
    } finally {
      this.saving.set(false);
    }
  }
}
