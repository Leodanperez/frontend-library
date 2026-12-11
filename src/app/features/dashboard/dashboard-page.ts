import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ChartConfiguration } from 'chart.js';
import { ApexOptions } from 'apexcharts';
import { ChartComponent } from 'ng-apexcharts';
import { BaseChartDirective, provideCharts, withDefaultRegisterables } from 'ng2-charts';
import { ApiService } from '@core/api';
import { AuthStore } from '@core/auth.store';
import { Theme } from '@core/theme';
import { COPY_STATUS_LABELS, Dashboard, FINE_STATUS_LABELS, FINE_TYPE_LABELS, FineBreakdown, FineStatus, FineType, OverdueLoan, Paginated, PeriodCount, TopBook } from '@core/models';
import { dateInDays, errorMessage } from '@core/utils';
import { MoneyPipe } from '@shared/pipes';
import { Icon } from '@shared/ui/icon';
import { PageHeader } from '@shared/ui/page-header';
import { State } from '@shared/ui/state';

interface Kpi {
  label: string;
  value: string;
  icon: string;
  tone: string;
  link?: string;
  hint?: string;
}

@Component({
  selector: 'app-dashboard-page',
  imports: [DatePipe, RouterLink, PageHeader, State, Icon, BaseChartDirective, ChartComponent],
  providers: [provideCharts(withDefaultRegisterables())],
  template: `
    <app-page-header [title]="'Hola, ' + (auth.user()?.firstName ?? '')" subtitle="Resumen de la actividad de la biblioteca." />

    @if (summary.isLoading()) {
      <app-state kind="loading" />
    } @else if (summary.error()) {
      <app-state kind="error" [message]="errorText()">
        <button type="button" class="btn btn-secondary mt-2" (click)="summary.reload()">Reintentar</button>
      </app-state>
    } @else if (summary.value(); as d) {
      <section class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Indicadores principales">
        @for (k of kpis(); track k.label) {
          <article class="card flex items-start gap-4 p-5">
            <span class="grid size-11 shrink-0 place-items-center rounded-xl" [class]="k.tone"><app-icon [name]="k.icon" class="size-6" /></span>
            <div class="min-w-0">
              <p class="text-sm text-on-surface-variant">{{ k.label }}</p>
              <p class="text-2xl font-semibold tracking-tight text-on-surface">{{ k.value }}</p>
              @if (k.hint) {
                <p class="text-xs text-on-surface-variant">{{ k.hint }}</p>
              }
              @if (k.link) {
                <a [routerLink]="k.link" class="mt-1 inline-block text-xs font-medium text-primary-ink underline-offset-2 hover:underline">Ver detalle</a>
              }
            </div>
          </article>
        }
      </section>

      <div class="mt-6 grid gap-6 xl:grid-cols-3">
        <section class="card p-5 xl:col-span-2" aria-labelledby="chart-loans">
          <h2 id="chart-loans" class="text-base font-semibold text-on-surface">Préstamos de los últimos 30 días</h2>
          @if (period.value(); as p) {
            @if (p.length > 0) {
              <div class="mt-4 h-64"><canvas baseChart role="img" aria-label="Préstamos por día" [type]="'bar'" [data]="loansData()" [options]="loansOptions()"></canvas></div>
            } @else {
              <app-state icon="chart" message="Aún no hay préstamos en este período" />
            }
          } @else {
            <app-state kind="loading" />
          }
        </section>

        <section class="card p-5" aria-labelledby="chart-copies">
          <h2 id="chart-copies" class="text-base font-semibold text-on-surface">Ejemplares por estado</h2>
          @if (copyItems().length > 0) {
            <apx-chart class="mt-4 block" [series]="copySeries()" [labels]="copyLabels()" [chart]="donutChart()" [legend]="legend()" [colors]="palette" [dataLabels]="{ enabled: false }" [stroke]="{ show: false }" />
          } @else {
            <app-state icon="chart" message="Sin ejemplares registrados" />
          }
        </section>

        <section class="card p-5" aria-labelledby="top-books">
          <h2 id="top-books" class="text-base font-semibold text-on-surface">Más prestados (30 días)</h2>
          @if (topItems().length > 0) {
            <apx-chart class="mt-4 block" [series]="topSeries()" [chart]="barChart()" [xaxis]="topXaxis()" [plotOptions]="{ bar: { horizontal: true, borderRadius: 4, barHeight: '60%' } }" [colors]="['#059669']" [dataLabels]="{ enabled: true }" [grid]="grid()" [tooltip]="{ theme: theme.isDark() ? 'dark' : 'light' }" />
          } @else {
            <app-state icon="chart" message="Aún no hay préstamos en este período" />
          }
        </section>

        <section class="card overflow-hidden xl:col-span-2" aria-labelledby="overdue-title">
          <div class="flex items-center justify-between px-5 pt-5">
            <h2 id="overdue-title" class="text-base font-semibold text-on-surface">Préstamos vencidos</h2>
            <a routerLink="/reports" class="text-xs font-medium text-primary-ink underline-offset-2 hover:underline">Ver reporte completo</a>
          </div>
          @if ((overdue.value()?.data ?? []).length === 0) {
            <app-state icon="check" message="No hay préstamos vencidos" />
          } @else {
            <div class="mt-3 overflow-x-auto">
              <table class="data-table">
                <caption class="sr-only">Préstamos vencidos más antiguos</caption>
                <thead>
                  <tr>
                    <th scope="col">Usuario</th>
                    <th scope="col">Libro</th>
                    <th scope="col">Venció</th>
                    <th scope="col">Atraso</th>
                  </tr>
                </thead>
                <tbody>
                  @for (o of overdue.value()?.data ?? []; track o.loanId) {
                    <tr>
                      <td>{{ o.userName }}</td>
                      <td>{{ o.bookTitle }}</td>
                      <td>{{ o.dueDate | date: 'dd/MM/yyyy' }}</td>
                      <td class="font-semibold text-status-danger">{{ o.daysOverdue }} d</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </section>
        <section class="card p-5 xl:col-span-3" aria-labelledby="fines-title">
          <div class="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="fines-title" class="text-base font-semibold text-on-surface">Multas: recaudado y por cobrar</h2>
            <a routerLink="/fines" class="text-xs font-medium text-primary-ink underline-offset-2 hover:underline">Ver multas</a>
          </div>
          <p class="text-xs text-on-surface-variant">Por cobrar es la deuda vigente. Recaudado y condonado corresponden a los últimos 30 días.</p>
          @if (fines.value()) {
            <dl class="mt-4 grid gap-4 sm:grid-cols-3">
              @for (s of fineTotals(); track s.status) {
                <div class="rounded-xl bg-surface-container-low p-4">
                  <dt class="text-sm text-on-surface-variant">{{ s.label }}</dt>
                  <dd class="text-2xl font-semibold tracking-tight text-on-surface">{{ s.amount }}</dd>
                  <dd class="text-xs text-on-surface-variant">{{ s.count }} multas</dd>
                </div>
              }
            </dl>
            @if (fineSeries().length > 0) {
              <apx-chart class="mt-4 block" [series]="fineSeries()" [chart]="fineChart()" [xaxis]="fineXaxis()" [yaxis]="fineYaxis()" [colors]="['#f59e0b', '#059669', '#64748b']" [plotOptions]="{ bar: { borderRadius: 4, columnWidth: '45%' } }" [dataLabels]="{ enabled: false }" [legend]="legend()" [grid]="grid()" [tooltip]="fineTooltip()" />
            } @else {
              <app-state icon="chart" message="No hay multas en este período" />
            }
          } @else if (fines.error()) {
            <app-state kind="error" message="No se pudo cargar el resumen de multas" />
          } @else {
            <app-state kind="loading" />
          }
        </section>
      </div>
    }
  `,
})
export class DashboardPage {
  private readonly api = inject(ApiService);
  protected readonly auth = inject(AuthStore);
  protected readonly theme = inject(Theme);

