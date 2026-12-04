import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { ApiService, cleanParams } from '../../core/api';
import { Lookups } from '../../core/lookups';
import { Option, Paginated, RESERVATION_STATUS_LABELS, Reservation, ReservationStatus } from '../../core/models';
import { errorMessage } from '../../core/utils';
import { LabelPipe } from '../../shared/pipes';
import { Badge, statusTone } from '../../shared/ui/badge';
import { Combobox } from '../../shared/ui/combobox';
import { ConfirmService } from '../../shared/ui/confirm';
import { Icon } from '../../shared/ui/icon';
import { PageHeader } from '../../shared/ui/page-header';
import { Pagination } from '../../shared/ui/pagination';
import { State } from '../../shared/ui/state';
import { ToastService } from '../../shared/ui/toast';

@Component({
  selector: 'app-staff-reservations-page',
  imports: [DatePipe, Combobox, PageHeader, Pagination, Badge, Icon, State, LabelPipe],
  template: `
    <app-page-header title="Reservas" subtitle="Cola de espera de libros sin ejemplares disponibles. Cuando se libera un ejemplar se aparta para el primero de la cola." />

    <section class="card">
      <div class="flex flex-wrap items-end gap-3 border-b border-outline-variant p-4">
        <div class="min-w-64 flex-1">
          <label class="label" for="res-user">Usuario</label>
          <app-combobox inputId="res-user" placeholder="Todos los usuarios" [search]="lookups.searchUsers" [value]="userFilter()" (valueChange)="onUser($event)" />
        </div>
        <div class="min-w-64 flex-1">
          <label class="label" for="res-book">Libro</label>
          <app-combobox inputId="res-book" placeholder="Todos los libros" [search]="lookups.searchBooks" [value]="bookFilter()" (valueChange)="onBook($event)" />
        </div>
        <div class="w-48">
          <label class="label" for="res-status">Estado</label>
          <select id="res-status" class="input" (change)="onStatus($event)">
            <option value="">Todos</option>
            @for (s of statuses; track s) {
              <option [value]="s">{{ s | label: statusLabels }}</option>
            }
          </select>
        </div>
      </div>

      @if (list.isLoading()) {
        <app-state kind="loading" />
      } @else if (list.error()) {
        <app-state kind="error" [message]="errorText()">
          <button type="button" class="btn btn-secondary mt-2" (click)="list.reload()">Reintentar</button>
        </app-state>
      } @else if (rows().length === 0) {
        <app-state icon="bookmark" message="No se encontraron reservas" />
      } @else {
        <div class="overflow-x-auto">
          <table class="data-table">
            <caption class="sr-only">Reservas</caption>
            <thead>
              <tr>
                <th scope="col">Libro</th>
                <th scope="col">Usuario</th>
                <th scope="col">Estado</th>
                <th scope="col">Detalle</th>
                <th scope="col">Reservada</th>
                <th scope="col" class="text-right"><span class="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              @for (r of rows(); track r.id) {
                <tr>
                  <td class="font-medium text-on-surface">{{ r.bookTitle }}</td>
                  <td>{{ r.userName }}</td>
                  <td><app-badge [tone]="tone(r.status)">{{ r.status | label: statusLabels }}</app-badge></td>
                  <td class="text-sm text-on-surface-variant">
                    @switch (r.status) {
                      @case ('WAITING') {
                        Puesto {{ r.queuePosition }} en la cola
                      }
                      @case ('READY') {
                        Ejemplar <span class="font-mono font-semibold">{{ r.copyCode }}</span> apartado hasta el {{ r.expiresAt | date: 'dd/MM/yyyy HH:mm' }}
                      }
                      @default {
                        —
                      }
                    }
                  </td>
                  <td>{{ r.createdAt | date: 'dd/MM/yyyy' }}</td>
                  <td>
                    <div class="flex justify-end">
                      @if (r.status === 'WAITING' || r.status === 'READY') {
                        <button type="button" class="btn btn-secondary btn-sm" [attr.aria-label]="'Cancelar reserva de ' + r.userName" (click)="cancel(r)">
                          <app-icon name="x" class="size-4" /> Cancelar
                        </button>
                      }
                    </div>
                  </td>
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
export class StaffReservationsPage {
  protected readonly api = inject(ApiService);
  protected readonly lookups = inject(Lookups);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly statusLabels = RESERVATION_STATUS_LABELS;
  protected readonly statuses = Object.keys(RESERVATION_STATUS_LABELS) as ReservationStatus[];
  protected readonly tone = statusTone;

  protected readonly perPage = 10;
  protected readonly page = signal(1);
  protected readonly userFilter = signal<Option | null>(null);
  protected readonly bookFilter = signal<Option | null>(null);
  protected readonly statusFilter = signal('');

  protected readonly list = httpResource<Paginated<Reservation>>(() => ({
    url: this.api.url('reservations'),
    params: cleanParams({
      userId: this.userFilter()?.id,
      bookId: this.bookFilter()?.id,
      status: this.statusFilter(),
      page: this.page(),
      perPage: this.perPage,
    }),
  }));
  protected readonly data = computed(() => this.list.value());
  protected readonly rows = computed(() => this.data()?.data ?? []);
  protected readonly errorText = computed(() => (this.list.error() ? errorMessage(this.list.error()) : ''));

  protected onUser(option: Option | null): void {
    this.userFilter.set(option);
    this.page.set(1);
  }

  protected onBook(option: Option | null): void {
    this.bookFilter.set(option);
    this.page.set(1);
  }

  protected onStatus(event: Event): void {
    this.statusFilter.set((event.target as HTMLSelectElement).value);
    this.page.set(1);
  }

  protected async cancel(r: Reservation): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Cancelar reserva',
      message:
        r.status === 'READY'
          ? `Se liberará el ejemplar ${r.copyCode} y pasará al siguiente de la cola.`
          : `¿Cancelar la reserva de «${r.bookTitle}» de ${r.userName}?`,
      confirmText: 'Cancelar reserva',
      cancelText: 'Volver',
      danger: true,
    });
    if (!ok) return;
    try {
      await this.api.patch(`reservations/${r.id}/cancel`);
      this.toast.success('Reserva cancelada');
      this.list.reload();
    } catch (err) {
      this.toast.error(errorMessage(err));
    }
  }
}
