import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService, cleanParams } from '../../core/api';
import { LOAN_STATUS_LABELS, MyLoan, Paginated } from '../../core/models';
import { errorMessage } from '../../core/utils';
import { LabelPipe } from '../../shared/pipes';
import { Badge, statusTone } from '../../shared/ui/badge';
import { BookCover } from '../../shared/ui/book-cover';
import { ConfirmService } from '../../shared/ui/confirm';
import { PageHeader } from '../../shared/ui/page-header';
import { Pagination } from '../../shared/ui/pagination';
import { State } from '../../shared/ui/state';
import { ToastService } from '../../shared/ui/toast';

type Tab = 'all' | 'history';

@Component({
  selector: 'app-my-loans-page',
  imports: [DatePipe, RouterLink, PageHeader, Pagination, Badge, BookCover, State, LabelPipe],
  template: `
    <app-page-header title="Mis préstamos" subtitle="Tus solicitudes, préstamos en curso y el historial de devoluciones.">
      <a routerLink="/catalog" class="btn btn-primary">Buscar libros</a>
    </app-page-header>

    <div class="mb-4 flex gap-1 border-b border-slate-200" role="tablist" aria-label="Mis préstamos">
      @for (t of tabs; track t.id) {
        <button
          type="button"
          role="tab"
          class="-mb-px border-b-2 px-4 py-2.5 text-sm font-medium"
          [class.border-indigo-700]="tab() === t.id"
          [class.text-indigo-800]="tab() === t.id"
          [class.border-transparent]="tab() !== t.id"
          [class.text-slate-700]="tab() !== t.id"
          [attr.aria-selected]="tab() === t.id"
          [attr.tabindex]="tab() === t.id ? 0 : -1"
          [id]="'my-tab-' + t.id"
          aria-controls="my-loans-panel"
          (click)="setTab(t.id)"
        >
          {{ t.label }}
        </button>
      }
    </div>

    <section id="my-loans-panel" role="tabpanel" class="card" [attr.aria-labelledby]="'my-tab-' + tab()">
      @if (list.isLoading()) {
        <app-state kind="loading" />
      } @else if (list.error()) {
        <app-state kind="error" [message]="errorText()">
          <button type="button" class="btn btn-secondary mt-2" (click)="list.reload()">Reintentar</button>
        </app-state>
      } @else if (rows().length === 0) {
        <app-state icon="swap" [message]="tab() === 'history' ? 'Aún no has devuelto ningún libro' : 'Aún no tienes préstamos'" />
      } @else {
        <ul class="divide-y divide-slate-100">
          @for (l of rows(); track l.id) {
            <li class="flex flex-wrap items-center gap-4 px-5 py-4">
              <app-book-cover [src]="l.coverUrl" [alt]="'Portada de ' + l.bookTitle" [width]="44" [height]="62" />
              <div class="min-w-0 flex-1">
                <p class="font-medium text-slate-900">{{ l.bookTitle }}</p>
                <p class="font-mono text-xs text-slate-600">{{ l.bookCopyCode }}</p>
                <p class="mt-1 text-sm text-slate-700">
                  Solicitado: {{ l.loanDate | date: 'dd/MM/yyyy' }} ·
                  @if (l.returnDate) {
                    Devuelto: {{ l.returnDate | date: 'dd/MM/yyyy' }}
                  } @else {
                    <span [class.text-red-800]="l.status === 'OVERDUE'" [class.font-semibold]="l.status === 'OVERDUE'">Vence: {{ l.dueDate | date: 'dd/MM/yyyy' }}</span>
                  }
                  @if ((l.renewalCount ?? 0) > 0) {
                    · {{ l.renewalCount }} renovación(es)
                  }
                </p>
              </div>
              <app-badge [tone]="tone(l.status)">{{ l.status | label: statusLabels }}</app-badge>
              @if (l.status === 'REQUESTED') {
                <button type="button" class="btn btn-secondary btn-sm" [attr.aria-label]="'Cancelar solicitud de ' + l.bookTitle" (click)="cancel(l)">Cancelar solicitud</button>
              }
            </li>
          }
        </ul>
        <app-pagination [(page)]="page" [lastPage]="data()?.lastPage ?? 1" [total]="data()?.total ?? 0" [perPage]="perPage" />
      }
    </section>
    <p class="mt-3 text-xs text-slate-600">Para renovar un préstamo acércate al mostrador de la biblioteca.</p>
  `,
})
export class MyLoansPage {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly statusLabels = LOAN_STATUS_LABELS;
  protected readonly tone = statusTone;
  protected readonly tabs: { id: Tab; label: string }[] = [
    { id: 'all', label: 'Todos' },
    { id: 'history', label: 'Historial de devoluciones' },
  ];

  protected readonly perPage = 10;
  protected readonly tab = signal<Tab>('all');
  protected readonly page = signal(1);

  protected readonly list = httpResource<Paginated<MyLoan>>(() => ({
    url: this.api.url(this.tab() === 'history' ? 'loans/my/history' : 'loans/my'),
    params: cleanParams({ page: this.page(), perPage: this.perPage }),
  }));
  protected readonly data = computed(() => this.list.value());
  protected readonly rows = computed(() => this.data()?.data ?? []);
  protected readonly errorText = computed(() => (this.list.error() ? errorMessage(this.list.error()) : ''));

  protected setTab(tab: Tab): void {
    this.tab.set(tab);
    this.page.set(1);
  }

  protected async cancel(loan: MyLoan): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Cancelar solicitud',
      message: `¿Cancelar tu solicitud de «${loan.bookTitle}»?`,
      confirmText: 'Cancelar solicitud',
      cancelText: 'Volver',
      danger: true,
    });
    if (!ok) return;
    try {
      await this.api.patch(`loans/${loan.id}/cancel/my`);
      this.toast.success('Solicitud cancelada');
      this.list.reload();
    } catch (err) {
      this.toast.error(errorMessage(err));
    }
  }
}
