import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthStore } from '../../core/auth.store';
import { User } from '../../core/models';
import { StaffFinesPage } from './staff-fines-page';

const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 5));

const loan = (id: number, status: string, title: string) => ({
  id,
  status,
  bookTitle: title,
  coverUrl: null,
  bookCopyCode: `C-${id}`,
  studentName: 'Ana Torres',
  studentEmail: 'ana@u.edu',
  loanDate: '2027-01-01T10:00:00',
  dueDate: '2027-01-15T23:59:59',
  returnDate: null,
  renewalCount: 0,
  observations: null,
});

describe('StaffFinesPage - nueva multa', () => {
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

  let fixture: ComponentFixture<StaffFinesPage>;
  let http: HttpTestingController;

  const settle = async (): Promise<void> => {
    await tick();
    fixture.detectChanges();
    await tick();
  };

  const pickUser = async (): Promise<void> => {
    const input = document.querySelector('#nf-user') as HTMLInputElement;
    input.dispatchEvent(new Event('focus'));
    await tick();
    http.expectOne((r) => r.url.endsWith('/users')).flush({
      data: [{ id: 3, firstName: 'Ana', lastName: 'Torres', email: 'ana@u.edu', institutionalCode: '2024-0001' }],
    });
    await settle();
    (document.querySelector('[role="option"]') as HTMLElement).click();
    await settle();
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    TestBed.inject(AuthStore).user.set({ id: 1, role: 'ADMIN', mustChangePassword: false } as User);
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(StaffFinesPage);
    fixture.detectChanges();
    await tick();
    http.expectOne((r) => r.url.endsWith('/fines')).flush({ data: [], page: 1, perPage: 10, total: 0, lastPage: 1 });
    await settle();
    (fixture.nativeElement.querySelector('app-page-header button') as HTMLButtonElement).click();
    await settle();
  });

  it('no ofrece préstamos hasta elegir un usuario', () => {
    const select = document.querySelector('#nf-loan') as HTMLSelectElement;
    expect(select.options.length).toBe(1);
    expect(document.querySelector('dialog')?.textContent).toContain('Primero elige el usuario');
  });

  it('solo lista los préstamos que se entregaron', async () => {
    await pickUser();
    http.expectOne((r) => r.url.endsWith('/loans') && r.params.get('userId') === '3').flush({
      data: [loan(1, 'RETURNED', 'Algoritmos'), loan(2, 'REQUESTED', 'Redes'), loan(3, 'CANCELLED', 'Bases de datos'), loan(4, 'OVERDUE', 'Cálculo')],
      page: 1,
      perPage: 100,
      total: 4,
      lastPage: 1,
    });
    await settle();

    const labels = Array.from((document.querySelector('#nf-loan') as HTMLSelectElement).options).map((o) => o.textContent?.trim());
    expect(labels.join('|')).toContain('Algoritmos');
    expect(labels.join('|')).toContain('Cálculo');
    expect(labels.join('|')).not.toContain('Redes');
    expect(labels.join('|')).not.toContain('Bases de datos');
  });

  it('avisa cuando el usuario nunca se prestó un libro y no permite guardar', async () => {
    await pickUser();
    http.expectOne((r) => r.url.endsWith('/loans')).flush({ data: [loan(2, 'REQUESTED', 'Redes')], page: 1, perPage: 100, total: 1, lastPage: 1 });
    await settle();

    const dialog = document.querySelector('dialog') as HTMLDialogElement;
    expect(dialog.textContent).toContain('no tiene préstamos entregados');

    const amount = dialog.querySelector('#nf-amount') as HTMLInputElement;
    amount.value = '20';
    amount.dispatchEvent(new Event('input'));
    await settle();
    (dialog.querySelector('#new-fine-form') as HTMLFormElement).dispatchEvent(new Event('submit', { cancelable: true }));
    await settle();

    expect(dialog.textContent).toContain('Selecciona el préstamo que origina la multa');
    http.expectNone((r) => r.method === 'POST');
  });

  it('envía el préstamo elegido junto con la multa', async () => {
    await pickUser();
    http.expectOne((r) => r.url.endsWith('/loans')).flush({ data: [loan(1, 'RETURNED', 'Algoritmos')], page: 1, perPage: 100, total: 1, lastPage: 1 });
    await settle();

    const dialog = document.querySelector('dialog') as HTMLDialogElement;
    const select = dialog.querySelector('#nf-loan') as HTMLSelectElement;
    select.value = '1';
    select.dispatchEvent(new Event('input'));
    select.dispatchEvent(new Event('change'));
    const amount = dialog.querySelector('#nf-amount') as HTMLInputElement;
    amount.value = '20';
    amount.dispatchEvent(new Event('input'));
    await settle();
    (dialog.querySelector('#new-fine-form') as HTMLFormElement).dispatchEvent(new Event('submit', { cancelable: true }));
    await tick();

    const post = http.expectOne((r) => r.method === 'POST' && r.url.endsWith('/fines'));
    expect(post.request.body).toMatchObject({ userId: 3, loanId: 1, amount: 20, type: 'OTHER' });
  });
});