  protected readonly summary = httpResource<Dashboard>(() => ({ url: this.api.url('reports/dashboard') }));
  protected readonly period = httpResource<PeriodCount[]>(() => ({
    url: this.api.url('reports/loans-by-period'),
    params: { from: dateInDays(-29), to: dateInDays(0), unit: 'day' },
  }));
  private readonly top = httpResource<TopBook[]>(() => ({
    url: this.api.url('reports/top-books'),
    params: { from: dateInDays(-29), to: dateInDays(0), limit: 5 },
  }));
  protected readonly overdue = httpResource<Paginated<OverdueLoan>>(() => ({
    url: this.api.url('reports/overdue'),
    params: { page: 1, perPage: 5 },
  }));

  protected readonly errorText = computed(() => (this.summary.error() ? errorMessage(this.summary.error()) : ''));

  protected readonly kpis = computed<Kpi[]>(() => {
    const d = this.summary.value();
    if (!d) return [];
    return [
      { label: 'Usuarios activos', value: String(d.activeUsers), icon: 'users', tone: 'bg-primary-fixed text-primary-ink', link: '/users' },
      { label: 'Libros en catálogo', value: String(d.activeBooks), icon: 'book', tone: 'bg-sky-100 text-sky-800', link: '/books', hint: `${d.totalCopies} ejemplares` },
      { label: 'Libros digitales', value: String(d.digitalBooks), icon: 'book', tone: 'bg-sky-100 text-sky-800', link: '/books', hint: `${d.digitalReadsLast30Days} lecturas en 30 días` },
      { label: 'Préstamos activos', value: String(d.activeLoans), icon: 'swap', tone: 'bg-emerald-100 text-emerald-800', link: '/loans', hint: `${d.loansLast30Days} en los últimos 30 días` },
      { label: 'Préstamos vencidos', value: String(d.overdueLoans), icon: 'clock', tone: d.overdueLoans > 0 ? 'bg-error-container text-status-danger' : 'bg-surface-container-high text-on-surface-variant' },
      { label: 'Solicitudes por aprobar', value: String(d.pendingRequests), icon: 'bell', tone: d.pendingRequests > 0 ? 'bg-amber-100 text-amber-900' : 'bg-surface-container-high text-on-surface-variant', link: '/loans' },
      { label: 'Reservas', value: String(d.waitingReservations + d.readyReservations), icon: 'bookmark', tone: 'bg-purple-100 text-purple-800', link: '/reservations', hint: `${d.waitingReservations} en espera · ${d.readyReservations} listas` },
      { label: 'Multas pendientes', value: String(d.pendingFinesCount), icon: 'cash', tone: d.pendingFinesCount > 0 ? 'bg-amber-100 text-amber-900' : 'bg-surface-container-high text-on-surface-variant', link: '/fines' },
      { label: 'Deuda por cobrar', value: this.money(d.pendingFinesAmount), icon: 'cash', tone: 'bg-surface-container-high text-on-surface-variant' },
    ];
  });

