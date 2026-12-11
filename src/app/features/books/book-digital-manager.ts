import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { ApiService } from '@core/api';
import { DigitalInfo } from '@core/models';
import { errorMessage } from '@core/utils';
import { Badge } from '@shared/ui/badge';
import { ConfirmService } from '@shared/ui/confirm';
import { Icon } from '@shared/ui/icon';
import { PdfViewerDialog } from '@shared/ui/pdf-viewer-dialog';
import { ToastService } from '@shared/ui/toast';

/** Tamaño máximo que acepta el servidor por defecto (`MAX_UPLOAD_MB`); el servidor vuelve a validarlo. */
export const MAX_PDF_MB = 50;

/** PDF elegido al crear un libro; se sube cuando el libro ya existe. */
export interface PendingDigital {
  file: File;
  allowDownload: boolean;
}

/** Errores de validación de un archivo antes de enviarlo; `null` si es aceptable. */
export function pdfProblem(file: File): string | null {
  const looksLikePdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  if (!looksLikePdf) return 'El archivo debe ser un PDF.';
  if (file.size === 0) return 'El archivo está vacío.';
  if (file.size > MAX_PDF_MB * 1024 * 1024) return `El PDF supera el máximo de ${MAX_PDF_MB} MB.`;
  return null;
}

/**
 * Edición digital (PDF) de un libro, dentro del formulario del libro.
 *
 * - Libro existente (`bookId`): subir, reemplazar, quitar y cambiar la descarga se aplican al instante.
 * - Libro nuevo (`bookId = null`): solo se elige el archivo; lo sube el formulario al guardar (ver `selection`).
 */
@Component({
  selector: 'app-book-digital-manager',
  imports: [DatePipe, Badge, Icon, PdfViewerDialog],
  template: `
    <fieldset class="rounded-xl border border-outline-variant p-4">
      <legend class="px-1 text-sm font-semibold text-on-surface">Edición digital (PDF)</legend>
      <p class="text-pretty text-xs text-on-surface-variant">
        Opcional. Los usuarios con sesión podrán leerlo en línea desde el catálogo, sin pedirlo en préstamo. Máximo {{ maxMb }} MB.
      </p>

      @if (bookId() !== null && info.isLoading()) {
        <p class="mt-3 text-sm text-on-surface-variant" role="status">Cargando…</p>
      } @else if (bookId() !== null && info.value()?.present) {
        @let d = info.value()!;
        <div class="mt-3 flex flex-wrap items-start gap-3 rounded-lg bg-surface-container-low p-3">
          <app-icon name="book" class="mt-0.5 size-5 shrink-0 text-primary-ink" />
          <div class="min-w-0 flex-1">
            <p class="wrap-break-word text-sm font-medium text-on-surface">{{ d.fileName }}</p>
            <p class="text-xs text-on-surface-variant">
              {{ sizeLabel(d.sizeBytes) }} · subido el {{ d.uploadedAt | date: 'dd/MM/yyyy' }}
            </p>
            <p class="mt-1.5 flex flex-wrap gap-2">
              <app-badge tone="blue">{{ d.reads }} lecturas</app-badge>
              <app-badge tone="slate">{{ d.downloads }} descargas</app-badge>
            </p>
          </div>
          <div class="flex flex-wrap gap-2">
            <button type="button" class="btn btn-secondary btn-sm" (click)="viewing.set(true)"><app-icon name="eye" class="size-4" /> Ver</button>
            <button type="button" class="btn btn-secondary btn-sm text-status-danger" [disabled]="busy()" (click)="remove()">
              <app-icon name="trash" class="size-4" /> Quitar
            </button>
          </div>
        </div>
        <label class="mt-3 flex items-start gap-2 text-sm text-on-surface">
          <input
            type="checkbox"
            class="mt-0.5 size-4 rounded border-outline accent-primary-container"
            [checked]="d.allowDownload"
            [disabled]="busy()"
            (change)="toggleDownload($event)"
          />
          <span>
            Permitir descargar el PDF
            <span class="block text-xs text-on-surface-variant">Si está desmarcado, solo se puede leer en pantalla.</span>
          </span>
        </label>
      }

      <div class="mt-3">
        <label class="label" [for]="inputId">{{ chooseLabel() }}</label>
        <input
          [id]="inputId"
          type="file"
          accept="application/pdf,.pdf"
          class="input file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-primary-fixed file:px-3 file:py-1 file:text-sm file:font-medium file:text-primary-ink"
          [disabled]="busy()"
          [attr.aria-invalid]="fileError() ? 'true' : null"
          [attr.aria-describedby]="fileError() ? inputId + '-error' : null"
          (change)="onFile($event)"
        />
        @if (fileError()) {
          <p class="mt-1 text-xs font-medium text-status-danger" role="alert" [id]="inputId + '-error'">{{ fileError() }}</p>
        }
        @if (bookId() === null && pending(); as p) {
          <label class="mt-3 flex items-start gap-2 text-sm text-on-surface">
            <input
              type="checkbox"
              class="mt-0.5 size-4 rounded border-outline accent-primary-container"
              [checked]="p.allowDownload"
              (change)="onPendingDownload($event)"
            />
            <span>Permitir descargar el PDF</span>
          </label>
          <p class="mt-1 text-xs text-on-surface-variant">Se subirá «{{ p.file.name }}» ({{ sizeLabel(p.file.size) }}) al guardar el libro.</p>
        }
        @if (busy()) {
          <p class="mt-2 text-xs text-on-surface-variant" role="status">Subiendo el PDF…</p>
        }
      </div>
    </fieldset>

    @if (viewing() && info.value(); as d) {
      <app-pdf-viewer-dialog
        [bookId]="bookId()!"
        [title]="d.fileName ?? 'Libro digital'"
        [fileName]="d.fileName ?? 'libro.pdf'"
        [allowDownload]="true"
        (closed)="viewing.set(false)"
      />
    }
  `,
})
export class BookDigitalManager {
  /** Libro existente, o `null` mientras se crea uno nuevo. */
  readonly bookId = input<number | null>(null);
  /** Libro nuevo: el PDF elegido y si se permitirá descargarlo (o `null` si se quitó). */
  readonly selection = output<PendingDigital | null>();
  /** Se subió, cambió o quitó el PDF de un libro existente: hay que refrescar los listados. */
  readonly changed = output<void>();

  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly maxMb = MAX_PDF_MB;
  protected readonly inputId = 'book-digital-file';
  protected readonly busy = signal(false);
  protected readonly viewing = signal(false);
  protected readonly fileError = signal('');
  protected readonly pending = signal<PendingDigital | null>(null);

