import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService, cleanParams } from '../../core/api';
import { Paginated, RESERVATION_STATUS_LABELS, Reservation, ReservationStatus } from '../../core/models';
import { errorMessage } from '../../core/utils';
import { LabelPipe } from '../../shared/pipes';
import { Badge, statusTone } from '../../shared/ui/badge';
import { ConfirmService } from '../../shared/ui/confirm';
import { Icon } from '../../shared/ui/icon';
import { PageHeader } from '../../shared/ui/page-header';
import { Pagination } from '../../shared/ui/pagination';
import { State } from '../../shared/ui/state';
import { ToastService } from '../../shared/ui/toast';

@Component({
  selector: 'app-my-reservations-page',
  imports: [DatePipe, RouterLink, PageHeader, Pagination, Badge, Icon, State, LabelPipe],
  template: `
    <app-page-header title="Mis reservas" subtitle="Libros que esperas. Cuando se libera un ejemplar tienes 48 horas para pedirlo.">
      <a routerLink="/catalog" class="btn btn-primary w-full sm:w-auto">Buscar libros</a>
    </app-page-header>

    <section class="card overflow-hidden">
      <div class="border-b border-outline-variant p-3 sm:p-4">
        <label class="label" for="my-res-status">Estado</label>
        <select id="my-res-status" class="input w-full sm:max-w-xs" (change)="onStatus($event)">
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
        <app-state icon="bookmark" message="No tienes reservas" />
      } @else {
        <ul class="divide-y divide-outline-variant">
          @for (r of rows(); track r.id) {
            <!-- Móvil: info arriba y acciones debajo. Desde sm: acciones a la derecha -->
            <li
              class="grid gap-3 p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-4 sm:px-5 sm:py-4"
              [class.bg-emerald-50]="r.status === 'READY'"
            >
              <div class="min-w-0">
                <p class="wrap-break-word font-medium text-on-surface">{{ r.bookTitle }}</p>
                <p class="mt-1 text-pretty text-sm text-on-surface-variant">
                  @switch (r.status) {
                    @case ('WAITING') {
                      Estás en el puesto <strong>{{ r.queuePosition }}</strong> de la cola.
                    }
                    @case ('READY') {
                      Ejemplar <span class="font-mono font-semibold">{{ r.copyCode }}</span> apartado para ti hasta el
                      <strong>{{ r.expiresAt | date: "dd/MM/yyyy 'a las' HH:mm" }}</strong>.
                    }
                    @default {
                      Reservado el {{ r.createdAt | date: 'dd/MM/yyyy' }}.
                    }
                  }
                </p>
              </div>
              <div class="flex flex-wrap items-center gap-2 sm:justify-end">
                <app-badge [tone]="tone(r.status)">{{ r.status | label: statusLabels }}</app-badge>
                @if (r.status === 'READY') {
                  <a
                    routerLink="/catalog"
                    [queryParams]="{ book: r.bookId }"
                    class="btn btn-primary btn-sm flex-1 sm:flex-none"
                    [attr.aria-label]="'Solicitar el ejemplar apartado de ' + r.bookTitle"
                  >
                    <app-icon name="swap" class="size-4" /> Pedir ahora
                  </a>
                }
                @if (r.status === 'WAITING' || r.status === 'READY') {
                  <button
                    type="button"
                    class="btn btn-secondary btn-sm flex-1 sm:flex-none"
                    [attr.aria-label]="'Cancelar reserva de ' + r.bookTitle"
                    (click)="cancel(r)"
                  >
                    Cancelar
                  </button>
                }
              </div>
            </li>
          }
        </ul>
        <app-pagination [(page)]="page" [lastPage]="data()?.lastPage ?? 1" [total]="data()?.total ?? 0" [perPage]="perPage" />
      }
    </section>
  `,
})
export class MyReservationsPage {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly statusLabels = RESERVATION_STATUS_LABELS;
  protected readonly statuses = Object.keys(RESERVATION_STATUS_LABELS) as ReservationStatus[];
  protected readonly tone = statusTone;

  protected readonly perPage = 10;
  protected readonly page = signal(1);
  protected readonly statusFilter = signal('');

  protected readonly list = httpResource<Paginated<Reservation>>(() => ({
    url: this.api.url('reservations/my'),
    params: cleanParams({ status: this.statusFilter(), page: this.page(), perPage: this.perPage }),
  }));
  protected readonly data = computed(() => this.list.value());
  protected readonly rows = computed(() => this.data()?.data ?? []);
  protected readonly errorText = computed(() => (this.list.error() ? errorMessage(this.list.error()) : ''));

  protected onStatus(event: Event): void {
    this.statusFilter.set((event.target as HTMLSelectElement).value);
    this.page.set(1);
  }

  protected async cancel(r: Reservation): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Cancelar reserva',
      message: `¿Cancelar tu reserva de «${r.bookTitle}»?`,
      confirmText: 'Cancelar reserva',
      cancelText: 'Volver',
      danger: true,
    });
    if (!ok) return;
    try {
      await this.api.patch(`reservations/${r.id}/cancel/my`);
      this.toast.success('Reserva cancelada');
      this.list.reload();
    } catch (err) {
      this.toast.error(errorMessage(err));
    }
  }
}
