import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { AuthStore } from '../../core/auth.store';
import { ACADEMIC_STATUS_LABELS, ROLE_LABELS } from '../../core/models';
import { LabelPipe } from '../../shared/pipes';
import { PageHeader } from '../../shared/ui/page-header';
import { ChangePasswordForm } from '../auth/change-password-form';

@Component({
  selector: 'app-profile-page',
  imports: [DatePipe, PageHeader, ChangePasswordForm, LabelPipe],
  template: `
    <app-page-header title="Mi perfil" subtitle="Tus datos institucionales y la seguridad de tu cuenta." />

    @if (auth.user(); as u) {
      <div class="grid gap-6 lg:grid-cols-2">
        <section class="card p-6" aria-labelledby="profile-data">
          <div class="flex items-center gap-4">
            <span class="grid size-14 place-items-center rounded-full bg-primary-fixed text-xl font-semibold text-primary-ink" aria-hidden="true">{{ auth.initials() }}</span>
            <div>
              <h2 id="profile-data" class="text-lg font-semibold text-on-surface">{{ auth.fullName() }}</h2>
              <p class="text-sm text-on-surface-variant">{{ u.role | label: roleLabels }}</p>
            </div>
          </div>
          <dl class="mt-6 grid grid-cols-1 gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
            <div><dt class="text-on-surface-variant">Correo electrónico</dt><dd class="font-medium text-on-surface">{{ u.email }}</dd></div>
            <div><dt class="text-on-surface-variant">Teléfono</dt><dd class="font-medium text-on-surface">{{ u.phone ?? '—' }}</dd></div>
            <div><dt class="text-on-surface-variant">Documento de identidad</dt><dd class="font-medium text-on-surface">{{ u.documentNumber ?? '—' }}</dd></div>
            <div><dt class="text-on-surface-variant">Código institucional</dt><dd class="font-medium text-on-surface">{{ u.institutionalCode ?? '—' }}</dd></div>
            <div><dt class="text-on-surface-variant">Facultad</dt><dd class="font-medium text-on-surface">{{ u.facultyName ?? '—' }}</dd></div>
            <div><dt class="text-on-surface-variant">Carrera</dt><dd class="font-medium text-on-surface">{{ u.careerName ?? '—' }}</dd></div>
            <div><dt class="text-on-surface-variant">Ciclo</dt><dd class="font-medium text-on-surface">{{ u.semester ?? '—' }}</dd></div>
            <div><dt class="text-on-surface-variant">Situación académica</dt><dd class="font-medium text-on-surface">{{ u.academicStatus | label: academicLabels }}</dd></div>
            <div><dt class="text-on-surface-variant">Dirección</dt><dd class="font-medium text-on-surface">{{ u.address ?? '—' }}</dd></div>
            <div><dt class="text-on-surface-variant">Miembro desde</dt><dd class="font-medium text-on-surface">{{ u.registrationDate | date: 'dd/MM/yyyy' }}</dd></div>
          </dl>
          <p class="mt-6 text-xs text-on-surface-variant">Para corregir tus datos, comunícate con la biblioteca.</p>
        </section>

        <section class="card p-6" aria-labelledby="profile-security">
          <h2 id="profile-security" class="text-lg font-semibold text-on-surface">Cambiar contraseña</h2>
          <p class="mb-5 mt-1 text-sm text-on-surface-variant">Usa una contraseña de al menos 8 caracteres que no uses en otros sitios.</p>
          <app-change-password-form />
        </section>
      </div>
    }
  `,
})
export class ProfilePage {
  protected readonly auth = inject(AuthStore);
  protected readonly roleLabels = ROLE_LABELS;
  protected readonly academicLabels = ACADEMIC_STATUS_LABELS;
}
