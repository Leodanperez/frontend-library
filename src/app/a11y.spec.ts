import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import axe from 'axe-core';
import { AuthStore } from './core/auth.store';
import { User } from './core/models';
import { categoriesConfig } from './features/catalogs/crud-configs';
import { Login } from './features/auth/login';
import { BooksPage } from './features/books/books-page';
import { Shell } from './layout/shell';
import { CrudPage } from './shared/crud/crud-page';

const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 5));

/** Ejecuta axe sobre el documento. El contraste de color no se puede calcular en jsdom, se revisa por diseño. */
async function violations(root: Element): Promise<string[]> {
  const result = await axe.run(root, {
    rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
  });
  return result.violations.map((v) => `${v.id}: ${v.help} → ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
}

describe('Accesibilidad (axe)', () => {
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

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    TestBed.inject(AuthStore).user.set({ id: 1, firstName: 'Ana', lastName: 'Torres', email: 'a@u.edu', role: 'ADMIN', mustChangePassword: false } as User);
  });

  const flushAll = async <T>(fixture: ComponentFixture<T>, body: object): Promise<void> => {
    fixture.detectChanges();
    await tick();
    TestBed.inject(HttpTestingController)
      .match(() => true)
      .forEach((r) => r.flush(r.request.url.endsWith('unread-count') ? { unread: 2 } : body));
    await tick();
    fixture.detectChanges();
    await tick();
  };

  it('pantalla de inicio de sesión', async () => {
    const fixture = TestBed.createComponent(Login);
    await flushAll(fixture, {});
    expect(await violations(fixture.nativeElement)).toEqual([]);
  });

  it('estructura general con la barra lateral', async () => {
    const fixture = TestBed.createComponent(Shell);
    await flushAll(fixture, {});
    expect(await violations(fixture.nativeElement)).toEqual([]);
  });

  it('listado genérico (categorías)', async () => {
    const fixture = TestBed.createComponent(CrudPage);
    fixture.componentRef.setInput('config', categoriesConfig);
    await flushAll(fixture, {
      data: [{ id: 1, name: 'Ingeniería', description: 'Software', active: true, bookCount: 3 }],
      page: 1,
      perPage: 10,
      total: 1,
      lastPage: 1,
    });
    expect(await violations(fixture.nativeElement)).toEqual([]);
  });

  it('formulario de libro en diálogo', async () => {
    const fixture = TestBed.createComponent(BooksPage);
    await flushAll(fixture, { data: [], page: 1, perPage: 10, total: 0, lastPage: 1 });
    (fixture.nativeElement.querySelector('app-page-header button') as HTMLButtonElement).click();
    await tick();
    fixture.detectChanges();
    await tick();
    const dialog = document.querySelector('dialog') as HTMLDialogElement;
    expect(dialog).toBeTruthy();
    expect(await violations(dialog)).toEqual([]);
  });
});
