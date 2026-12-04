import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api';
import { AuthStore } from '../../core/auth.store';
import { COPY_STATUS_LABELS, Dashboard, OverdueLoan, Paginated, PeriodCount, TopBook } from '../../core/models';
import { dateInDays, errorMessage } from '../../core/utils';
import { MoneyPipe } from '../../shared/pipes';
import { BarChart, HBars } from '../../shared/ui/charts';
import { Icon } from '../../shared/ui/icon';
import { PageHeader } from '../../shared/ui/page-header';
import { State } from '../../shared/ui/state';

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
  imports: [DatePipe, RouterLink, PageHeader, State, Icon, BarChart, HBars],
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
              <app-bar-chart class="mt-4" [items]="periodItems()" caption="Préstamos por día" />
            } @else {
              <app-state icon="chart" message="Aún no hay préstamos en este período" />
            }
          } @else {
            <app-state kind="loading" />
          }
        </section>

        <section class="card p-5" aria-labelledby="chart-copies">
          <h2 id="chart-copies" class="text-base font-semibold text-on-surface">Ejemplares por estado</h2>
          <app-hbars class="mt-4" [items]="copyItems()" />
        </section>

        <section class="card p-5" aria-labelledby="top-books">
          <h2 id="top-books" class="text-base font-semibold text-on-surface">Más prestados (30 días)</h2>
          <app-hbars class="mt-4" [items]="topItems()" barClass="bg-emerald-600" />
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
      </div>
    }
  `,
})
export class DashboardPage {
  private readonly api = inject(ApiService);
  protected readonly auth = inject(AuthStore);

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

  private readonly moneyPipe = new MoneyPipe();
  private money(value: number): string {
    return this.moneyPipe.transform(value);
  }
}
