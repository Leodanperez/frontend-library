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

    <section class="mb-4 grid gap-3 sm:mb-6 sm:gap-4 md:grid-cols-2" aria-label="Resumen de deuda">
      <article class="card flex items-center gap-3 p-4 sm:gap-4 sm:p-5" [class.border-amber-300]="debt() > 0" [class.bg-amber-50]="debt() > 0">
        <span class="grid size-10 shrink-0 place-items-center rounded-xl sm:size-11" [class]="debt() > 0 ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-800'">
          <app-icon [name]="debt() > 0 ? 'warning' : 'check'" class="size-6" />
        </span>
        <div class="min-w-0">
          <p class="text-sm text-on-surface-variant">Deuda pendiente</p>
          <p class="truncate text-xl font-semibold text-on-surface sm:text-2xl">{{ debt() | money }}</p>
        </div>
      </article>
      @if (debt() > 0) {
        <article class="card p-4 text-sm text-on-surface sm:p-5">
          <p class="font-medium text-on-surface">¿Qué implica tener multas pendientes?</p>
          <p class="mt-1 text-pretty">No podrás pedir libros, reservar ni renovar hasta regularizar la deuda con el personal de biblioteca.</p>
        </article>
      }
    </section>

    <section class="card overflow-hidden">
      <div class="border-b border-outline-variant p-3 sm:p-4">
        <label class="label" for="my-fine-status">Estado</label>
        <select id="my-fine-status" class="input w-full sm:max-w-xs" (change)="onStatus($event)">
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
        <!-- Móvil: tarjetas -->
        <ul class="divide-y divide-outline-variant md:hidden">
          @for (f of rows(); track f.id) {
            <li class="p-3 sm:p-4">
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0">
                  <p class="text-sm font-medium text-on-surface">{{ f.type | label: typeLabels }}</p>
                  <p class="text-xs text-on-surface-variant">{{ f.issuedAt | date: 'dd/MM/yyyy' }}</p>
                </div>
                <p class="shrink-0 text-base font-semibold text-on-surface">{{ f.amount | money }}</p>
              </div>
              @if (f.bookTitle || f.reason) {
                <div class="mt-2 min-w-0">
                  @if (f.bookTitle) {
                    <p class="wrap-break-word text-sm text-on-surface">{{ f.bookTitle }}</p>
                  }
                  <p class="wrap-break-word text-xs text-on-surface-variant">{{ f.reason ?? '—' }}</p>
                </div>
              }
              <div class="mt-2"><app-badge [tone]="tone(f.status)">{{ f.status | label: statusLabels }}</app-badge></div>
            </li>
          }
        </ul>

        <!-- Desde md: tabla -->
        <div class="hidden overflow-x-auto md:block">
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
                  <td class="whitespace-nowrap">{{ f.issuedAt | date: 'dd/MM/yyyy' }}</td>
                  <td>{{ f.type | label: typeLabels }}</td>
                  <td>
                    @if (f.bookTitle) {
                      <p class="text-on-surface">{{ f.bookTitle }}</p>
                    }
                    <p class="text-xs text-on-surface-variant">{{ f.reason ?? '—' }}</p>
                  </td>
                  <td class="whitespace-nowrap text-right font-semibold">{{ f.amount | money }}</td>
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
