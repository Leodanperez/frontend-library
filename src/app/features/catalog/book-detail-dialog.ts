import { httpResource } from '@angular/common/http';
import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormField, FormRoot, form, required, validate } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { ApiService } from '@core/api';
import { BookDetail, COPY_CONDITION_LABELS, COPY_STATUS_LABELS, CopyCondition, LoanPolicy } from '@core/models';
import { dateInDays, emptyToNull, endOfDay, errorMessage } from '@core/utils';
import { LabelPipe, MoneyPipe } from '@shared/pipes';
import { Badge, Tone, statusTone } from '@shared/ui/badge';
import { BookCover } from '@shared/ui/book-cover';
import { DateTimePicker } from '@shared/ui/date-time-picker';
import { Field, errorOf } from '@shared/ui/field';
import { Icon } from '@shared/ui/icon';
import { Modal } from '@shared/ui/modal';
import { PdfViewerDialog } from '@shared/ui/pdf-viewer-dialog';
import { State } from '@shared/ui/state';
import { ToastService } from '@shared/ui/toast';

/** Detalle de un libro del catálogo con la acción de pedirlo en préstamo o reservarlo. */
@Component({
  selector: 'app-book-detail-dialog',
  imports: [RouterLink, FormRoot, FormField, Field, Modal, BookCover, Badge, Icon, State, LabelPipe, MoneyPipe, DateTimePicker, PdfViewerDialog],
  template: `
     <app-modal [title]="detail.value()?.title ?? 'Detalle del libro'" size="xl" (closed)="closed.emit()">
      @if (detail.isLoading()) {
        <app-state kind="loading" />
      } @else if (detail.error()) {
        <app-state kind="error" [message]="msg(detail.error())" />
      } @else if (detail.value(); as b) {
        <!-- Cabecera: portada centrada y compacta en móvil, columna lateral desde md -->
        <div class="grid gap-4 sm:gap-6 md:grid-cols-[10rem_minmax(0,1fr)]">
          <app-book-cover
            class="mx-auto w-28 shadow-sm sm:w-32 md:mx-0 md:w-40"
            [fluid]="true"
            [src]="b.coverUrl"
            [alt]="'Portada de ' + b.title"
            [width]="160"
            [height]="224"
            [priority]="true"
          />
          <div class="min-w-0 text-center md:text-left">
            <p class="text-sm text-on-surface-variant sm:text-base">{{ b.authorFullName }}</p>
            <div class="mt-2 flex flex-wrap justify-center gap-2 md:justify-start">
              <app-badge tone="indigo">{{ b.category }}</app-badge>
              <app-badge [tone]="b.available ? 'green' : 'amber'">{{ b.available ? b.availableCopies + ' disponible(s)' : 'Sin ejemplares disponibles' }}</app-badge>
            </div>
            @if (b.description) {
              <p class="mt-4 text-pretty text-left text-sm leading-relaxed text-on-surface">{{ b.description }}</p>
            }
            <dl class="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 rounded-lg bg-surface-container-low p-3 text-left text-sm sm:grid-cols-3 sm:gap-x-6 sm:bg-transparent sm:p-0">
              <div class="min-w-0"><dt class="text-xs text-on-surface-variant sm:text-sm">Editorial</dt><dd class="wrap-break-word font-medium text-on-surface">{{ b.publisher ?? '—' }}</dd></div>
              <div class="min-w-0"><dt class="text-xs text-on-surface-variant sm:text-sm">Año</dt><dd class="font-medium text-on-surface">{{ b.publicationYear ?? '—' }}</dd></div>
              <div class="min-w-0"><dt class="text-xs text-on-surface-variant sm:text-sm">Páginas</dt><dd class="font-medium text-on-surface">{{ b.pages ?? '—' }}</dd></div>
              <div class="min-w-0"><dt class="text-xs text-on-surface-variant sm:text-sm">Idioma</dt><dd class="wrap-break-word font-medium text-on-surface">{{ b.language ?? '—' }}</dd></div>
              <div class="col-span-2 min-w-0 sm:col-span-1"><dt class="text-xs text-on-surface-variant sm:text-sm">ISBN</dt><dd class="break-all font-mono text-xs font-medium text-on-surface sm:text-sm">{{ b.isbn ?? '—' }}</dd></div>
            </dl>
          </div>
        </div>

        <!-- Versión digital: lectura en línea, sin préstamo -->
        @if (b.digital) {
          <section class="mt-5 rounded-xl border border-outline-variant bg-primary-fixed p-4 sm:mt-6 sm:p-5" aria-labelledby="book-digital">
            <h3 id="book-digital" class="flex items-center gap-2 text-base font-semibold text-on-surface">
              <app-icon name="eye" class="size-5 shrink-0" /> Versión digital disponible
            </h3>
            <p class="mt-1 text-pretty text-sm text-on-surface-variant">
              Léelo ahora en línea, sin pedirlo en préstamo.
              {{ b.allowDownload ? 'También puedes descargarlo.' : 'Es de solo lectura en pantalla.' }}
            </p>
            <button type="button" class="btn btn-primary mt-3 w-full sm:w-auto" (click)="reading.set(true)">
              <app-icon name="eye" /> Leer en línea
            </button>
          </section>
        }

        <!-- Un libro solo digital (sin ejemplares) no tiene préstamo ni reserva -->
        @if (b.copies.length > 0 || !b.digital) {
        <!-- Acción principal -->
        <section class="mt-5 rounded-xl border border-outline-variant bg-surface-container-low p-4 sm:mt-6 sm:p-5" aria-labelledby="book-action">
          @if (serverError()) {
            <p class="mb-4 flex items-start gap-2 rounded-lg border border-status-danger/40 bg-error-container p-3 text-sm text-status-danger" role="alert">
              <app-icon name="warning" class="mt-0.5 size-5 shrink-0" />
              <span class="min-w-0 wrap-break-word">{{ serverError() }}</span>
            </p>
          }
          @if (b.requestedByMe) {
            <h3 id="book-action" class="flex items-start gap-2 text-base font-semibold text-on-surface">
              <app-icon name="check" class="mt-0.5 size-5 shrink-0 text-emerald-700" />
              <span>Ya tienes este libro solicitado o en préstamo</span>
            </h3>
            <p class="mt-1 text-pretty text-sm text-on-surface-variant">
              Un bibliotecario revisará tu solicitud. Te avisaremos cuando sea aprobada; si no se aprueba en 48 horas, se cancela sola.
            </p>
            <a routerLink="/my/loans" class="btn btn-secondary btn-sm mt-3 w-full sm:w-auto" (click)="closed.emit()">Ver mis préstamos</a>
          } @else if (availableCopies().length > 0) {
            <h3 id="book-action" class="text-base font-semibold text-on-surface">Solicitar préstamo</h3>
            @if (b.myReservationStatus === 'READY') {
              <p class="mt-2 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-950">
                <app-icon name="bookmark" class="mt-0.5 size-5 shrink-0" />
                <span>Tu reserva está lista: hay un ejemplar apartado para ti. Solicítalo antes de que venza el plazo.</span>
              </p>
            }
            @if (policy.value(); as p) {
              <ul class="mt-3 grid gap-2 text-sm text-on-surface-variant sm:grid-cols-3">
                <li class="rounded-lg bg-surface px-3 py-2"><span class="block text-xs">Plazo máximo</span><strong class="text-on-surface">{{ p.loanDays }} días</strong></li>
                <li class="rounded-lg bg-surface px-3 py-2"><span class="block text-xs">Préstamos simultáneos</span><strong class="text-on-surface">Hasta {{ p.maxActiveLoans }}</strong></li>
                <li class="rounded-lg bg-surface px-3 py-2"><span class="block text-xs">Multa por atraso</span><strong class="text-on-surface">{{ p.finePerDay | money }} por día</strong></li>
              </ul>
            }
            <form [formRoot]="requestForm" class="mt-4 grid gap-4 sm:grid-cols-2" novalidate>
              <app-field label="Ejemplar" for="rq-copy" [required]="true" [error]="errorOf(requestForm.copyId)">
                <select id="rq-copy" class="input" [formField]="requestForm.copyId" [attr.aria-invalid]="errorOf(requestForm.copyId) ? 'true' : null" [attr.aria-describedby]="errorOf(requestForm.copyId) ? 'rq-copy-error' : null">
                  @for (c of availableCopies(); track c.id) {
                    <option [value]="c.id">{{ c.code }} · {{ c.condition | label: conditionLabels }}{{ c.location ? ' · ' + c.location : '' }}{{ c.reservedForMe ? ' · apartado para ti' : '' }}</option>
                  }
                </select>
                @if (selectedCopy(); as sc) {
                  <p class="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-on-surface-variant">
                    Condición del ejemplar:
                    <app-badge [tone]="conditionTone(sc.condition)">{{ sc.condition | label: conditionLabels }}</app-badge>
                  </p>
                }
              </app-field>
              <app-field label="Devolver hasta" for="rq-due" [required]="true" [error]="errorOf(requestForm.dueDate)">
                <app-date-time-picker id="rq-due" type="date" [formField]="requestForm.dueDate" [errorId]="errorOf(requestForm.dueDate) ? 'rq-due-error' : ''" />
              </app-field>
              <div class="sm:col-span-2">
                <app-field label="Comentarios (opcional)" for="rq-obs">
                  <textarea id="rq-obs" rows="2" class="input resize-y" [formField]="requestForm.observations"></textarea>
                </app-field>
              </div>
              <div class="flex flex-col gap-2 sm:col-span-2 sm:flex-row sm:items-center sm:gap-4">
                <button type="submit" class="btn btn-primary w-full shrink-0 sm:w-auto" [disabled]="saving()">
                  <app-icon name="swap" /> {{ saving() ? 'Enviando…' : 'Solicitar préstamo' }}
                </button>
                <p class="text-pretty text-xs text-on-surface-variant">Un bibliotecario aprobará tu solicitud. Si no se aprueba en 48 horas, se cancela sola.</p>
              </div>
            </form>
          } @else if (b.myReservationStatus === 'WAITING') {
            <h3 id="book-action" class="text-base font-semibold text-on-surface">Ya estás en la cola de espera</h3>
            <p class="mt-1 text-pretty text-sm text-on-surface-variant">Te avisaremos cuando se libere un ejemplar para ti. Tendrás 48 horas para solicitarlo.</p>
            <a routerLink="/my/reservations" class="btn btn-secondary btn-sm mt-3 w-full sm:w-auto" (click)="closed.emit()">Ver mi reserva</a>
          } @else if (!canReserve()) {
            <h3 id="book-action" class="text-base font-semibold text-on-surface">Sin ejemplares en circulación</h3>
            <p class="mt-1 text-pretty text-sm text-on-surface-variant">
              Todos sus ejemplares están perdidos o dañados, por lo que no se puede pedir ni reservar por ahora. Consulta con la biblioteca.
            </p>
          } @else {
            @if (b.copies.length === 0) {
              <h3 id="book-action" class="text-base font-semibold text-on-surface">Aún no hay ejemplares de este libro</h3>
              <p class="mt-1 text-pretty text-sm text-on-surface-variant">
                Todavía no se registró ningún ejemplar. Reserva el libro y entrarás en la cola: te avisaremos cuando llegue el primero y tendrás 48 horas para solicitarlo.
              </p>
            } @else {
              <h3 id="book-action" class="text-base font-semibold text-on-surface">No hay ejemplares disponibles</h3>
              <p class="mt-1 text-pretty text-sm text-on-surface-variant">Reserva el libro y te avisaremos cuando se libere un ejemplar. Tendrás 48 horas para solicitarlo.</p>
            }
            <div class="mt-4 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
              <button type="button" class="btn btn-primary w-full sm:w-auto" [disabled]="saving()" (click)="reserve(b)">
                <app-icon name="bookmark" /> {{ saving() ? 'Reservando…' : 'Reservar libro' }}
              </button>
              <a routerLink="/my/reservations" class="py-1 text-center text-sm font-medium text-primary-ink underline-offset-2 hover:underline sm:text-left" (click)="closed.emit()">Ver mis reservas</a>
            </div>
          }
        </section>

        <!-- Ejemplares: lista compacta en móvil, tabla desde sm -->
        <section class="mt-5 sm:mt-6" aria-labelledby="book-copies">
          <h3 id="book-copies" class="text-base font-semibold text-on-surface">
            Ejemplares <span class="font-normal text-on-surface-variant">({{ b.copies.length }})</span>
          </h3>

          @if (b.copies.length === 0) {
            <p class="mt-2 rounded-lg border border-outline-variant p-4 text-center text-sm text-on-surface-variant">Este libro aún no tiene ejemplares.</p>
          } @else {
            <ul class="mt-2 divide-y divide-outline-variant overflow-hidden rounded-lg border border-outline-variant sm:hidden">
              @for (c of b.copies; track c.id) {
                @let s = copyBadge(c);
                <li class="flex items-center justify-between gap-3 px-3 py-2.5">
                  <div class="min-w-0">
                    <p class="font-mono text-xs text-on-surface">{{ c.code }}</p>
                    <p class="truncate text-xs text-on-surface-variant">{{ c.location ?? 'Sin ubicación' }} · Condición: {{ c.condition | label: conditionLabels }}</p>
                  </div>
                  <app-badge class="shrink-0" [tone]="s.tone">{{ s.label ?? (c.status | label: statusLabels) }}</app-badge>
                </li>
              }
            </ul>

            <div class="mt-2 hidden overflow-x-auto rounded-lg border border-outline-variant sm:block">
              <table class="data-table">
                <caption class="sr-only">Ejemplares del libro</caption>
                <thead>
                  <tr><th scope="col">Código</th><th scope="col">Estado</th><th scope="col">Condición</th><th scope="col">Ubicación</th></tr>
                </thead>
                <tbody>
                  @for (c of b.copies; track c.id) {
                    @let s = copyBadge(c);
                    <tr>
                      <td class="font-mono text-xs">{{ c.code }}</td>
                      <td><app-badge [tone]="s.tone">{{ s.label ?? (c.status | label: statusLabels) }}</app-badge></td>
                      <td><app-badge [tone]="conditionTone(c.condition)">{{ c.condition | label: conditionLabels }}</app-badge></td>
                      <td>{{ c.location ?? '—' }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </section>
        }
      }
      <ng-container modal-footer>
        <button type="button" class="btn btn-secondary w-full sm:w-auto" (click)="closed.emit()">Cerrar</button>
      </ng-container>
    </app-modal>

    @if (reading() && detail.value(); as b) {
      <app-pdf-viewer-dialog
        [bookId]="b.id"
        [title]="b.title"
        [subtitle]="b.authorFullName"
        [fileName]="b.title + '.pdf'"
        [allowDownload]="b.allowDownload"
        (closed)="reading.set(false)"
      />
    }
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
  protected readonly conditionLabels = COPY_CONDITION_LABELS;
  protected conditionTone(condition: CopyCondition): Tone {
    return { NEW: 'blue', GOOD: 'green', FAIR: 'amber', DAMAGED: 'red' }[condition] as Tone;
  }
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
  /** El visor de PDF está abierto. */
  protected readonly reading = signal(false);
  protected readonly serverError = signal<string | null>(null);

  private readonly model = signal({ copyId: '', dueDate: '', observations: '' });
  protected readonly selectedCopy = computed(() => this.availableCopies().find((c) => String(c.id) === this.model().copyId));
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

  /** Tono y texto del badge de un ejemplar; si `label` es null se usa la etiqueta del estado. */
  protected copyBadge(c: BookDetail['copies'][number]): { tone: ReturnType<typeof statusTone>; label: string | null } {
    if (c.reservedForMe) return { tone: 'green', label: 'Apartado para ti' };
    if (c.requested) return { tone: 'blue', label: 'Solicitado' };
    return { tone: statusTone(c.status), label: null };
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
