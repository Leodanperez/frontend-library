import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Login } from './login';

const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve));

describe('Login', () => {
  const setup = async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: '**', children: [] }]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(Login);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const type = async (selector: string, value: string) => {
      const input = el.querySelector(selector) as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input'));
      input.dispatchEvent(new Event('blur'));
      await tick();
      fixture.detectChanges();
    };
    const submit = async () => {
      (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit', { cancelable: true }));
      await tick();
      fixture.detectChanges();
    };
    return { fixture, el, type, submit, http: TestBed.inject(HttpTestingController) };
  };

  it('valida los campos obligatorios sin llamar a la API', async () => {
    const { el, submit, http } = await setup();
    await submit();
    expect(el.textContent).toContain('Ingresa tu correo electrónico');
    expect(el.textContent).toContain('Ingresa tu contraseña');
    http.expectNone(() => true);
  });

  it('rechaza un correo con formato inválido', async () => {
    const { el, type, submit } = await setup();
    await type('#email', 'no-es-correo');
    await type('#password', 'secreto');
    await submit();
    expect(el.textContent).toContain('Ingresa un correo válido');
  });

  it('inicia sesión, carga el perfil y navega a la ruta de su rol', async () => {
    const { fixture, type, submit, http } = await setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

    await type('#email', 'student@library.com');
    await type('#password', 'student123');
    await submit();

    const login = http.expectOne((r) => r.url.endsWith('/auth/login'));
    expect(login.request.body).toEqual({ email: 'student@library.com', password: 'student123' });
    login.flush({});
    await tick();

    http
      .expectOne((r) => r.url.endsWith('/auth/me'))
      .flush({ id: 3, firstName: 'Student', lastName: 'Library', email: 'student@library.com', role: 'STUDENT', mustChangePassword: false });
    await tick();

    expect(navigate).toHaveBeenCalledWith('/home');
  });

  it('muestra un mensaje claro cuando las credenciales son incorrectas', async () => {
    const { fixture, el, type, submit, http } = await setup();
    await type('#email', 'student@library.com');
    await type('#password', 'mala');
    await submit();

    http.expectOne((r) => r.url.endsWith('/auth/login')).flush({}, { status: 401, statusText: 'Unauthorized' });
    await tick();
    fixture.detectChanges();

    expect(el.querySelector('[role="alert"]')?.textContent).toContain('Correo o contraseña incorrectos');
  });
});