  protected readonly info = httpResource<DigitalInfo>(() => {
    const id = this.bookId();
    return id === null ? undefined : { url: this.api.url(`books/${id}/digital`) };
  });
  protected readonly chooseLabel = computed(() => (this.info.value()?.present ? 'Reemplazar por otro PDF' : 'Elegir el PDF del libro'));

  protected sizeLabel(bytes: number | null): string {
    if (bytes === null) return '—';
    return bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }

  protected async onFile(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.item(0) ?? null;
    this.fileError.set('');
    if (!file) {
      this.pending.set(null);
      this.selection.emit(null);
      return;
    }
    const problem = pdfProblem(file);
    if (problem) {
      this.fileError.set(problem);
      input.value = '';
      this.pending.set(null);
      this.selection.emit(null);
      return;
    }

    if (this.bookId() === null) {
      const next = { file, allowDownload: this.pending()?.allowDownload ?? false };
      this.pending.set(next);
      this.selection.emit(next);
      return;
    }

    await this.upload(file, input);
  }

  protected onPendingDownload(event: Event): void {
    const current = this.pending();
    if (!current) return;
    const next = { ...current, allowDownload: (event.target as HTMLInputElement).checked };
    this.pending.set(next);
    this.selection.emit(next);
  }

  private async upload(file: File, input: HTMLInputElement): Promise<void> {
    const id = this.bookId();
    if (id === null) return;
    const body = new FormData();
    body.append('file', file);
    body.append('allowDownload', String(this.info.value()?.allowDownload ?? false));
    this.busy.set(true);
    try {
      await this.api.upload<DigitalInfo>(`books/${id}/digital`, body);
      this.toast.success('PDF guardado correctamente');
      this.info.reload();
      this.changed.emit();
    } catch (err) {
      this.fileError.set(errorMessage(err));
    } finally {
      input.value = '';
      this.busy.set(false);
    }
  }

  protected async toggleDownload(event: Event): Promise<void> {
    const checkbox = event.target as HTMLInputElement;
    const id = this.bookId();
    if (id === null) return;
    this.busy.set(true);
    try {
      await this.api.patch(`books/${id}/digital/settings`, { allowDownload: checkbox.checked });
      this.toast.success(checkbox.checked ? 'Se permite descargar el PDF' : 'El PDF queda solo para lectura en línea');
      this.info.reload();
      this.changed.emit();
    } catch (err) {
      checkbox.checked = !checkbox.checked;
      this.toast.error(errorMessage(err));
    } finally {
      this.busy.set(false);
    }
  }

  protected async remove(): Promise<void> {
    const id = this.bookId();
    if (id === null) return;
    const ok = await this.confirm.ask({
      title: 'Quitar el PDF',
      message: 'Los usuarios dejarán de poder leer este libro en línea. El libro y sus ejemplares no se tocan.',
      confirmText: 'Quitar PDF',
      danger: true,
    });
    if (!ok) return;
    this.busy.set(true);
    try {
      await this.api.delete(`books/${id}/digital`);
      this.toast.success('Edición digital eliminada');
      this.info.reload();
      this.changed.emit();
    } catch (err) {
      this.toast.error(errorMessage(err));
    } finally {
      this.busy.set(false);
    }
  }
}
