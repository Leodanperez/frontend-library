import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthStore } from '../core/auth.store';
import { Role, User } from '../core/models';
import { Shell } from './shell';

const userWith = (role: Role): User => ({
  id: 1,
  firstName: 'Ana',
  lastName: 'Torres',
  email: 'ana@u.edu',
  phone: null,
  address: null,
  birthDate: null,
  role,
  active: true,
  registrationDate: '2026-01-01T00:00:00Z',
  mustChangePassword: false,
  documentNumber: null,
  institutionalCode: null,
  careerId: null,
  careerName: null,
  facultyId: null,
  facultyName: null,
  semester: null,
  academicStatus: 'ACTIVE',
});

const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve));

describe('Shell', () => {
  const render = async (role: Role) => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    TestBed.inject(AuthStore).user.set(userWith(role));
    const fixture = TestBed.createComponent(Shell);
    fixture.detectChanges();
    await tick();
    TestBed.inject(HttpTestingController)
      .match(() => true)
      .forEach((r) => r.flush({ unread: 3 }));
    await tick();
    fixture.detectChanges();
    await tick();
    const el = fixture.nativeElement as HTMLElement;
    const links = Array.from(el.querySelectorAll('nav[aria-label="Principal"] a')).map((a) => a.textContent?.replace(/\s+/g, ' ').trim() ?? '');
    return { el, links };
  };

  it('el administrador ve todas las secciones de gestión y auditoría', async () => {
    const { links } = await render('ADMIN');
    for (const label of ['Panel', 'Préstamos', 'Libros', 'Usuarios', 'Políticas de préstamo', 'Reportes', 'Auditoría']) {
      expect(links.some((l) => l.startsWith(label))).toBe(true);
    }
    expect(links.some((l) => l.startsWith('Mis préstamos'))).toBe(false);
  });

  it('el bibliotecario no ve la auditoría', async () => {
    const { links } = await render('LIBRARIAN');
    expect(links.some((l) => l.startsWith('Auditoría'))).toBe(false);
    expect(links.some((l) => l.startsWith('Ejemplares'))).toBe(true);
  });

  it('el estudiante ve solo su espacio personal', async () => {
    const { links } = await render('STUDENT');
    for (const label of ['Inicio', 'Catálogo', 'Mis préstamos', 'Mis reservas', 'Mis multas', 'Notificaciones', 'Mi perfil']) {
      expect(links.some((l) => l.startsWith(label))).toBe(true);
    }
    expect(links.some((l) => l.startsWith('Usuarios') || l.startsWith('Reportes'))).toBe(false);
  });

  it('muestra las notificaciones sin leer en el menú y en la cabecera', async () => {
    const { el } = await render('TEACHER');
    expect(el.querySelector('a[aria-label="Notificaciones, 3 sin leer"]')).toBeTruthy();
  });
});
