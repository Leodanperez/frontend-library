import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthStore } from '../../core/auth.store';
import { Role, User } from '../../core/models';
import { categoriesConfig, facultiesConfig } from '../../features/catalogs/crud-configs';
import { CrudConfig } from './crud.types';
import { CrudPage } from './crud-page';

const page = {
  data: [
    { id: 1, name: 'Ingeniería', description: 'Software y redes', active: true, bookCount: 4 },
    { id: 2, name: 'Historia', description: null, active: false, bookCount: 0 },
  ],
  page: 1,
  perPage: 10,
  total: 2,
  lastPage: 1,
};

const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve));

describe('CrudPage', () => {
  const render = async (config: CrudConfig, role: Role) => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    TestBed.inject(AuthStore).user.set({ id: 1, role, mustChangePassword: false } as User);
    const fixture = TestBed.createComponent(CrudPage);
    fixture.componentRef.setInput('config', config);
    fixture.detectChanges();
    await tick();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne((r) => r.url.endsWith(`/${config.path}`)).flush(page);
    await tick();
    fixture.detectChanges();
    await tick();
    return { el: fixture.nativeElement as HTMLElement, http };
  };

  it('lista los registros con su estado y sus columnas', async () => {
    const { el } = await render(categoriesConfig, 'ADMIN');
    const rows = Array.from(el.querySelectorAll('tbody tr'));
    expect(rows.length).toBe(2);
    expect(rows[0].textContent).toContain('Ingeniería');
    expect(rows[0].textContent).toContain('Activo');
    expect(rows[1].textContent).toContain('Inactivo');
    expect(el.querySelector('caption')?.textContent).toContain('Categorías');
  });

  it('el administrador puede crear, editar, desactivar y eliminar', async () => {
    const { el } = await render(categoriesConfig, 'ADMIN');
    expect(el.textContent).toContain('Nueva categoría');
    expect(el.querySelector('[aria-label="Editar Ingeniería"]')).toBeTruthy();
    expect(el.querySelector('[aria-label="Desactivar Ingeniería"]')).toBeTruthy();
    expect(el.querySelector('[aria-label="Eliminar Ingeniería"]')).toBeTruthy();
  });

  it('el bibliotecario edita pero no elimina', async () => {
    const { el } = await render(categoriesConfig, 'LIBRARIAN');
    expect(el.querySelector('[aria-label="Editar Ingeniería"]')).toBeTruthy();
    expect(el.querySelector('[aria-label="Eliminar Ingeniería"]')).toBeNull();
  });

  it('las facultades son de solo lectura para el bibliotecario', async () => {
    const { el } = await render(facultiesConfig, 'LIBRARIAN');
    expect(el.textContent).not.toContain('Nueva facultad');
    expect(el.querySelector('button[aria-label^="Editar"]')).toBeNull();
  });
});
