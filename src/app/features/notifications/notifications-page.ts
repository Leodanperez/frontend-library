import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { ApiService, cleanParams } from '../../core/api';
import { AppNotification, NotificationType, Paginated } from '../../core/models';
import { NotificationStream } from '../../core/notification-stream';
import { errorMessage } from '../../core/utils';
import { Icon } from '../../shared/ui/icon';
import { PageHeader } from '../../shared/ui/page-header';
import { Pagination } from '../../shared/ui/pagination';
import { State } from '../../shared/ui/state';
import { ToastService } from '../../shared/ui/toast';

const ICONS: Record<NotificationType, string> = {
  LOAN_APPROVED: 'check',
  LOAN_DUE_SOON: 'clock',
  LOAN_OVERDUE: 'warning',
  RESERVATION_READY: 'bookmark',
  RESERVATION_EXPIRED: 'ban',
  FINE_ISSUED: 'cash',
  GENERAL: 'info',
};

@Component({
  selector: 'app-notifications-page',
  imports: [DatePipe, PageHeader, Pagination, Icon, State],
  template: `
    <app-page-header title="Notificaciones" subtitle="Avisos de préstamos, reservas y multas.">
      <button type="button" class="btn btn-secondary w-full sm:w-auto" [disabled]="unreadCount() === 0" (click)="markAll()">
        <app-icon name="check" /> Marcar todas como leídas
      </button>
    </app-page-header>

    <section class="card overflow-hidden">
      <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-outline-variant px-3 py-3 sm:px-4">
        <label class="flex min-h-9 items-center gap-2 text-sm text-on-surface">
          <input type="checkbox" class="size-4 rounded border-outline accent-primary-container" [checked]="unreadOnly()" (change)="onUnreadOnly($event)" />
          Mostrar solo sin leer
        </label>
        <p class="text-sm text-on-surface-variant" aria-live="polite">{{ unreadCount() }} sin leer</p>
      </div>

      @if (list.isLoading()) {
        <app-state kind="loading" />
      } @else if (list.error()) {
        <app-state kind="error" [message]="errorText()">
          <button type="button" class="btn btn-secondary mt-2" (click)="list.reload()">Reintentar</button>
        </app-state>
      } @else if (rows().length === 0) {
        <app-state icon="bell" [message]="unreadOnly() ? 'No tienes notificaciones sin leer' : 'Aún no tienes notificaciones'" />
      } @else {
        <ul class="divide-y divide-outline-variant">
          @for (n of rows(); track n.id) {
            <!-- Móvil: icono + texto, botón debajo. Desde sm: botón a la derecha -->
            <li
              class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 px-3 py-3 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-x-4 sm:px-4 sm:py-4"
              [class.bg-primary-fixed]="!n.read"
            >
              <span
                class="row-span-2 mt-0.5 grid size-9 shrink-0 place-items-center rounded-full sm:row-span-1"
                [class]="n.read ? 'bg-surface-container-high text-on-surface-variant' : 'bg-primary-fixed text-primary-ink'"
              >
                <app-icon [name]="icons[n.type]" />
              </span>
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <p class="wrap-break-word text-sm font-semibold text-on-surface">{{ n.title }}</p>
                  @if (!n.read) {
                    <span class="rounded-full bg-primary-container px-2 py-0.5 text-xs font-medium text-white">Nueva</span>
                  }
                </div>
                <p class="mt-0.5 text-pretty wrap-break-word text-sm text-on-surface-variant">{{ n.message }}</p>
                <p class="mt-1 text-xs text-on-surface-variant">{{ n.createdAt | date: "dd/MM/yyyy 'a las' HH:mm" }}</p>
              </div>
              @if (!n.read) {
                <button
                  type="button"
                  class="btn btn-ghost btn-sm col-start-2 mt-2 justify-self-start sm:col-start-3 sm:row-start-1 sm:mt-0 sm:self-center"
                  [attr.aria-label]="'Marcar como leída: ' + n.title"
                  (click)="markRead(n)"
                >
                  Marcar leída
                </button>
              }
            </li>
          }
        </ul>
        <app-pagination [(page)]="page" [lastPage]="data()?.lastPage ?? 1" [total]="data()?.total ?? 0" [perPage]="perPage" />
      }
    </section>
  `,
})
export class NotificationsPage {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly stream = inject(NotificationStream);

  protected readonly icons = ICONS;
  protected readonly perPage = 10;
  protected readonly page = signal(1);
  protected readonly unreadOnly = signal(false);

  protected readonly list = httpResource<Paginated<AppNotification>>(() => ({
    url: this.api.url('notifications/my'),
    params: cleanParams({ unreadOnly: this.unreadOnly(), page: this.page(), perPage: this.perPage }),
  }));

  protected readonly data = computed(() => this.list.value());
  protected readonly rows = computed(() => this.data()?.data ?? []);
  /** Contador en tiempo real (el servidor lo actualiza al llegar una notificación o al leerla desde otra pestaña). */
  protected readonly unreadCount = this.stream.unread;
  protected readonly errorText = computed(() => (this.list.error() ? errorMessage(this.list.error()) : ''));

  private seenArrivals = this.stream.arrivals();

  constructor() {
    // Cuando llega una notificación nueva la lista se actualiza sola, sin recargar la página.
    effect(() => {
      const arrivals = this.stream.arrivals();
      if (arrivals === this.seenArrivals) return;
      this.seenArrivals = arrivals;
      untracked(() => this.list.reload());
    });
  }

  protected onUnreadOnly(event: Event): void {
    this.unreadOnly.set((event.target as HTMLInputElement).checked);
    this.page.set(1);
  }

  protected async markRead(n: AppNotification): Promise<void> {
    try {
      await this.api.patch(`notifications/${n.id}/read`);
      this.refresh();
    } catch (err) {
      this.toast.error(errorMessage(err));
    }
  }

  protected async markAll(): Promise<void> {
    try {
      await this.api.patch('notifications/my/read-all');
      this.toast.success('Notificaciones marcadas como leídas');
      this.refresh();
    } catch (err) {
      this.toast.error(errorMessage(err));
    }
  }

  private refresh(): void {
    this.list.reload();
    void this.stream.refreshUnread();
  }
}
