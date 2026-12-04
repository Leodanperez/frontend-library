import { httpResource } from '@angular/common/http';
import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormField, FormRoot, form, required, validate } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api';
import { BookDetail, COPY_STATUS_LABELS, LoanPolicy } from '../../core/models';
import { dateInDays, emptyToNull, endOfDay, errorMessage } from '../../core/utils';
import { LabelPipe, MoneyPipe } from '../../shared/pipes';
import { Badge, statusTone } from '../../shared/ui/badge';
import { BookCover } from '../../shared/ui/book-cover';
import { Field, errorOf } from '../../shared/ui/field';
import { Icon } from '../../shared/ui/icon';
import { Modal } from '../../shared/ui/modal';
import { State } from '../../shared/ui/state';
import { ToastService } from '../../shared/ui/toast';

/** Detalle de un libro del catálogo con la acción de pedirlo en préstamo o reservarlo. */
@Component({
  selector: 'app-book-detail-dialog',
  imports: [RouterLink, FormRoot, FormField, Field, Modal, BookCover, Badge, Icon, State, LabelPipe, MoneyPipe],
  template: `
    <app-modal [title]="detail.value()?.title ?? 'Detalle del libro'" size="xl" (closed)="closed.emit()">
      @if (detail.isLoading()) {
        <app-state kind="loading" />
      } @else if (detail.error()) {
        <app-state kind="error" [message]="msg(detail.error())" />
      } @else if (detail.value(); as b) {
        <div class="grid gap-6 md:grid-cols-[10rem_1fr]">
          <div>
            <app-book-cover [src]="b.coverUrl" [alt]="'Portada de ' + b.title" [width]="160" [height]="224" class="mx-auto md:mx-0" />
          </div>
          <div class="min-w-0">
            <p class="text-sm text-slate-700">{{ b.authorFullName }}</p>
            <div class="mt-2 flex flex-wrap gap-2">
              <app-badge tone="indigo">{{ b.category }}</app-badge>
              <app-badge [tone]="b.available ? 'green' : 'amber'">{{ b.available ? b.availableCopies + ' disponible(s)' : 'Sin ejemplares disponibles' }}</app-badge>
            </div>
            @if (b.description) {
              <p class="mt-4 text-sm leading-relaxed text-slate-800">{{ b.description }}</p>
            }
            <dl class="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
              <div><dt class="text-slate-600">Editorial</dt><dd class="font-medium text-slate-900">{{ b.publisher ?? '—' }}</dd></div>
              <div><dt class="text-slate-600">Año</dt><dd class="font-medium text-slate-900">{{ b.publicationYear ?? '—' }}</dd></div>
              <div><dt class="text-slate-600">Páginas</dt><dd class="font-medium text-slate-900">{{ b.pages ?? '—' }}</dd></div>
              <div><dt class="text-slate-600">Idioma</dt><dd class="font-medium text-slate-900">{{ b.language ?? '—' }}</dd></div>
              <div><dt class="text-slate-600">ISBN</dt><dd class="font-medium text-slate-900">{{ b.isbn ?? '—' }}</dd></div>
            </dl>
          </div>
        </div>

        <section class="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-5" aria-labelledby="book-action">
          @if (serverError()) {
            <p class="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900" role="alert">
              <app-icon name="warning" class="mt-0.5 size-5 shrink-0" />
              {{ serverError() }}
            </p>
          }
          @if (b.requestedByMe) {
            <h3 id="book-action" class="flex items-center gap-2 text-base font-semibold text-slate-900">
              <app-icon name="check" class="size-5 text-emerald-700" /> Ya tienes este libro solicitado o en préstamo
            </h3>
            <p class="mt-1 text-sm text-slate-700">
              Un bibliotecario revisará tu solicitud. Te avisaremos cuando sea aprobada; si no se aprueba en 48 horas, se cancela sola.
            </p>
            <a routerLink="/my/loans" class="btn btn-secondary btn-sm mt-3" (click)="closed.emit()">Ver mis préstamos</a>
          } @else if (availableCopies().length > 0) {
            <h3 id="book-action" class="text-base font-semibold text-slate-900">Solicitar préstamo</h3>
            @if (b.myReservationStatus === 'READY') {
              <p class="mt-2 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-950">
                <app-icon name="bookmark" class="mt-0.5 size-5 shrink-0" />
                Tu reserva está lista: hay un ejemplar apartado para ti. Solicítalo antes de que venza el plazo.
              </p>
            }
            @if (policy.value(); as p) {
              <p class="mt-1 text-sm text-slate-700">
                Tu plazo máximo es de <strong>{{ p.loanDays }} días</strong> y puedes tener hasta <strong>{{ p.maxActiveLoans }}</strong> préstamos.
                La multa por atraso es de <strong>{{ p.finePerDay | money }}</strong> por día.
              </p>
            }
            <form [formRoot]="requestForm" class="mt-4 grid gap-4 sm:grid-cols-2" novalidate>
              <app-field label="Ejemplar" for="rq-copy" [required]="true" [error]="errorOf(requestForm.copyId)">
                <select id="rq-copy" class="input" [formField]="requestForm.copyId" [attr.aria-invalid]="errorOf(requestForm.copyId) ? 'true' : null" [attr.aria-describedby]="errorOf(requestForm.copyId) ? 'rq-copy-error' : null">
                  @for (c of availableCopies(); track c.id) {
                    <option [value]="c.id">{{ c.code }}{{ c.location ? ' · ' + c.location : '' }}{{ c.reservedForMe ? ' · apartado para ti' : '' }}</option>
                  }
                </select>
              </app-field>
              <app-field label="Devolver hasta" for="rq-due" [required]="true" [error]="errorOf(requestForm.dueDate)">
                <input id="rq-due" type="date" class="input" [min]="minDate" [max]="maxDate()" [formField]="requestForm.dueDate" [attr.aria-invalid]="errorOf(requestForm.dueDate) ? 'true' : null" [attr.aria-describedby]="errorOf(requestForm.dueDate) ? 'rq-due-error' : null" />
              </app-field>
              <div class="sm:col-span-2">
                <app-field label="Comentarios (opcional)" for="rq-obs">
                  <textarea id="rq-obs" rows="2" class="input" [formField]="requestForm.observations"></textarea>
                </app-field>
              </div>
              <div class="sm:col-span-2">
                <button type="submit" class="btn btn-primary" [disabled]="saving()">
                  <app-icon name="swap" /> {{ saving() ? 'Enviando…' : 'Solicitar préstamo' }}
                </button>
                <p class="mt-2 text-xs text-slate-600">Un bibliotecario aprobará tu solicitud. Si no se aprueba en 48 horas, se cancela sola.</p>
              </div>
            </form>
          } @else if (b.myReservationStatus === 'WAITING') {
            <h3 id="book-action" class="text-base font-semibold text-slate-900">Ya estás en la cola de espera</h3>
            <p class="mt-1 text-sm text-slate-700">Te avisaremos cuando se libere un ejemplar para ti. Tendrás 48 horas para solicitarlo.</p>
            <a routerLink="/my/reservations" class="btn btn-secondary btn-sm mt-3" (click)="closed.emit()">Ver mi reserva</a>
          } @else if (!canReserve()) {
            <h3 id="book-action" class="text-base font-semibold text-slate-900">Sin ejemplares en circulación</h3>
            <p class="mt-1 text-sm text-slate-700">
              Todos sus ejemplares están perdidos o dañados, por lo que no se puede pedir ni reservar por ahora. Consulta con la biblioteca.
            </p>
          } @else {
            @if (b.copies.length === 0) {
              <h3 id="book-action" class="text-base font-semibold text-slate-900">Aún no hay ejemplares de este libro</h3>
              <p class="mt-1 text-sm text-slate-700">
                Todavía no se registró ningún ejemplar. Reserva el libro y entrarás en la cola: te avisaremos cuando llegue el primero y tendrás 48 horas para solicitarlo.
              </p>
            } @else {
              <h3 id="book-action" class="text-base font-semibold text-slate-900">No hay ejemplares disponibles</h3>
              <p class="mt-1 text-sm text-slate-700">Reserva el libro y te avisaremos cuando se libere un ejemplar. Tendrás 48 horas para solicitarlo.</p>
            }
            <div class="mt-4 flex flex-wrap items-center gap-3">
              <button type="button" class="btn btn-primary" [disabled]="saving()" (click)="reserve(b)">
                <app-icon name="bookmark" /> {{ saving() ? 'Reservando…' : 'Reservar libro' }}
              </button>
              <a routerLink="/my/reservations" class="text-sm font-medium text-indigo-800 underline-offset-2 hover:underline" (click)="closed.emit()">Ver mis reservas</a>
            </div>
          }
        </section>

        <section class="mt-6" aria-labelledby="book-copies">
          <h3 id="book-copies" class="text-base font-semibold text-slate-900">Ejemplares</h3>
          <div class="mt-2 overflow-x-auto rounded-lg border border-slate-200">
            <table class="data-table">
              <caption class="sr-only">Ejemplares del libro</caption>
              <thead>
                <tr><th scope="col">Código</th><th scope="col">Estado</th><th scope="col">Ubicación</th></tr>
              </thead>
              <tbody>
                @for (c of b.copies; track c.id) {
                  <tr>
                    <td class="font-mono text-xs">{{ c.code }}</td>
                    <td>
                      @if (c.reservedForMe) {
                        <app-badge tone="green">Apartado para ti</app-badge>
                      } @else if (c.requested) {
                        <app-badge tone="blue">Solicitado</app-badge>
                      } @else {
                        <app-badge [tone]="tone(c.status)">{{ c.status | label: statusLabels }}</app-badge>
                      }
                    </td>
                    <td>{{ c.location ?? '—' }}</td>
                  </tr>
                } @empty {
                  <tr><td colspan="3" class="text-center text-slate-600">Este libro aún no tiene ejemplares.</td></tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      }
      <ng-container modal-footer>
        <button type="button" class="btn btn-secondary" (click)="closed.emit()">Cerrar</button>
      </ng-container>
    </app-modal>
  `,
})
export class BookDetailDialog {
  readonly bookId = input.required<number>();
  readonly closed = output<void>();
  /** Se emite cuando el usuario pidió o reservó el libro, para refrescar listados. */
  readonly changed = output<void>();

  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);

  protected readonly errorOf = errorOf;
  protected readonly statusLabels = COPY_STATUS_LABELS;
  protected readonly tone = statusTone;
  protected readonly minDate = dateInDays(1);

  protected readonly detail = httpResource<BookDetail>(() => ({ url: this.api.url(`catalog/${this.bookId()}`) }));
  protected readonly policy = httpResource<LoanPolicy>(() => ({ url: this.api.url('loan-policies/my') }));
  protected readonly maxDate = computed(() => dateInDays(this.policy.value()?.loanDays ?? 14));
  /**
   * Se puede reservar si aún no hay ejemplares registrados (se atiende al llegar el primero) o si algún ejemplar
   * está o volverá a estar en circulación. No se reserva cuando todos están perdidos o dañados.
   */
  protected readonly canReserve = computed(() => {
    const copies = this.detail.value()?.copies ?? [];
    return copies.length === 0 || copies.some((c) => c.status === 'AVAILABLE' || c.status === 'LOANED' || c.status === 'RESERVED');
  });
  protected readonly availableCopies = computed(() =>
    (this.detail.value()?.copies ?? [])
      .filter((c) => (c.status === 'AVAILABLE' && !c.requested) || c.reservedForMe)
      .sort((a, b) => Number(b.reservedForMe) - Number(a.reservedForMe)),
  );
  protected readonly saving = signal(false);
  protected readonly serverError = signal<string | null>(null);

  private readonly model = signal({ copyId: '', dueDate: '', observations: '' });
  protected readonly requestForm = form(
    this.model,
    (p) => {
      required(p.copyId, { message: 'Elige un ejemplar' });
      required(p.dueDate, { message: 'Elige la fecha de devolución' });
      validate(p.dueDate, ({ value }) => {
        if (!value()) return undefined;
        if (value() < this.minDate) return { kind: 'min', message: 'La fecha debe ser posterior a hoy' };
        if (value() > this.maxDate()) return { kind: 'max', message: 'Supera el plazo máximo permitido para tu perfil' };
        return undefined;
      });
    },
    { submission: { action: async () => this.request() } },
  );

  constructor() {
    // Valores por defecto en cuanto llegan los datos: primer ejemplar y plazo completo.
    effect(() => {
      const copies = this.availableCopies();
      const days = this.policy.value()?.loanDays;
      this.model.update((m) => ({
        ...m,
        copyId: copies.some((c) => String(c.id) === m.copyId) ? m.copyId : copies[0] ? String(copies[0].id) : '',
        dueDate: m.dueDate || (days ? dateInDays(days) : ''),
      }));
    });
  }

  protected msg(err: unknown): string {
    return errorMessage(err);
  }

  private async request(): Promise<void> {
    const b = this.detail.value();
    if (!b) return;
    const m = this.model();
    this.serverError.set(null);
    this.saving.set(true);
    try {
      await this.api.post(`catalog/${b.id}/request`, {
        bookCopyId: Number(m.copyId),
        dueDate: endOfDay(m.dueDate),
        observations: emptyToNull(m.observations),
      });
      this.toast.success('Solicitud enviada. Te avisaremos cuando sea aprobada.');
      this.changed.emit();
      this.detail.reload();
    } catch (err) {
      this.serverError.set(errorMessage(err));
      this.detail.reload();
    } finally {
      this.saving.set(false);
    }
  }

  protected async reserve(b: BookDetail): Promise<void> {
    this.serverError.set(null);
    this.saving.set(true);
    try {
      await this.api.post('reservations', { bookId: b.id });
      this.toast.success('Reserva registrada. Te avisaremos cuando haya un ejemplar para ti.');
      this.changed.emit();
      this.closed.emit();
    } catch (err) {
      this.serverError.set(errorMessage(err));
    } finally {
      this.saving.set(false);
    }
  }
}
