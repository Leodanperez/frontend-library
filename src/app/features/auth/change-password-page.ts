import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthStore } from '../../core/auth.store';
import { Icon } from '../../shared/ui/icon';
import { ChangePasswordForm } from './change-password-form';

/** Pantalla obligatoria tras crear la cuenta o resetear la contraseña. */
@Component({
  selector: 'app-change-password-page',
  imports: [ChangePasswordForm, Icon],
  template: `
    <main class="grid min-h-dvh place-items-center px-4 py-10">
      <div class="card w-full max-w-md p-8">
        <div class="mb-6 flex items-center gap-3">
          <span class="grid size-11 place-items-center rounded-xl bg-primary-fixed text-primary-ink"><app-icon name="key" class="size-6" /></span>
          <div>
            <h1 class="text-xl font-semibold text-on-surface">Cambia tu contraseña</h1>
            <p class="text-sm text-on-surface-variant">Por seguridad, debes definir una contraseña nueva antes de continuar.</p>
          </div>
        </div>
        <app-change-password-form (changed)="onChanged()" />
        <button type="button" class="btn btn-ghost mt-4 w-full" (click)="auth.logout()">Cerrar sesión</button>
      </div>
    </main>
  `,
})
export class ChangePasswordPage {
  protected readonly auth = inject(AuthStore);
  private readonly router = inject(Router);

  protected async onChanged(): Promise<void> {
    await this.auth.load();
    await this.router.navigateByUrl(this.auth.homePath());
  }
}
