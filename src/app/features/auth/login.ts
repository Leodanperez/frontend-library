import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormField, FormRoot, email, form, required } from '@angular/forms/signals';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthStore } from '../../core/auth.store';
import { Field, errorOf } from '../../shared/ui/field';
import { Icon } from '../../shared/ui/icon';

@Component({
  selector: 'app-login',
  imports: [FormRoot, FormField, Field, Icon],
  template: `
    <div class="grid min-h-dvh lg:grid-cols-2">
      <section class="relative hidden overflow-hidden bg-gradient-to-br from-indigo-800 via-indigo-700 to-slate-900 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div class="flex items-center gap-3">
          <span class="grid size-11 place-items-center rounded-xl bg-white/15"><app-icon name="book" class="size-6" /></span>
          <span class="text-lg font-semibold">Biblioteca universitaria</span>
        </div>
        <div class="max-w-md">
          <h2 class="text-4xl font-semibold leading-tight tracking-tight">Todo el catálogo, tus préstamos y reservas en un solo lugar.</h2>
          <ul class="mt-8 space-y-3 text-indigo-100">
            <li class="flex items-center gap-3"><app-icon name="check" class="size-5" /> Busca libros y solicita préstamos</li>
            <li class="flex items-center gap-3"><app-icon name="check" class="size-5" /> Reserva títulos sin ejemplares disponibles</li>
            <li class="flex items-center gap-3"><app-icon name="check" class="size-5" /> Recibe avisos de vencimientos y reservas</li>
          </ul>
        </div>
        <p class="text-sm text-indigo-200">Acceso exclusivo para la comunidad académica.</p>
        <div class="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-white/5" aria-hidden="true"></div>
        <div class="pointer-events-none absolute -bottom-32 -left-16 size-96 rounded-full bg-indigo-500/20" aria-hidden="true"></div>
      </section>

      <main class="flex items-center justify-center px-6 py-12">
        <div class="w-full max-w-sm">
          <div class="mb-8 flex items-center gap-3 lg:hidden">
            <span class="grid size-10 place-items-center rounded-xl bg-indigo-700 text-white"><app-icon name="book" class="size-6" /></span>
            <span class="text-lg font-semibold text-slate-900">Biblioteca universitaria</span>
          </div>

          <h1 class="text-2xl font-semibold tracking-tight text-slate-900">Iniciar sesión</h1>
          <p class="mt-1 text-sm text-slate-600">Ingresa con tu correo institucional.</p>

          @if (serverError()) {
            <div class="mt-6 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900" role="alert">
              <app-icon name="warning" class="mt-0.5 size-5 shrink-0" />
              <p>{{ serverError() }}</p>
            </div>
          }

          <form [formRoot]="loginForm" class="mt-6 space-y-4" novalidate>
            <app-field label="Correo electrónico" for="email" [required]="true" [error]="errorOf(loginForm.email)">
              <input
                id="email"
                type="email"
                class="input"
                autocomplete="username"
                [formField]="loginForm.email"
                [attr.aria-invalid]="errorOf(loginForm.email) ? 'true' : null"
                [attr.aria-describedby]="errorOf(loginForm.email) ? 'email-error' : null"
              />
            </app-field>

            <app-field label="Contraseña" for="password" [required]="true" [error]="errorOf(loginForm.password)">
              <div class="relative">
                <input
                  id="password"
                  class="input pr-11"
                  autocomplete="current-password"
                  [type]="showPassword() ? 'text' : 'password'"
                  [formField]="loginForm.password"
                  [attr.aria-invalid]="errorOf(loginForm.password) ? 'true' : null"
                  [attr.aria-describedby]="errorOf(loginForm.password) ? 'password-error' : null"
                />
                <button
                  type="button"
                  class="btn btn-ghost btn-icon absolute right-1 top-1/2 -translate-y-1/2 p-1.5"
                  [attr.aria-pressed]="showPassword()"
                  [attr.aria-label]="showPassword() ? 'Ocultar contraseña' : 'Mostrar contraseña'"
                  (click)="showPassword.set(!showPassword())"
                >
                  <app-icon name="eye" class="size-5" />
                </button>
              </div>
            </app-field>

            <button type="submit" class="btn btn-primary w-full py-2.5" [disabled]="submitting()">
              @if (submitting()) {
                <span class="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden="true"></span>
                Ingresando…
              } @else {
                Ingresar
              }
            </button>
          </form>
        </div>
      </main>
    </div>
  `,
})
export class Login {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly errorOf = errorOf;
  protected readonly showPassword = signal(false);
  protected readonly submitting = signal(false);
  protected readonly serverError = signal<string | null>(null);

  private readonly model = signal({ email: '', password: '' });
  protected readonly loginForm = form(
    this.model,
    (p) => {
      required(p.email, { message: 'Ingresa tu correo electrónico' });
      email(p.email, { message: 'Ingresa un correo válido' });
      required(p.password, { message: 'Ingresa tu contraseña' });
    },
    { submission: { action: async () => this.signIn() } },
  );

  private async signIn(): Promise<void> {
    this.serverError.set(null);
    this.submitting.set(true);
    try {
      const { email: mail, password } = this.model();
      await this.auth.login(mail.trim(), password);
      const user = this.auth.user();
      const redirect = this.route.snapshot.queryParamMap.get('redirect');
      const target = user?.mustChangePassword ? '/change-password' : redirect?.startsWith('/') ? redirect : this.auth.homePath();
      await this.router.navigateByUrl(target);
    } catch (err) {
      this.serverError.set(this.messageFor(err));
    } finally {
      this.submitting.set(false);
    }
  }

  private messageFor(err: unknown): string {
    if (err instanceof HttpErrorResponse) {
      if (err.status === 0) return 'No se pudo conectar con el servidor.';
      if (err.status === 423) return 'Tu cuenta está bloqueada por demasiados intentos fallidos. Inténtalo de nuevo en unos minutos.';
      if (err.status === 403) return 'Tu cuenta está desactivada. Contacta a la biblioteca.';
      if (err.status === 401) return 'Correo o contraseña incorrectos.';
    }
    return 'No fue posible iniciar sesión. Inténtalo nuevamente.';
  }
}
