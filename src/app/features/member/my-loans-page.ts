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
      <a routerLink="/catalog" class="btn btn-primary w-full sm:w-auto">Buscar libros</a>
    </app-page-header>

    <!-- Pestañas: pueden hacer scroll horizontal en pantallas muy angostas -->
    <div class="mb-4 flex gap-1 overflow-x-auto border-b border-outline-variant" role="tablist" aria-label="Mis préstamos">
      @for (t of tabs; track t.id) {
        <button
          type="button"
          role="tab"
          class="-mb-px shrink-0 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium sm:px-4"
          [class.border-primary]="tab() === t.id"
          [class.text-primary-ink]="tab() === t.id"
          [class.border-transparent]="tab() !== t.id"
          [class.text-on-surface-variant]="tab() !== t.id"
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

    <section id="my-loans-panel" role="tabpanel" class="card overflow-hidden" [attr.aria-labelledby]="'my-tab-' + tab()">
      @if (list.isLoading()) {
        <app-state kind="loading" />
      } @else if (list.error()) {
        <app-state kind="error" [message]="errorText()">
          <button type="button" class="btn btn-secondary mt-2" (click)="list.reload()">Reintentar</button>
        </app-state>
      } @else if (rows().length === 0) {
        <app-state icon="swap" [message]="tab() === 'history' ? 'Aún no has devuelto ningún libro' : 'Aún no tienes préstamos'" />
      } @else {
        <ul class="divide-y divide-outline-variant">
          @for (l of rows(); track l.id) {
            <!-- Móvil: portada + info, acciones debajo a todo el ancho. Desde sm: acciones a la derecha -->
            <li class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-3 p-3 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center sm:gap-x-4 sm:px-5 sm:py-4">
              <app-book-cover [src]="l.coverUrl" [alt]="'Portada de ' + l.bookTitle" [width]="44" [height]="62" />
              <div class="min-w-0">
                <p class="line-clamp-2 wrap-break-word font-medium text-on-surface">{{ l.bookTitle }}</p>
                <p class="font-mono text-xs text-on-surface-variant">{{ l.bookCopyCode }}</p>
                <p class="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-sm text-on-surface-variant">
                  <span>Solicitado: {{ l.loanDate | date: 'dd/MM/yyyy' }}</span>
                  @if (l.returnDate) {
                    <span>Devuelto: {{ l.returnDate | date: 'dd/MM/yyyy' }}</span>
                  } @else {
                    <span [class.text-status-danger]="l.status === 'OVERDUE'" [class.font-semibold]="l.status === 'OVERDUE'">Vence: {{ l.dueDate | date: 'dd/MM/yyyy' }}</span>
                  }
                  @if ((l.renewalCount ?? 0) > 0) {
                    <span>{{ l.renewalCount }} renovación(es)</span>
                  }
                </p>
              </div>
              <div class="col-span-2 flex flex-wrap items-center gap-2 sm:col-span-1 sm:justify-end">
                <app-badge [tone]="tone(l.status)">{{ l.status | label: statusLabels }}</app-badge>
                @if (l.status === 'REQUESTED') {
                  <button
                    type="button"
                    class="btn btn-secondary btn-sm flex-1 sm:flex-none"
                    [attr.aria-label]="'Cancelar solicitud de ' + l.bookTitle"
                    (click)="cancel(l)"
                  >
                    Cancelar solicitud
                  </button>
                }
              </div>
            </li>
          }
        </ul>
        <app-pagination [(page)]="page" [lastPage]="data()?.lastPage ?? 1" [total]="data()?.total ?? 0" [perPage]="perPage" />
      }
    </section>
    <p class="mt-3 text-pretty text-xs text-on-surface-variant">Para renovar un préstamo acércate al mostrador de la biblioteca.</p>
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
