import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthStore } from '../../core/auth.store';
import { User } from '../../core/models';
import { BooksPage } from './books-page';

const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 5));

describe('BooksPage', () => {
  beforeAll(() => {
    // jsdom no implementa <dialog>.showModal()/close(); se simula lo mínimo.
    const proto = HTMLDialogElement.prototype;
    proto.showModal = function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    proto.close = function (this: HTMLDialogElement) {
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
  });

  let fixture: ComponentFixture<BooksPage>;
  let http: HttpTestingController;
  let el: HTMLElement;

  const settle = async (): Promise<void> => {
    await tick();
    fixture.detectChanges();
    await tick();
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    TestBed.inject(AuthStore).user.set({ id: 1, role: 'ADMIN', mustChangePassword: false } as User);
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(BooksPage);
    el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    await tick();

    http.expectOne((r) => r.url.endsWith('/books')).flush({
      data: [
        {
          id: 7,
          title: 'Cien años de soledad',
          isbn: '9786125080202',
          description: null,
          publicationYear: 1967,
          pages: 120,
          language: 'Español',
          publisherId: null,
          publisher: null,
          coverUrl: null,
          authorId: 1,
          authorName: 'Gabriel García Márquez',
          authors: [{ id: 1, name: 'Gabriel García Márquez' }],
          categoryId: 2,
          categoryName: 'Novela',
          active: true,
        },
      ],
      page: 1,
      perPage: 10,
      total: 1,
      lastPage: 1,
    });
    http.expectOne((r) => r.url.endsWith('/categories')).flush({ data: [{ id: 2, name: 'Novela' }, { id: 3, name: 'Ciencia' }] });
    http.expectOne((r) => r.url.endsWith('/publishers')).flush({ data: [{ id: 9, name: 'Alfaguara' }] });
    await settle();
  });

  const type = async (selector: string, value: string): Promise<void> => {
    const input = el.ownerDocument.querySelector(selector) as HTMLInputElement | HTMLSelectElement;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('change'));
    input.dispatchEvent(new Event('blur'));
    await settle();
  };

  it('muestra los libros con su autor y categoría', () => {
    const row = el.querySelector('tbody tr') as HTMLElement;
    expect(row.textContent).toContain('Cien años de soledad');
    expect(row.textContent).toContain('Gabriel García Márquez');
    expect(row.textContent).toContain('Novela');
  });

  it('no deja guardar un libro sin los campos obligatorios', async () => {
    (el.querySelector('header button.btn-primary, app-page-header button') as HTMLButtonElement).click();
    await settle();
    (el.ownerDocument.querySelector('#book-form') as HTMLFormElement).dispatchEvent(new Event('submit', { cancelable: true }));
    await settle();

    const text = el.ownerDocument.querySelector('dialog')?.textContent ?? '';
    expect(text).toContain('El título es obligatorio');
    expect(text).toContain('Selecciona el autor principal');
    expect(text).toContain('Selecciona una categoría');
    http.expectNone((r) => r.method === 'POST');
  });

  it('crea un libro con autor principal, coautor y categoría', async () => {
    (el.querySelector('app-page-header button') as HTMLButtonElement).click();
    await settle();

    await type('#b-title', 'El Aleph');
    await type('#b-category', '3');

    // Autor principal (combobox con búsqueda en servidor)
    const author = el.ownerDocument.querySelector('#b-author') as HTMLInputElement;
    author.dispatchEvent(new Event('focus'));
    await tick();
    http.expectOne((r) => r.url.endsWith('/authors')).flush({ data: [{ id: 5, firstName: 'Jorge Luis', lastName: 'Borges' }] });
    await settle();
    (el.ownerDocument.querySelector('[role="option"]') as HTMLElement).click();
    await settle();

    // Coautor (chip)
    const co = el.ownerDocument.querySelector('#b-coauthor') as HTMLInputElement;
    co.dispatchEvent(new Event('focus'));
    await tick();
    http.expectOne((r) => r.url.endsWith('/authors')).flush({ data: [{ id: 6, firstName: 'Adolfo', lastName: 'Bioy Casares' }] });
    await settle();
    (el.ownerDocument.querySelectorAll('[role="option"]')[0] as HTMLElement).click();
    await settle();
    expect(el.ownerDocument.querySelector('dialog')?.textContent).toContain('Adolfo Bioy Casares');

    (el.ownerDocument.querySelector('#book-form') as HTMLFormElement).dispatchEvent(new Event('submit', { cancelable: true }));
    await tick();

    const post = http.expectOne((r) => r.method === 'POST' && r.url.endsWith('/books'));
    expect(post.request.body).toMatchObject({
      title: 'El Aleph',
      authorId: 5,
      coAuthorIds: [6],
      categoryId: 3,
      publisherId: null,
      isbn: null,
    });
  });

  it('al editar carga los datos del libro, incluido el autor principal', async () => {
    (el.querySelector('[aria-label="Editar Cien años de soledad"]') as HTMLButtonElement).click();
    await settle();

    const dialog = el.ownerDocument.querySelector('dialog') as HTMLDialogElement;
    expect((dialog.querySelector('#b-title') as HTMLInputElement).value).toBe('Cien años de soledad');
    expect((dialog.querySelector('#b-category') as HTMLSelectElement).value).toBe('2');
    expect((dialog.querySelector('#b-author') as HTMLInputElement).value).toBe('Gabriel García Márquez');
  });
});
