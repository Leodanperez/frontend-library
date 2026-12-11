import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BookDetail, CopyInfo } from '@core/models';
import { BookDetailDialog } from './book-detail-dialog';

const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 5));

const book = (copies: CopyInfo[], overrides: Partial<BookDetail> = {}): BookDetail => {
  const free = copies.filter((c) => c.status === 'AVAILABLE' && !c.requested).length;
  return {
    id: 10,
    title: 'Algoritmos',
    isbn: null,
    description: null,
    publicationYear: null,
    pages: null,
    language: null,
    publisher: null,
    coverUrl: null,
    authorFullName: 'Autor Uno',
    category: 'Ingeniería',
    availableCopies: free,
    available: free > 0,
    digital: false,
    allowDownload: false,
    requestedByMe: false,
    myReservationStatus: null,
    copies,
    ...overrides,
  };
};

const copy = (id: number, status: CopyInfo['status'], requested = false, reservedForMe = false): CopyInfo => ({
  id,
  code: `C-${id}`,
  status,
  condition: 'GOOD',
  location: null,
  requested,
  reservedForMe,
});

const policy = {
  id: 1, role: 'STUDENT', loanDays: 14, maxActiveLoans: 3, maxRenewals: 3, renewalDays: 7, finePerDay: 1, maxPendingFine: 0,
};

