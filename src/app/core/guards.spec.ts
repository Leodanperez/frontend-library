import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { AuthStore } from './auth.store';
import { authGuard, guestGuard, roleGuard } from './guards';
import { User } from './models';

const user = (overrides: Partial<User> = {}): User => ({
  id: 1,
  firstName: 'Ana',
  lastName: 'Torres',
  email: 'ana@u.edu',
  phone: null,
  address: null,
  birthDate: null,
  role: 'STUDENT',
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
  ...overrides,
});

const route = {} as ActivatedRouteSnapshot;
const state = (url: string) => ({ url }) as RouterStateSnapshot;

describe('guards', () => {
  let auth: AuthStore;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    auth = TestBed.inject(AuthStore);
    router = TestBed.inject(Router);
  });

  const run = (guard: typeof authGuard, url = '/books') => TestBed.runInInjectionContext(() => guard(route, state(url)));

  it('authGuard envía a /login (con redirect) si no hay sesión', () => {
    const result = run(authGuard) as UrlTree;
    expect(router.serializeUrl(result)).toBe('/login?redirect=%2Fbooks');
  });

  it('authGuard exige cambiar la contraseña cuando está marcado', () => {
    auth.user.set(user({ mustChangePassword: true }));
    const result = run(authGuard) as UrlTree;
    expect(router.serializeUrl(result)).toBe('/change-password');
  });

  it('authGuard deja pasar a un usuario autenticado', () => {
    auth.user.set(user());
    expect(run(authGuard)).toBe(true);
  });

  it('guestGuard redirige al inicio del rol si ya hay sesión', () => {
    auth.user.set(user({ role: 'LIBRARIAN' }));
    const result = run(guestGuard) as UrlTree;
    expect(router.serializeUrl(result)).toBe('/dashboard');
  });

  it('roleGuard permite el rol correcto y redirige al resto', () => {
    const staffOnly = roleGuard('ADMIN', 'LIBRARIAN');
    auth.user.set(user({ role: 'ADMIN' }));
    expect(run(staffOnly)).toBe(true);

    auth.user.set(user({ role: 'STUDENT' }));
    const denied = run(staffOnly) as UrlTree;
    expect(router.serializeUrl(denied)).toBe('/home');
  });
});
