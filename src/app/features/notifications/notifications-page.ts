import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { ApiService, cleanParams } from '../../core/api';
import { AppNotification, NotificationType, Paginated } from '../../core/models';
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
      <button type="button" class="btn btn-secondary" [disabled]="unreadCount() === 0" (click)="markAll()">
        <app-icon name="check" /> Marcar todas como leídas
      </button>
    </app-page-header>

    <section class="card">
      <div class="flex items-center gap-4 border-b border-slate-200 px-4 py-3">
        <label class="flex items-center gap-2 text-sm text-slate-800">
          <input type="checkbox" class="size-4 rounded border-slate-400 accent-indigo-700" [checked]="unreadOnly()" (change)="onUnreadOnly($event)" />
          Mostrar solo sin leer
        </label>
        <p class="ml-auto text-sm text-slate-700" aria-live="polite">{{ unreadCount() }} sin leer</p>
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
        <ul class="divide-y divide-slate-100">
          @for (n of rows(); track n.id) {
            <li class="flex items-start gap-4 px-4 py-4" [class.bg-indigo-50]="!n.read">
              <span class="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full" [class]="n.read ? 'bg-slate-100 text-slate-700' : 'bg-indigo-100 text-indigo-800'">
                <app-icon [name]="icons[n.type]" />
              </span>
              <div class="min-w-0 flex-1">
                <p class="text-sm font-semibold text-slate-900">
                  {{ n.title }}
                  @if (!n.read) {
                    <span class="ml-2 rounded-full bg-indigo-700 px-2 py-0.5 text-xs font-medium text-white">Nueva</span>
                  }
                </p>
                <p class="mt-0.5 text-sm text-slate-700">{{ n.message }}</p>
                <p class="mt-1 text-xs text-slate-600">{{ n.createdAt | date: "dd/MM/yyyy 'a las' HH:mm" }}</p>
              </div>
              @if (!n.read) {
                <button type="button" class="btn btn-ghost btn-sm" [attr.aria-label]="'Marcar como leída: ' + n.title" (click)="markRead(n)">Marcar leída</button>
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

  protected readonly icons = ICONS;
  protected readonly perPage = 10;
  protected readonly page = signal(1);
  protected readonly unreadOnly = signal(false);

  protected readonly list = httpResource<Paginated<AppNotification>>(() => ({
    url: this.api.url('notifications/my'),
    params: cleanParams({ unreadOnly: this.unreadOnly(), page: this.page(), perPage: this.perPage }),
  }));
  private readonly unread = httpResource<{ unread: number }>(() => ({ url: this.api.url('notifications/my/unread-count') }));

  protected readonly data = computed(() => this.list.value());
  protected readonly rows = computed(() => this.data()?.data ?? []);
  protected readonly unreadCount = computed(() => this.unread.value()?.unread ?? 0);
  protected readonly errorText = computed(() => (this.list.error() ? errorMessage(this.list.error()) : ''));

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
    this.unread.reload();
  }
}
