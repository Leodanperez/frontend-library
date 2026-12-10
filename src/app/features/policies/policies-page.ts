import { httpResource } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { FormField, FormRoot, form, min, required } from '@angular/forms/signals';
import { ApiService } from '../../core/api';
import { AuthStore } from '../../core/auth.store';
import { LoanPolicy, ROLE_LABELS } from '../../core/models';
import { errorMessage } from '../../core/utils';
import { LabelPipe, MoneyPipe } from '../../shared/pipes';
import { Field, errorOf } from '../../shared/ui/field';
import { Icon } from '../../shared/ui/icon';
import { Modal } from '../../shared/ui/modal';
import { PageHeader } from '../../shared/ui/page-header';
import { State } from '../../shared/ui/state';
import { ToastService } from '../../shared/ui/toast';

@Component({
  selector: 'app-policies-page',
  imports: [FormRoot, FormField, Field, Modal, PageHeader, Icon, State, LabelPipe, MoneyPipe],
  template: `
    <app-page-header title="Políticas de préstamo" subtitle="Plazos, cupos y multas según el tipo de usuario. Se aplican automáticamente al pedir, aprobar, renovar y devolver." />

    @if (list.isLoading()) {
      <app-state kind="loading" />
    } @else if (list.error()) {
      <app-state kind="error" [message]="errorText()">
        <button type="button" class="btn btn-secondary mt-2" (click)="list.reload()">Reintentar</button>
      </app-state>
    } @else {
      <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        @for (p of policies(); track p.id) {
          <article class="card flex flex-col p-5" [attr.aria-labelledby]="'policy-' + p.id">
            <div class="flex items-start justify-between gap-2">
              <h2 class="text-lg font-semibold text-on-surface" [id]="'policy-' + p.id">{{ p.role | label: roleLabels }}</h2>
              @if (auth.isStaff()) {
                <button type="button" class="btn btn-secondary btn-sm" [attr.aria-label]="'Editar política de ' + (p.role | label: roleLabels)" (click)="openForm(p)">
                  <app-icon name="edit" class="size-4" /> Editar
                </button>
              }
            </div>
            <dl class="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <div><dt class="text-on-surface-variant">Días de préstamo</dt><dd class="font-semibold text-on-surface">{{ p.loanDays }}</dd></div>
              <div><dt class="text-on-surface-variant">Préstamos simultáneos</dt><dd class="font-semibold text-on-surface">{{ p.maxActiveLoans }}</dd></div>
              <div><dt class="text-on-surface-variant">Renovaciones</dt><dd class="font-semibold text-on-surface">{{ p.maxRenewals }}</dd></div>
              <div><dt class="text-on-surface-variant">Días por renovación</dt><dd class="font-semibold text-on-surface">{{ p.renewalDays }}</dd></div>
              <div><dt class="text-on-surface-variant">Multa por día</dt><dd class="font-semibold text-on-surface">{{ p.finePerDay | money }}</dd></div>
              <div><dt class="text-on-surface-variant">Deuda que bloquea</dt><dd class="font-semibold text-on-surface">&gt; {{ p.maxPendingFine | money }}</dd></div>
            </dl>
          </article>
        } @empty {
          <app-state icon="sliders" message="No hay políticas configuradas" />
        }
      </div>
    }

    @if (editing(); as p) {
      <app-modal [title]="'Política de ' + (p.role | label: roleLabels)" size="lg" (closed)="editing.set(null)">
        <form id="policy-form" [formRoot]="policyForm" class="grid gap-4 sm:grid-cols-2" novalidate>
          <app-field label="Días de préstamo" for="p-days" [required]="true" [error]="errorOf(policyForm.loanDays)">
            <input id="p-days" type="number" class="input" [formField]="policyForm.loanDays" [attr.aria-invalid]="errorOf(policyForm.loanDays) ? 'true' : null" [attr.aria-describedby]="errorOf(policyForm.loanDays) ? 'p-days-error' : null" />
          </app-field>
          <app-field label="Préstamos simultáneos" for="p-max" [required]="true" [error]="errorOf(policyForm.maxActiveLoans)">
            <input id="p-max" type="number" class="input" [formField]="policyForm.maxActiveLoans" [attr.aria-invalid]="errorOf(policyForm.maxActiveLoans) ? 'true' : null" [attr.aria-describedby]="errorOf(policyForm.maxActiveLoans) ? 'p-max-error' : null" />
          </app-field>
          <app-field label="Renovaciones permitidas" for="p-ren" [required]="true" [error]="errorOf(policyForm.maxRenewals)">
            <input id="p-ren" type="number" class="input" [formField]="policyForm.maxRenewals" [attr.aria-invalid]="errorOf(policyForm.maxRenewals) ? 'true' : null" [attr.aria-describedby]="errorOf(policyForm.maxRenewals) ? 'p-ren-error' : null" />
          </app-field>
          <app-field label="Días por renovación" for="p-rdays" [required]="true" [error]="errorOf(policyForm.renewalDays)">
            <input id="p-rdays" type="number" class="input" [formField]="policyForm.renewalDays" [attr.aria-invalid]="errorOf(policyForm.renewalDays) ? 'true' : null" [attr.aria-describedby]="errorOf(policyForm.renewalDays) ? 'p-rdays-error' : null" />
          </app-field>
          <app-field label="Multa por día de atraso (S/)" for="p-fine" [required]="true" [error]="errorOf(policyForm.finePerDay)">
            <input id="p-fine" type="number" step="0.01" class="input" [formField]="policyForm.finePerDay" [attr.aria-invalid]="errorOf(policyForm.finePerDay) ? 'true' : null" [attr.aria-describedby]="errorOf(policyForm.finePerDay) ? 'p-fine-error' : null" />
          </app-field>
          <app-field
            label="Deuda máxima permitida (S/)"
            for="p-debt"
            hint="Si la deuda pendiente supera este monto, se bloquean nuevos préstamos, reservas y renovaciones."
            [required]="true"
            [error]="errorOf(policyForm.maxPendingFine)"
          >
            <input id="p-debt" type="number" step="0.01" class="input" [formField]="policyForm.maxPendingFine" [attr.aria-invalid]="errorOf(policyForm.maxPendingFine) ? 'true' : null" [attr.aria-describedby]="errorOf(policyForm.maxPendingFine) ? 'p-debt-error' : 'p-debt-hint'" />
          </app-field>
        </form>
        <ng-container modal-footer>
          <button type="button" class="btn btn-secondary" (click)="editing.set(null)">Cancelar</button>
          <button type="submit" form="policy-form" class="btn btn-primary" [disabled]="saving()">{{ saving() ? 'Guardando…' : 'Guardar' }}</button>
        </ng-container>
      </app-modal>
    }
  `,
})
export class PoliciesPage {
  private readonly api = inject(ApiService);
  protected readonly auth = inject(AuthStore);
  private readonly toast = inject(ToastService);

