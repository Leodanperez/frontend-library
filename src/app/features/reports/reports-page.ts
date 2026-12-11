import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { ApiService } from '@core/api';
import {
  COPY_STATUS_LABELS,
  FINE_STATUS_LABELS,
  FineTotals,
  Inventory,
  OverdueLoan,
  Paginated,
  PeriodCount,
  TopBook,
  TopDigital,
} from '@core/models';
import { dateInDays, errorMessage } from '@core/utils';
import { LabelPipe, MoneyPipe } from '@shared/pipes';
import { BarChart, HBars } from '@shared/ui/charts';
import { DateTimePicker } from '@shared/ui/date-time-picker';
import { Icon } from '@shared/ui/icon';
import { PageHeader } from '@shared/ui/page-header';
import { Pagination } from '@shared/ui/pagination';
import { State } from '@shared/ui/state';
import { ToastService } from '@shared/ui/toast';

@Component({
  selector: 'app-reports-page',
  imports: [DatePipe, PageHeader, Pagination, State, Icon, BarChart, HBars, LabelPipe, MoneyPipe, DateTimePicker],
  template: `
    <app-page-header title="Reportes" subtitle="Estadísticas del período y exportación a CSV (compatible con Excel)." />

    <section class="card mb-6 p-4" aria-label="Filtros del reporte">
      <div class="flex flex-wrap items-end gap-3">
        <div>
          <label class="label" for="rep-from">Desde</label>
          <app-date-time-picker id="rep-from" type="date" [value]="from()" [max]="to()" (valueChange)="onFrom($event)" />
        </div>
        <div>
          <label class="label" for="rep-to">Hasta</label>
          <app-date-time-picker id="rep-to" type="date" [value]="to()" [min]="from()" (valueChange)="onTo($event)" />
        </div>
        <div class="w-40">
          <label class="label" for="rep-unit">Agrupar por</label>
          <select id="rep-unit" class="input" (change)="onUnit($event)">
            <option value="day">Día</option>
            <option value="week">Semana</option>
            <option value="month">Mes</option>
          </select>
        </div>
        <p class="pb-2 text-xs text-on-surface-variant">Rango máximo: 366 días.</p>
      </div>
    </section>

    <div class="grid gap-6 xl:grid-cols-3">
      <section class="card p-5 xl:col-span-2" aria-labelledby="rep-loans">
        <div class="flex items-center justify-between gap-3">
          <h2 id="rep-loans" class="text-base font-semibold text-on-surface">Préstamos por período</h2>
          <button type="button" class="btn btn-secondary btn-sm" (click)="download('reports/export/loans.csv', 'prestamos.csv', true)">
            <app-icon name="download" class="size-4" /> Exportar CSV
          </button>
        </div>
        @if (period.isLoading()) {
          <app-state kind="loading" />
        } @else if (period.error()) {
          <app-state kind="error" [message]="msg(period.error())" />
        } @else if (periodItems().length === 0) {
          <app-state icon="chart" message="No hay préstamos en el rango elegido" />
        } @else {
          <app-bar-chart class="mt-4" [items]="periodItems()" caption="Préstamos por período" />
        }
      </section>

      <section class="card p-5" aria-labelledby="rep-top">
        <h2 id="rep-top" class="text-base font-semibold text-on-surface">Libros más prestados</h2>
        @if (top.isLoading()) {
          <app-state kind="loading" />
        } @else if (top.error()) {
          <app-state kind="error" [message]="msg(top.error())" />
        } @else {
          <app-hbars class="mt-4" [items]="topItems()" barClass="bg-emerald-600" />
        }
      </section>

      <section class="card p-5" aria-labelledby="rep-digital">
        <h2 id="rep-digital" class="text-base font-semibold text-on-surface">Libros digitales más leídos</h2>
        @if (topDigital.isLoading()) {
          <app-state kind="loading" />
        } @else if (topDigital.error()) {
          <app-state kind="error" [message]="msg(topDigital.error())" />
        } @else {
          <app-hbars class="mt-4" [items]="topDigitalItems()" barClass="bg-sky-600" />
        }
      </section>

      <section class="card p-5" aria-labelledby="rep-fines">
        <div class="flex items-center justify-between gap-3">
          <h2 id="rep-fines" class="text-base font-semibold text-on-surface">Multas del período</h2>
          <button type="button" class="btn btn-secondary btn-sm" (click)="download('reports/export/fines.csv', 'multas.csv', true)">
            <app-icon name="download" class="size-4" /> CSV
          </button>
        </div>
        @if (fines.isLoading()) {
          <app-state kind="loading" />
        } @else if (fines.error()) {
          <app-state kind="error" [message]="msg(fines.error())" />
        } @else if ((fines.value() ?? []).length === 0) {
          <app-state icon="cash" message="No se emitieron multas" />
        } @else {
          <table class="data-table mt-3">
            <caption class="sr-only">Totales de multas por estado</caption>
            <thead>
              <tr><th scope="col">Estado</th><th scope="col" class="text-right">Cantidad</th><th scope="col" class="text-right">Monto</th></tr>
            </thead>
            <tbody>
              @for (f of fines.value() ?? []; track f.status) {
                <tr>
                  <td>{{ f.status | label: fineLabels }}</td>
                  <td class="text-right">{{ f.count }}</td>
                  <td class="text-right font-semibold">{{ f.amount | money }}</td>
                </tr>
              }
            </tbody>
          </table>
        }
      </section>

      <section class="card p-5" aria-labelledby="rep-inv">
        <div class="flex items-center justify-between gap-3">
          <h2 id="rep-inv" class="text-base font-semibold text-on-surface">Inventario</h2>
          <button type="button" class="btn btn-secondary btn-sm" (click)="download('reports/export/inventory.csv', 'inventario.csv', false)">
            <app-icon name="download" class="size-4" /> CSV
          </button>
        </div>
        @if (inventory.value(); as inv) {
          <p class="mt-1 text-sm text-on-surface-variant">{{ inv.totalCopies }} ejemplares en total</p>
          <h3 class="mb-2 mt-4 text-sm font-medium text-on-surface">Por estado</h3>
          <app-hbars [items]="statusItems()" />
          <h3 class="mb-2 mt-5 text-sm font-medium text-on-surface">Por ubicación</h3>
          <app-hbars [items]="locationItems()" barClass="bg-sky-600" />
        } @else if (inventory.isLoading()) {
          <app-state kind="loading" />
        }
      </section>

      <section class="card overflow-hidden xl:col-span-3" aria-labelledby="rep-overdue">
        <div class="flex items-center justify-between gap-3 p-5 pb-3">
          <h2 id="rep-overdue" class="text-base font-semibold text-on-surface">Préstamos vencidos (morosos)</h2>
          <button type="button" class="btn btn-secondary btn-sm" (click)="download('reports/export/overdue.csv', 'morosos.csv', false)">
            <app-icon name="download" class="size-4" /> Exportar CSV
          </button>
        </div>
        @if (overdue.isLoading()) {
          <app-state kind="loading" />
        } @else if ((overdue.value()?.data ?? []).length === 0) {
          <app-state icon="check" message="No hay préstamos vencidos" />
        } @else {
          <div class="overflow-x-auto">
            <table class="data-table">
              <caption class="sr-only">Préstamos vencidos</caption>
              <thead>
                <tr>
                  <th scope="col">Usuario</th>
                  <th scope="col">Contacto</th>
                  <th scope="col">Libro</th>
                  <th scope="col">Ejemplar</th>
                  <th scope="col">Venció</th>
                  <th scope="col" class="text-right">Días de atraso</th>
                </tr>
              </thead>
              <tbody>
                @for (o of overdue.value()?.data ?? []; track o.loanId) {
                  <tr>
                    <td class="font-medium text-on-surface">{{ o.userName }}</td>
                    <td>
                      <p>{{ o.email }}</p>
                      <p class="text-xs text-on-surface-variant">{{ o.phone ?? 'Sin teléfono' }}</p>
                    </td>
                    <td>{{ o.bookTitle }}</td>
                    <td class="font-mono text-xs">{{ o.copyCode }}</td>
                    <td>{{ o.dueDate | date: 'dd/MM/yyyy' }}</td>
                    <td class="text-right font-semibold text-status-danger">{{ o.daysOverdue }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <app-pagination [(page)]="overduePage" [lastPage]="overdue.value()?.lastPage ?? 1" [total]="overdue.value()?.total ?? 0" [perPage]="20" />
        }
      </section>
    </div>
  `,
})
export class ReportsPage {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);

  protected readonly fineLabels = FINE_STATUS_LABELS;
  protected readonly from = signal(dateInDays(-29));
  protected readonly to = signal(dateInDays(0));
  protected readonly unit = signal('day');
  protected readonly overduePage = signal(1);

  private readonly range = computed(() => ({ from: this.from(), to: this.to() }));
  private readonly validRange = computed(() => !!this.from() && !!this.to() && this.from() <= this.to());

  protected readonly period = httpResource<PeriodCount[]>(() =>
    this.validRange() ? { url: this.api.url('reports/loans-by-period'), params: { ...this.range(), unit: this.unit() } } : undefined,
  );
  protected readonly top = httpResource<TopBook[]>(() =>
    this.validRange() ? { url: this.api.url('reports/top-books'), params: { ...this.range(), limit: 10 } } : undefined,
  );
  protected readonly topDigital = httpResource<TopDigital[]>(() =>
    this.validRange() ? { url: this.api.url('reports/top-digital'), params: { ...this.range(), limit: 10 } } : undefined,
  );
  protected readonly topDigitalItems = computed(() =>
    (this.topDigital.value() ?? []).map((t) => ({ label: t.title, value: t.reads })),
  );
  protected readonly fines = httpResource<FineTotals[]>(() =>
    this.validRange() ? { url: this.api.url('reports/fines'), params: this.range() } : undefined,
  );
  protected readonly inventory = httpResource<Inventory>(() => ({ url: this.api.url('reports/inventory') }));
  protected readonly overdue = httpResource<Paginated<OverdueLoan>>(() => ({
    url: this.api.url('reports/overdue'),
    params: { page: this.overduePage(), perPage: 20 },
  }));

  protected readonly periodItems = computed(() => (this.period.value() ?? []).map((p) => ({ label: this.formatPeriod(p.period), value: p.loans })));
  protected readonly topItems = computed(() => (this.top.value() ?? []).map((t) => ({ label: t.title, value: t.loans })));
  protected readonly statusItems = computed(() =>
    Object.entries(this.inventory.value()?.byStatus ?? {}).map(([k, v]) => ({
      label: COPY_STATUS_LABELS[k as keyof typeof COPY_STATUS_LABELS] ?? k,
      value: v,
    })),
  );
  protected readonly locationItems = computed(() => Object.entries(this.inventory.value()?.byLocation ?? {}).map(([label, value]) => ({ label, value })));

  protected msg(err: unknown): string {
    return errorMessage(err);
  }

  private formatPeriod(iso: string): string {
    const [y, m, d] = iso.split('-');
    return this.unit() === 'month' ? `${m}/${y}` : `${d}/${m}`;
  }

  protected onFrom(value: string): void {
    this.from.set(value);
  }

  protected onTo(value: string): void {
    this.to.set(value);
  }

  protected onUnit(event: Event): void {
    this.unit.set((event.target as HTMLSelectElement).value);
  }

  protected async download(path: string, filename: string, withRange: boolean): Promise<void> {
    if (withRange && !this.validRange()) {
      this.toast.error('Elige un rango de fechas válido.');
      return;
    }
    try {
      await this.api.download(path, withRange ? this.range() : {}, filename);
    } catch (err) {
      this.toast.error(errorMessage(err));
    }
  }
}