  protected readonly periodItems = computed(() =>
    (this.period.value() ?? []).map((p) => ({ label: p.period.slice(5).split('-').reverse().join('/'), value: p.loans })),
  );
  protected readonly copyItems = computed(() =>
    Object.entries(this.summary.value()?.copiesByStatus ?? {}).map(([status, value]) => ({
      label: COPY_STATUS_LABELS[status as keyof typeof COPY_STATUS_LABELS] ?? status,
      value,
    })),
  );
  protected readonly topItems = computed(() => (this.top.value() ?? []).map((t) => ({ label: t.title, value: t.loans })));

  protected readonly palette = ['#3b82f6', '#059669', '#f59e0b', '#ef4444', '#8b5cf6', '#14b8a6', '#64748b'];
  private readonly text = computed(() => (this.theme.isDark() ? '#a1a1aa' : '#475569'));
  private readonly gridColor = computed(() => (this.theme.isDark() ? '#3f3f46' : '#e2e8f0'));
  protected readonly loansData = computed<ChartConfiguration<'bar'>['data']>(() => ({
    labels: this.periodItems().map((i) => i.label),
    datasets: [{ label: 'Préstamos', data: this.periodItems().map((i) => i.value), backgroundColor: '#3b82f6', borderRadius: 4 }],
  }));
  protected readonly loansOptions = computed<ChartConfiguration<'bar'>['options']>(() => ({
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      x: { ticks: { color: this.text(), maxTicksLimit: 10 }, grid: { display: false } },
      y: { beginAtZero: true, ticks: { color: this.text(), precision: 0 }, grid: { color: this.gridColor() } },
    },
  }));
  protected readonly copyLabels = computed(() => this.copyItems().map((i) => i.label));
  protected readonly copySeries = computed(() => this.copyItems().map((i) => i.value));
  protected readonly donutChart = computed<ApexOptions['chart']>(() => ({ type: 'donut', height: 280, foreColor: this.text(), background: 'transparent' }));
  protected readonly legend = computed<ApexOptions['legend']>(() => ({ position: 'bottom', labels: { colors: this.text() } }));
  protected readonly topSeries = computed(() => [{ name: 'Préstamos', data: this.topItems().map((i) => i.value) }]);
  protected readonly topXaxis = computed<ApexOptions['xaxis']>(() => ({ categories: this.topItems().map((i) => i.label), labels: { style: { colors: this.text() } } }));
  protected readonly barChart = computed<ApexOptions['chart']>(() => ({ type: 'bar', height: 280, toolbar: { show: false }, foreColor: this.text(), background: 'transparent' }));
  protected readonly grid = computed<ApexOptions['grid']>(() => ({ borderColor: this.gridColor() })); protected readonly fines = httpResource<FineBreakdown[]>(() => ({
    url: this.api.url('reports/fines-breakdown'),
    params: { from: dateInDays(-29), to: dateInDays(0) },
  }));
  private static readonly FINE_STATUSES: FineStatus[] = ['PENDING', 'PAID', 'WAIVED'];
  private static readonly FINE_TYPES: FineType[] = ['OVERDUE', 'DAMAGED', 'LOST', 'OTHER'];
  protected readonly fineTotals = computed(() =>
    DashboardPage.FINE_STATUSES.map((status) => {
      const rows = (this.fines.value() ?? []).filter((f) => f.status === status);
      return {
        status,
        label: status === 'PENDING' ? 'Por cobrar' : status === 'PAID' ? 'Recaudado' : 'Condonado',
        amount: this.money(rows.reduce((a, r) => a + r.amount, 0)),
        count: rows.reduce((a, r) => a + r.count, 0),
      };
    }),
  );
  protected readonly fineSeries = computed(() => {
    const rows = this.fines.value() ?? [];
    if (rows.length === 0) return [];
    return DashboardPage.FINE_STATUSES.map((status) => ({
      name: FINE_STATUS_LABELS[status],
      data: DashboardPage.FINE_TYPES.map((type) => rows.find((r) => r.type === type && r.status === status)?.amount ?? 0),
    }));
  });
  protected readonly fineChart = computed<ApexOptions['chart']>(() => ({ type: 'bar', height: 300, stacked: true, toolbar: { show: false }, foreColor: this.text(), background: 'transparent' }));
  protected readonly fineXaxis = computed<ApexOptions['xaxis']>(() => ({ categories: DashboardPage.FINE_TYPES.map((t) => FINE_TYPE_LABELS[t]) }));
  protected readonly fineYaxis = computed<ApexOptions['yaxis']>(() => ({ labels: { formatter: (v: number) => this.money(v) } }));
  protected readonly fineTooltip = computed<ApexOptions['tooltip']>(() => ({ theme: this.theme.isDark() ? 'dark' : 'light', y: { formatter: (v: number) => this.money(v) } })); private readonly moneyPipe = new MoneyPipe();
  private money(value: number): string {
    return this.moneyPipe.transform(value);
  }
}
