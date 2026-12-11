import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PdfViewerDialog } from './pdf-viewer-dialog';

const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 5));

describe('PdfViewerDialog', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<PdfViewerDialog>;

  beforeEach(() => {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
      this.removeAttribute('open');
    };
    URL.createObjectURL = (): string => 'blob:test';
    URL.revokeObjectURL = (): void => undefined;
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  const open = async (allowDownload: boolean): Promise<void> => {
    fixture = TestBed.createComponent(PdfViewerDialog);
    fixture.componentRef.setInput('bookId', 7);
    fixture.componentRef.setInput('title', 'Algoritmos');
    fixture.componentRef.setInput('allowDownload', allowDownload);
    fixture.detectChanges();
    await tick();
    http.expectOne((r) => r.url.endsWith('books/7/digital/file')).flush(new Blob(['%PDF-1.4']));
    await tick();
    fixture.detectChanges();
  };

  it('solo lectura: oculta la barra del visor y no ofrece descarga', async () => {
    await open(false);
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('iframe')).not.toBeNull();
    expect(el.textContent).toContain('solo lectura');
    expect(el.textContent).not.toContain('Descargar PDF');
  });

  it('con descarga permitida muestra el botón', async () => {
    await open(true);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Descargar PDF');
  });

  it('muestra el error cuando el servidor rechaza', async () => {
    fixture = TestBed.createComponent(PdfViewerDialog);
    fixture.componentRef.setInput('bookId', 7);
    fixture.componentRef.setInput('title', 'Algoritmos');
    fixture.detectChanges();
    await tick();
    http
      .expectOne((r) => r.url.endsWith('books/7/digital/file'))
      .flush(new Blob(['x']), { status: 404, statusText: 'Not Found' });
    await tick();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('iframe')).toBeNull();
  });
});
