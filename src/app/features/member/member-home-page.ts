import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api';
import { AuthStore } from '../../core/auth.store';
import { LOAN_STATUS_LABELS, LoanPolicy, MyLoanSummary } from '../../core/models';
import { errorMessage } from '../../core/utils';
import { LabelPipe, MoneyPipe } from '../../shared/pipes';
import { Badge, statusTone } from '../../shared/ui/badge';
import { BookCover } from '../../shared/ui/book-cover';
import { Icon } from '../../shared/ui/icon';
import { PageHeader } from '../../shared/ui/page-header';
import { State } from '../../shared/ui/state';

@Component({
  selector: 'app-member-home-page',
  imports: [DatePipe, RouterLink, PageHeader, Badge, BookCover, Icon, State, LabelPipe, MoneyPipe],
  template: `
    <app-page-header [title]="'Hola, ' + (auth.user()?.firstName ?? '')" subtitle="Tu actividad en la biblioteca." />

    @if (debt() > 0) {
      <div class="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950" role="alert">
        <app-icon name="warning" class="size-6 shrink-0" />
        <p class="flex-1">
          Tienes <strong>{{ debt() | money }}</strong> en multas pendientes. Mientras no las regularices no podrás pedir, reservar ni renovar libros.
        </p>
        <a routerLink="/my/fines" class="btn btn-secondary btn-sm">Ver mis multas</a>
      </div>
    }

    @if (summary.isLoading()) {
      <app-state kind="loading" />
    } @else if (summary.error()) {
      <app-state kind="error" [message]="msg(summary.error())">
        <button type="button" class="btn btn-secondary mt-2" (click)="summary.reload()">Reintentar</button>
      </app-state>
    } @else if (summary.value(); as s) {
      <section class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Resumen">
        <article class="card p-5"><p class="text-sm text-on-surface-variant">Préstamos activos</p><p class="mt-1 text-3xl font-semibold text-on-surface">{{ s.activeLoans }}</p></article>
        <article class="card p-5"><p class="text-sm text-on-surface-variant">Solicitudes pendientes</p><p class="mt-1 text-3xl font-semibold text-on-surface">{{ s.pendingRequests }}</p></article>
        <article class="card p-5"><p class="text-sm text-on-surface-variant">Renovaciones disponibles</p><p class="mt-1 text-3xl font-semibold text-on-surface">{{ s.renewalsAvailable }}</p></article>
        <article class="card p-5"><p class="text-sm text-on-surface-variant">Libros leídos este año</p><p class="mt-1 text-3xl font-semibold text-on-surface">{{ s.booksReadThisYear }}</p></article>
      </section>

      <div class="mt-6 grid gap-6 xl:grid-cols-3">
        <section class="card xl:col-span-2" aria-labelledby="home-active">
          <div class="flex items-center justify-between px-5 pt-5">
            <h2 id="home-active" class="text-base font-semibold text-on-surface">Mis préstamos activos</h2>
            <a routerLink="/my/loans" class="text-xs font-medium text-primary-ink underline-offset-2 hover:underline">Ver todos</a>
          </div>
          @if (s.active.length === 0) {
            <app-state icon="book" message="No tienes préstamos activos">
              <a routerLink="/catalog" class="btn btn-primary btn-sm mt-2">Explorar el catálogo</a>
            </app-state>
          } @else {
            <ul class="divide-y divide-outline-variant p-2">
              @for (l of s.active; track l.id) {
                <li class="flex items-center gap-4 px-3 py-3">
                  <app-book-cover [src]="l.coverUrl" [alt]="'Portada de ' + l.bookTitle" [width]="40" [height]="56" />
                  <div class="min-w-0 flex-1">
                    <p class="truncate font-medium text-on-surface">{{ l.bookTitle }}</p>
                    <p class="text-sm" [class.text-status-danger]="l.status === 'OVERDUE'" [class.font-semibold]="l.status === 'OVERDUE'" [class.text-on-surface-variant]="l.status !== 'OVERDUE'">
                      Devolver antes del {{ l.dueDate | date: 'dd/MM/yyyy' }}
                    </p>
                  </div>
                  <app-badge [tone]="tone(l.status)">{{ l.status | label: statusLabels }}</app-badge>
                </li>
              }
            </ul>
          }
        </section>

        <section class="card p-5" aria-labelledby="home-policy">
          <h2 id="home-policy" class="text-base font-semibold text-on-surface">Mis reglas de préstamo</h2>
          @if (policy.value(); as p) {
            <dl class="mt-4 space-y-3 text-sm">
              <div class="flex justify-between gap-3"><dt class="text-on-surface-variant">Plazo de préstamo</dt><dd class="font-semibold text-on-surface">{{ p.loanDays }} días</dd></div>
              <div class="flex justify-between gap-3"><dt class="text-on-surface-variant">Préstamos a la vez</dt><dd class="font-semibold text-on-surface">{{ p.maxActiveLoans }}</dd></div>
              <div class="flex justify-between gap-3"><dt class="text-on-surface-variant">Renovaciones</dt><dd class="font-semibold text-on-surface">{{ p.maxRenewals }} de {{ p.renewalDays }} días</dd></div>
              <div class="flex justify-between gap-3"><dt class="text-on-surface-variant">Multa por día de atraso</dt><dd class="font-semibold text-on-surface">{{ p.finePerDay | money }}</dd></div>
            </dl>
          } @else if (policy.isLoading()) {
            <app-state kind="loading" />
          }
        </section>

        @if (s.requests.length > 0) {
          <section class="card xl:col-span-3" aria-labelledby="home-requests">
            <h2 id="home-requests" class="px-5 pt-5 text-base font-semibold text-on-surface">Mis solicitudes</h2>
            <ul class="divide-y divide-outline-variant p-2">
              @for (r of s.requests; track r.id) {
                <li class="flex items-center gap-4 px-3 py-3">
                  <app-book-cover [src]="r.coverUrl" [alt]="'Portada de ' + r.bookTitle" [width]="40" [height]="56" />
                  <div class="min-w-0 flex-1">
                    <p class="truncate font-medium text-on-surface">{{ r.bookTitle }}</p>
                    <p class="text-sm text-on-surface-variant">Solicitado el {{ r.loanDate | date: 'dd/MM/yyyy' }}</p>
                  </div>
                  <app-badge [tone]="tone(r.status)">{{ r.status | label: statusLabels }}</app-badge>
                </li>
              }
            </ul>
          </section>
        }
      </div>
    }
  `,
})
export class MemberHomePage {
  private readonly api = inject(ApiService);
  protected readonly auth = inject(AuthStore);

  protected readonly statusLabels = LOAN_STATUS_LABELS;
  protected readonly tone = statusTone;

  protected readonly summary = httpResource<MyLoanSummary>(() => ({ url: this.api.url('loans/my/summary') }));
  protected readonly policy = httpResource<LoanPolicy>(() => ({ url: this.api.url('loan-policies/my') }));
  private readonly debtResource = httpResource<{ pendingDebt: number }>(() => ({ url: this.api.url('fines/my/debt') }));
  protected readonly debt = computed(() => this.debtResource.value()?.pendingDebt ?? 0);

  protected msg(err: unknown): string {
    return errorMessage(err);
  }
}
