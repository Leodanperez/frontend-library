import { Component, inject, output, signal } from '@angular/core';
import { FormField, FormRoot, form, minLength, required, validate } from '@angular/forms/signals';
import { ApiService } from '../../core/api';
import { errorMessage } from '../../core/utils';
import { Field, errorOf } from '../../shared/ui/field';
import { ToastService } from '../../shared/ui/toast';

/** Formulario de cambio de contraseña, reutilizado en el perfil y en la pantalla obligatoria. */
@Component({
  selector: 'app-change-password-form',
  imports: [FormRoot, FormField, Field],
  template: `
    @if (serverError()) {
      <p class="mb-4 rounded-lg border border-status-danger/40 bg-error-container p-3 text-sm text-status-danger" role="alert">{{ serverError() }}</p>
    }
    <form [formRoot]="passwordForm" class="space-y-4" novalidate>
      <app-field label="Contraseña actual" for="currentPassword" [required]="true" [error]="errorOf(passwordForm.currentPassword)">
        <input
          id="currentPassword"
          type="password"
          class="input"
          autocomplete="current-password"
          [formField]="passwordForm.currentPassword"
          [attr.aria-invalid]="errorOf(passwordForm.currentPassword) ? 'true' : null"
          [attr.aria-describedby]="errorOf(passwordForm.currentPassword) ? 'currentPassword-error' : null"
        />
      </app-field>
      <app-field
        label="Nueva contraseña"
        for="newPassword"
        hint="Mínimo 8 caracteres."
        [required]="true"
        [error]="errorOf(passwordForm.newPassword)"
      >
        <input
          id="newPassword"
          type="password"
          class="input"
          autocomplete="new-password"
          [formField]="passwordForm.newPassword"
          [attr.aria-invalid]="errorOf(passwordForm.newPassword) ? 'true' : null"
          [attr.aria-describedby]="errorOf(passwordForm.newPassword) ? 'newPassword-error' : 'newPassword-hint'"
        />
      </app-field>
      <app-field label="Confirmar nueva contraseña" for="confirm" [required]="true" [error]="errorOf(passwordForm.confirm)">
        <input
          id="confirm"
          type="password"
          class="input"
          autocomplete="new-password"
          [formField]="passwordForm.confirm"
          [attr.aria-invalid]="errorOf(passwordForm.confirm) ? 'true' : null"
          [attr.aria-describedby]="errorOf(passwordForm.confirm) ? 'confirm-error' : null"
        />
      </app-field>
      <button type="submit" class="btn btn-primary" [disabled]="saving()">
        {{ saving() ? 'Guardando…' : 'Cambiar contraseña' }}
      </button>
    </form>
  `,
})
export class ChangePasswordForm {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);

  readonly changed = output<void>();

  protected readonly errorOf = errorOf;
  protected readonly saving = signal(false);
  protected readonly serverError = signal<string | null>(null);

  private readonly model = signal({ currentPassword: '', newPassword: '', confirm: '' });
  protected readonly passwordForm = form(
    this.model,
    (p) => {
      required(p.currentPassword, { message: 'Ingresa tu contraseña actual' });
      required(p.newPassword, { message: 'Ingresa la nueva contraseña' });
      minLength(p.newPassword, 8, { message: 'La nueva contraseña debe tener al menos 8 caracteres' });
      required(p.confirm, { message: 'Confirma la nueva contraseña' });
      validate(p.confirm, ({ value, valueOf }) =>
        value() !== valueOf(p.newPassword) ? { kind: 'mismatch', message: 'Las contraseñas no coinciden' } : undefined,
      );
    },
    { submission: { action: async () => this.save() } },
  );

  private async save(): Promise<void> {
    this.serverError.set(null);
    this.saving.set(true);
    try {
      const { currentPassword, newPassword } = this.model();
      await this.api.post('auth/change-password', { currentPassword, newPassword });
      this.toast.success('Contraseña actualizada correctamente');
      this.passwordForm().reset({ currentPassword: '', newPassword: '', confirm: '' });
      this.changed.emit();
    } catch (err) {
      this.serverError.set(errorMessage(err));
    } finally {
      this.saving.set(false);
    }
  }
}
