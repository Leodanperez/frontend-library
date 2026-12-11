import { Component, DestroyRef, effect, inject, input, output, signal, untracked } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ApiService } from '@core/api';
import { errorMessage } from '@core/utils';
import { Icon } from './icon';
import { Modal } from './modal';
import { State } from './state';
import { ToastService } from './toast';

/**
 * Lector de PDF dentro de un diálogo. El archivo se pide con la sesión del usuario (cookie JWT, con renovación
 * automática del token) y se muestra desde un `blob:` local: nunca hay un enlace público al PDF.
 *
 * Con la descarga desactivada se oculta la barra del visor del navegador y no se ofrece el botón de descarga.
 * Es una medida de uso, no una protección contra copia: lo que se muestra en pantalla siempre llega al navegador.
 */
@Component({
  selector: 'app-pdf-viewer-dialog',
  imports: [Modal, State, Icon],
  template: `
    <app-modal [title]="title()" [subtitle]="subtitle()" size="xl" (closed)="closed.emit()">
      @if (loading()) {
        <app-state kind="loading" />
      } @else if (error()) {
        <app-state kind="error" [message]="error()" />
      } @else if (viewerUrl(); as url) {
        <iframe
          class="block h-[62dvh] w-full rounded-lg border border-outline-variant bg-surface"
          [src]="url"
          [title]="'Lectura de ' + title()"
        ></iframe>
        @if (!allowDownload()) {
          <p class="mt-2 text-xs text-on-surface-variant">Este libro es de solo lectura en línea.</p>
        }
      }
      <ng-container modal-footer>
        @if (allowDownload() && !error()) {
          <button type="button" class="btn btn-secondary w-full sm:w-auto" [disabled]="downloading()" (click)="download()">
            <app-icon name="download" /> {{ downloading() ? 'Descargando…' : 'Descargar PDF' }}
          </button>
        }
        <button type="button" class="btn btn-secondary w-full sm:w-auto" (click)="closed.emit()">Cerrar</button>
      </ng-container>
    </app-modal>
  `,
})
export class PdfViewerDialog {
  readonly bookId = input.required<number>();
  readonly title = input.required<string>();
  readonly subtitle = input('');
  /** Nombre con el que se guarda si se descarga. */
  readonly fileName = input('libro.pdf');
  readonly allowDownload = input(false);
  readonly closed = output<void>();

  private readonly api = inject(ApiService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly toast = inject(ToastService);

  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly viewerUrl = signal<SafeResourceUrl | null>(null);
  protected readonly downloading = signal(false);

  private objectUrl: string | null = null;

  constructor() {
    effect(() => {
      const id = this.bookId();
      untracked(() => void this.load(id));
    });
    inject(DestroyRef).onDestroy(() => this.release());
  }

  private async load(id: number): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    this.release();
    try {
      const blob = await this.api.blob(`books/${id}/digital/file`);
      this.objectUrl = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
      const bar = this.allowDownload() ? '' : '#toolbar=0&navpanes=0';
      // Seguro: la URL es un `blob:` creado aquí mismo con la respuesta de nuestra API; no contiene datos del usuario.
      this.viewerUrl.set(this.sanitizer.bypassSecurityTrustResourceUrl(this.objectUrl + bar));
    } catch (err) {
      this.error.set(errorMessage(err));
    } finally {
      this.loading.set(false);
    }
  }

  protected async download(): Promise<void> {
    this.downloading.set(true);
    try {
      await this.api.download(`books/${this.bookId()}/digital/download`, {}, this.fileName());
    } catch (err) {
      this.toast.error(errorMessage(err));
    } finally {
      this.downloading.set(false);
    }
  }

  private release(): void {
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    this.objectUrl = null;
    this.viewerUrl.set(null);
  }
}
