import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { ApiService, cleanParams } from '../../core/api';
import { FINE_STATUS_LABELS, FINE_TYPE_LABELS, Fine, FineStatus, Paginated } from '../../core/models';
import { errorMessage } from '../../core/utils';
import { LabelPipe, MoneyPipe } from '../../shared/pipes';
import { Badge, statusTone } from '../../shared/ui/badge';
import { Icon } from '../../shared/ui/icon';
import { PageHeader } from '../../shared/ui/page-header';
import { Pagination } from '../../shared/ui/pagination';
import { State } from '../../shared/ui/state';

@Component({
  selector: 'app-my-fines-page',
  imports: [DatePipe, PageHeader, Pagination, Badge, Icon, State, LabelPipe, MoneyPipe],
  template: `
    <app-page-header title="Mis multas" subtitle="Las multas se pagan en el mostrador de la biblioteca." />

    <section class="mb-6 grid gap-4 sm:grid-cols-2" aria-label="Resumen de deuda">
      <article class="card flex items-center gap-4 p-5" [class.border-amber-300]="debt() > 0" [class.bg-amber-50]="debt() > 0">
        <span class="grid size-11 place-items-center rounded-xl" [class]="debt() > 0 ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-800'">
          <app-icon [name]="debt() > 0 ? 'warning' : 'check'" class="size-6" />
        </span>
        <div>
          <p class="text-sm text-slate-700">Deuda pendiente</p>
          <p class="text-2xl font-semibold text-slate-900">{{ debt() | money }}</p>
        </div>
      </article>
      @if (debt() > 0) {
        <article class="card p-5 text-sm text-slate-800">
          <p class="font-medium text-slate-900">¿Qué implica tener multas pendientes?</p>
          <p class="mt-1">No podrás pedir libros, reservar ni renovar hasta regularizar la deuda con el personal de biblioteca.</p>
        </article>
      }
    </section>

    <section class="card">
      <div class="border-b border-slate-200 p-4">
        <label class="label" for="my-fine-status">Estado</label>
        <select id="my-fine-status" class="input max-w-xs" (change)="onStatus($event)">
          <option value="">Todas</option>
          @for (s of statuses; track s) {
            <option [value]="s">{{ s | label: statusLabels }}</option>
          }
        </select>
      </div>

      @if (list.isLoading()) {
        <app-state kind="loading" />
      } @else if (list.error()) {
        <app-state kind="error" [message]="errorText()">
          <button type="button" class="btn btn-secondary mt-2" (click)="list.reload()">Reintentar</button>
        </app-state>
      } @else if (rows().length === 0) {
        <app-state icon="cash" message="No tienes multas" />
      } @else {
        <div class="overflow-x-auto">
          <table class="data-table">
            <caption class="sr-only">Mis multas</caption>
            <thead>
              <tr>
                <th scope="col">Fecha</th>
                <th scope="col">Tipo</th>
                <th scope="col">Detalle</th>
                <th scope="col" class="text-right">Monto</th>
                <th scope="col">Estado</th>
              </tr>
            </thead>
            <tbody>
              @for (f of rows(); track f.id) {
                <tr>
                  <td>{{ f.issuedAt | date: 'dd/MM/yyyy' }}</td>
                  <td>{{ f.type | label: typeLabels }}</td>
                  <td>
                    @if (f.bookTitle) {
                      <p class="text-slate-900">{{ f.bookTitle }}</p>
                    }
                    <p class="text-xs text-slate-600">{{ f.reason ?? '—' }}</p>
                  </td>
                  <td class="text-right font-semibold">{{ f.amount | money }}</td>
                  <td><app-badge [tone]="tone(f.status)">{{ f.status | label: statusLabels }}</app-badge></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <app-pagination [(page)]="page" [lastPage]="data()?.lastPage ?? 1" [total]="data()?.total ?? 0" [perPage]="perPage" />
      }
    </section>
  `,
})
export class MyFinesPage {
  private readonly api = inject(ApiService);

  protected readonly statusLabels = FINE_STATUS_LABELS;
  protected readonly typeLabels = FINE_TYPE_LABELS;
  protected readonly statuses = Object.keys(FINE_STATUS_LABELS) as FineStatus[];
  protected readonly tone = statusTone;

  protected readonly perPage = 10;
  protected readonly page = signal(1);
  protected readonly statusFilter = signal('');

  protected readonly list = httpResource<Paginated<Fine>>(() => ({
    url: this.api.url('fines/my'),
    params: cleanParams({ status: this.statusFilter(), page: this.page(), perPage: this.perPage }),
  }));
  private readonly debtResource = httpResource<{ pendingDebt: number }>(() => ({ url: this.api.url('fines/my/debt') }));

  protected readonly data = computed(() => this.list.value());
  protected readonly rows = computed(() => this.data()?.data ?? []);
  protected readonly debt = computed(() => this.debtResource.value()?.pendingDebt ?? 0);
  protected readonly errorText = computed(() => (this.list.error() ? errorMessage(this.list.error()) : ''));

  protected onStatus(event: Event): void {
    this.statusFilter.set((event.target as HTMLSelectElement).value);
    this.page.set(1);
  }
}
