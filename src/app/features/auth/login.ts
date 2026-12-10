import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormField, FormRoot, email, form, required } from '@angular/forms/signals';
import { ActivatedRoute, Router } from '@angular/router';
import { LucideEye, LucideEyeOff, LucideLoaderCircle, LucideLock, LucideLogIn, LucideMail, LucideShieldCheck } from '@lucide/angular';
import { AuthStore } from '../../core/auth.store';
import { Field, errorOf } from '../../shared/ui/field';
import { Icon } from '../../shared/ui/icon';
import { Tooltip } from '../../shared/ui/tooltip';

@Component({
  selector: 'app-login',
  imports: [FormRoot, FormField, Field, Icon, Tooltip],
  template: `
    <main class="relative flex min-h-dvh items-center justify-center overflow-hidden bg-surface px-4 py-8">
      <!-- Decoración -->
      <div class="pointer-events-none absolute -left-32 -top-32 size-96 rounded-full bg-primary/15 blur-3xl" aria-hidden="true"></div>
      <div class="pointer-events-none absolute -bottom-32 -right-32 size-96 rounded-full bg-status-info/15 blur-3xl" aria-hidden="true"></div>

      <div class="animate-scale-in relative w-full max-w-md rounded-2xl border border-outline-variant/40 bg-surface-container p-8 shadow-xl sm:p-10">
        <div class="mb-8 text-center">
          <span class="mb-4 inline-flex size-16 items-center justify-center rounded-2xl bg-primary/10">
            <app-icon name="book" [size]="36" class="text-primary-ink" />
          </span>
          <p class="mb-1 text-2xl font-bold text-primary-ink">Biblioteca universitaria</p>
          <h1 class="mb-2 text-xl font-semibold text-on-surface">Bienvenido de nuevo</h1>
          <p class="text-sm text-on-surface-variant">Ingresa con tu correo institucional para acceder a tu cuenta</p>
        </div>

        @if (serverError()) {
          <div class="alert-error mb-5 flex items-start gap-2" role="alert">
            <app-icon name="warning" [size]="18" class="mt-0.5" />
            <p>{{ serverError() }}</p>
          </div>
        }

        <form [formRoot]="loginForm" class="space-y-5" novalidate>
          <app-field label="Correo electrónico" for="email" [required]="true" [error]="errorOf(loginForm.email)">
            <div class="relative">
              <app-icon [name]="icons.mail" [size]="18" class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-outline" />
              <input
                id="email"
                type="email"
                class="input pl-11"
                autocomplete="username"
                placeholder="usuario@institucion.edu"
                [formField]="loginForm.email"
                [attr.aria-invalid]="errorOf(loginForm.email) ? 'true' : null"
                [attr.aria-describedby]="errorOf(loginForm.email) ? 'email-error' : null"
              />
            </div>
          </app-field>

          <app-field label="Contraseña" for="password" [required]="true" [error]="errorOf(loginForm.password)">
            <div class="relative">
              <app-icon [name]="icons.lock" [size]="18" class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-outline" />
              <input
                id="password"
                class="input pl-11 pr-11"
                autocomplete="current-password"
                placeholder="••••••••"
                [type]="showPassword() ? 'text' : 'password'"
                [formField]="loginForm.password"
                [attr.aria-invalid]="errorOf(loginForm.password) ? 'true' : null"
                [attr.aria-describedby]="errorOf(loginForm.password) ? 'password-error' : null"
              />
              <span class="absolute inset-y-0 right-1 flex items-center">
                <button [appTooltip]="showPassword() ? 'Ocultar contraseña' : 'Mostrar contraseña'" appTooltipPosition="top"
                  type="button"
                  class="btn-icon size-8"
                  aria-controls="password"
                  [attr.aria-pressed]="showPassword()"
                  [attr.aria-label]="showPassword() ? 'Ocultar contraseña' : 'Mostrar contraseña'"
                  (click)="showPassword.set(!showPassword())"
                >
                  <app-icon [name]="showPassword() ? icons.eyeOff : icons.eye" [size]="18" />
                </button>
              </span>
            </div>
          </app-field>

          <button type="submit" class="btn btn-primary w-full py-3.5" [disabled]="submitting()">
            @if (submitting()) {
              <app-icon [name]="icons.loader" [size]="18" class="animate-spin" />
              Ingresando…
            } @else {
              Ingresar al sistema
              <app-icon [name]="icons.login" [size]="18" />
            }
          </button>
        </form>

        <div class="mt-6 flex items-center justify-center gap-2 border-t border-outline-variant/40 pt-4 text-on-surface-variant">
          <app-icon [name]="icons.shield" [size]="16" />
          <span class="text-xs font-semibold">Acceso exclusivo para la comunidad académica</span>
        </div>
      </div>
    </main>
  `,
})
export class Login {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly errorOf = errorOf;
  protected readonly icons = {
    mail: LucideMail,
    lock: LucideLock,
    eye: LucideEye,
    eyeOff: LucideEyeOff,
    login: LucideLogIn,
    loader: LucideLoaderCircle,
    shield: LucideShieldCheck,
  };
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