  protected readonly errorOf = errorOf;
  protected readonly roleLabels = ROLE_LABELS;

  protected readonly list = httpResource<LoanPolicy[]>(() => ({ url: this.api.url('loan-policies') }));
  protected readonly policies = computed(() => this.list.value() ?? []);
  protected readonly errorText = computed(() => (this.list.error() ? errorMessage(this.list.error()) : ''));

  protected readonly editing = signal<LoanPolicy | null>(null);
  protected readonly saving = signal(false);

  private readonly model = signal<{
    loanDays: number | null;
    maxActiveLoans: number | null;
    maxRenewals: number | null;
    renewalDays: number | null;
    finePerDay: number | null;
    maxPendingFine: number | null;
  }>({ loanDays: null, maxActiveLoans: null, maxRenewals: null, renewalDays: null, finePerDay: null, maxPendingFine: null });

  protected readonly policyForm = form(
    this.model,
    (p) => {
      required(p.loanDays, { message: 'Ingresa los días de préstamo' });
      min(p.loanDays, 1, { message: 'Debe ser al menos 1' });
      required(p.maxActiveLoans, { message: 'Ingresa el máximo de préstamos' });
      min(p.maxActiveLoans, 1, { message: 'Debe ser al menos 1' });
      required(p.maxRenewals, { message: 'Ingresa las renovaciones permitidas' });
      min(p.maxRenewals, 0, { message: 'No puede ser negativo' });
      required(p.renewalDays, { message: 'Ingresa los días por renovación' });
      min(p.renewalDays, 1, { message: 'Debe ser al menos 1' });
      required(p.finePerDay, { message: 'Ingresa la multa por día' });
      min(p.finePerDay, 0, { message: 'No puede ser negativa' });
      required(p.maxPendingFine, { message: 'Ingresa la deuda máxima' });
      min(p.maxPendingFine, 0, { message: 'No puede ser negativa' });
    },
    { submission: { action: async () => this.save() } },
  );

  protected openForm(policy: LoanPolicy): void {
    this.model.set({
      loanDays: policy.loanDays,
      maxActiveLoans: policy.maxActiveLoans,
      maxRenewals: policy.maxRenewals,
      renewalDays: policy.renewalDays,
      finePerDay: policy.finePerDay,
      maxPendingFine: policy.maxPendingFine,
    });
    this.policyForm().reset();
    this.editing.set(policy);
  }

  private async save(): Promise<void> {
    const policy = this.editing();
    if (!policy) return;
    this.saving.set(true);
    try {
      await this.api.put(`loan-policies/${policy.id}`, this.model());
      this.toast.success('Política actualizada correctamente');
      this.editing.set(null);
      this.list.reload();
    } catch (err) {
      this.toast.error(errorMessage(err));
    } finally {
      this.saving.set(false);
    }
  }
}