describe('BookDetailDialog - pedir o reservar', () => {
  beforeAll(() => {
    const proto = HTMLDialogElement.prototype;
    proto.showModal = function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    proto.close = function (this: HTMLDialogElement) {
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
  });

  let fixture: ComponentFixture<BookDetailDialog>;
  let http: HttpTestingController;

  const settle = async (): Promise<void> => {
    await tick();
    fixture.detectChanges();
    await tick();
  };
  const dialogText = (): string => (document.querySelector('dialog') as HTMLDialogElement).textContent ?? '';
  const submit = async (): Promise<void> => {
    (document.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit', { cancelable: true }));
    await tick();
  };

  const render = async (detail: BookDetail): Promise<void> => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    fixture = TestBed.createComponent(BookDetailDialog);
    fixture.componentRef.setInput('bookId', 10);
    fixture.detectChanges();
    await tick();
    http = TestBed.inject(HttpTestingController);
    http.expectOne((r) => r.url.endsWith('/catalog/10')).flush(detail);
    http.expectOne((r) => r.url.endsWith('/loan-policies/my')).flush(policy);
    await settle();
  };

  it('con ejemplares disponibles ofrece solicitar el préstamo', async () => {
    await render(book([copy(1, 'AVAILABLE')]));
    expect(dialogText()).toContain('Solicitar préstamo');
    expect(dialogText()).not.toContain('Reservar libro');
  });

  it('con ejemplares solo prestados ofrece reservar', async () => {
    await render(book([copy(1, 'LOANED')]));
    expect(dialogText()).toContain('Reservar libro');
    expect(dialogText()).not.toContain('Solicitar préstamo');
  });

  it('sin ningún ejemplar registrado todavía permite reservar (no pedir)', async () => {
    await render(book([]));
    expect(dialogText()).toContain('Aún no hay ejemplares de este libro');
    expect(dialogText()).toContain('Reservar libro');
    expect(dialogText()).not.toContain('Solicitar préstamo');
  });

  it('al reservar un libro sin ejemplares envía la reserva al backend', async () => {
    await render(book([]));
    const reserve = Array.from(document.querySelectorAll('dialog button')).find((b) => b.textContent?.includes('Reservar libro')) as HTMLButtonElement;
    reserve.click();
    await tick();

    const post = http.expectOne((r) => r.method === 'POST' && r.url.endsWith('/reservations'));
    expect(post.request.body).toEqual({ bookId: 10 });
  });

  it('con todos los ejemplares perdidos o dañados no permite pedir ni reservar', async () => {
    await render(book([copy(1, 'LOST'), copy(2, 'DAMAGED')]));
    expect(dialogText()).toContain('perdidos o dañados');
    expect(dialogText()).not.toContain('Reservar libro');
  });

  it('si el único ejemplar ya fue solicitado por otro alumno, ofrece reservar y lo marca como solicitado', async () => {
    await render(book([copy(1, 'AVAILABLE', true)]));
    expect(dialogText()).toContain('Solicitado');
    expect(dialogText()).toContain('Reservar libro');
    expect(dialogText()).not.toContain('Solicitar préstamo');
  });

  it('no deja elegir un ejemplar que otro alumno ya solicitó', async () => {
    await render(book([copy(1, 'AVAILABLE', true), copy(2, 'AVAILABLE')]));
    const options = Array.from((document.querySelector('#rq-copy') as HTMLSelectElement).options).map((o) => o.textContent?.trim());
    expect(options.join('|')).toContain('C-2');
    expect(options.join('|')).not.toContain('C-1');
  });

  it('si ya lo solicité muestra mi estado en lugar del formulario', async () => {
    await render(book([copy(1, 'AVAILABLE', true)], { requestedByMe: true }));
    expect(dialogText()).toContain('Ya tienes este libro solicitado o en préstamo');
    expect(dialogText()).not.toContain('Reservar libro');
    expect(document.querySelector('#rq-copy')).toBeNull();
  });

  it('al solicitar envía el ejemplar, recarga el detalle y pasa al estado "ya solicitado"', async () => {
    await render(book([copy(1, 'AVAILABLE')]));
    (document.querySelector('#rq-copy') as HTMLSelectElement).dispatchEvent(new Event('input'));
    await submit();

    const post = http.expectOne((r) => r.method === 'POST' && r.url.endsWith('/catalog/10/request'));
    expect(post.request.body).toMatchObject({ bookCopyId: 1 });
    expect(post.request.body.dueDate).toMatch(/T23:59:59$/);
    post.flush({});
    await tick();

    http.expectOne((r) => r.method === 'GET' && r.url.endsWith('/catalog/10')).flush(book([copy(1, 'AVAILABLE', true)], { requestedByMe: true }));
    await settle();

    expect(dialogText()).toContain('Ya tienes este libro solicitado o en préstamo');
  });

  it('si el backend rechaza la solicitud muestra el motivo dentro del diálogo', async () => {
    await render(book([copy(1, 'AVAILABLE')]));
    await submit();

    http
      .expectOne((r) => r.method === 'POST' && r.url.endsWith('/catalog/10/request'))
      .flush({ error: 'Este ejemplar ya fue solicitado por otro usuario. Elige otro ejemplar o reserva el libro' }, { status: 409, statusText: 'Conflict' });
    await tick();
    http.expectOne((r) => r.method === 'GET' && r.url.endsWith('/catalog/10')).flush(book([copy(1, 'AVAILABLE', true)]));
    await settle();

    expect(document.querySelector('dialog [role="alert"]')?.textContent).toContain('ya fue solicitado por otro usuario');
    expect(dialogText()).toContain('Reservar libro');
  });

  it('con la reserva lista ofrece el ejemplar apartado para mí y permite solicitarlo', async () => {
    await render(book([copy(5, 'RESERVED', false, true)], { myReservationStatus: 'READY' }));
    expect(dialogText()).toContain('Tu reserva está lista');
    expect(dialogText()).toContain('Solicitar préstamo');
    expect(dialogText()).toContain('Apartado para ti');
    expect(dialogText()).not.toContain('Reservar libro');
    const options = Array.from((document.querySelector('#rq-copy') as HTMLSelectElement).options).map((o) => o.textContent?.trim());
    expect(options.join('|')).toContain('C-5');

    await submit();
    const post = http.expectOne((r) => r.method === 'POST' && r.url.endsWith('/catalog/10/request'));
    expect(post.request.body).toMatchObject({ bookCopyId: 5 });
  });

  it('un ejemplar apartado para otro alumno no se ofrece', async () => {
    await render(book([copy(5, 'RESERVED')]));
    expect(document.querySelector('#rq-copy')).toBeNull();
    expect(dialogText()).toContain('Reservar libro');
  });

  it('si ya estoy en la cola de espera no ofrece reservar de nuevo', async () => {
    await render(book([copy(1, 'LOANED')], { myReservationStatus: 'WAITING' }));
    expect(dialogText()).toContain('Ya estás en la cola de espera');
    expect(dialogText()).not.toContain('Reservar libro');
  });
});
