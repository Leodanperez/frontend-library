import { httpResource } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { FormField, FormRoot, email, form, maxLength, required, validate } from '@angular/forms/signals';
import { ApiService, cleanParams } from '../../core/api';
import { AuthStore } from '../../core/auth.store';
import { Lookups } from '../../core/lookups';
import {
  ACADEMIC_STATUS_LABELS,
  AcademicStatus,
  Option,
  Paginated,
  ROLE_LABELS,
  Role,
  User,
} from '../../core/models';
import { debounced, emptyToNull, errorMessage, toId } from '../../core/utils';
import { LabelPipe } from '../../shared/pipes';
import { Badge } from '../../shared/ui/badge';
import { ConfirmService } from '../../shared/ui/confirm';
import { Field, errorOf } from '../../shared/ui/field';
import { Icon } from '../../shared/ui/icon';
import { Modal } from '../../shared/ui/modal';
import { PageHeader } from '../../shared/ui/page-header';
import { Pagination } from '../../shared/ui/pagination';
import { State } from '../../shared/ui/state';
import { ToastService } from '../../shared/ui/toast';
import { Tooltip } from '../../shared/ui/tooltip';

const PHONE = /^[+]?[0-9\s\-().]{7,20}$/;

interface UserModel {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  role: Role;
  phone: string;
  address: string;
  birthDate: string;
  documentNumber: string;
  institutionalCode: string;
  careerId: string;
  semester: number | null;
  academicStatus: AcademicStatus;
  active: boolean;
}

const emptyModel = (): UserModel => ({
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  role: 'STUDENT',
  phone: '',
  address: '',
  birthDate: '',
  documentNumber: '',
  institutionalCode: '',
  careerId: '',
  semester: null,
  academicStatus: 'ACTIVE',
  active: true,
});

@Component({
  selector: 'app-users-page',
  imports: [FormRoot, FormField, Field, Modal, PageHeader, Pagination, Badge, Icon, State, LabelPipe, Tooltip],
  template: `
    <app-page-header title="Usuarios" subtitle="Estudiantes, docentes, personal administrativo y equipo de biblioteca.">
      @if (auth.isAdmin()) {
        <button type="button" class="btn btn-primary" (click)="openForm(null)"><app-icon name="plus" /> Nuevo usuario</button>
      }
    </app-page-header>

    <section class="card">
      <div class="flex flex-wrap items-end gap-3 border-b border-outline-variant p-4">
        <div class="min-w-56 flex-1">
          <label class="label" for="user-search">Buscar</label>
          <div class="relative">
            <app-icon name="search" class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-on-surface-variant" />
            <input id="user-search" type="search" class="input pl-9" placeholder="Nombre, correo, documento o código…" [value]="search()" (input)="onSearch($event)" />
          </div>
        </div>
        <div class="w-52">
          <label class="label" for="user-role">Rol</label>
          <select id="user-role" class="input" (change)="onRole($event)">
            <option value="">Todos</option>
            @for (r of roles; track r) {
              <option [value]="r">{{ r | label: roleLabels }}</option>
            }
          </select>
        </div>
        <div class="w-40">
          <label class="label" for="user-active">Estado</label>
          <select id="user-active" class="input" (change)="onActive($event)">
            <option value="">Todos</option>
            <option value="true">Activos</option>
            <option value="false">Inactivos</option>
          </select>
        </div>
      </div>

      @if (list.isLoading()) {
        <app-state kind="loading" />
      } @else if (list.error()) {
        <app-state kind="error" [message]="errorText()">
          <button type="button" class="btn btn-secondary mt-2" (click)="list.reload()">Reintentar</button>
        </app-state>
      } @else if (rows().length === 0) {
        <app-state icon="users" message="No se encontraron usuarios" />
      } @else {
        <div class="overflow-x-auto">
          <table class="data-table">
            <caption class="sr-only">Usuarios</caption>
            <thead>
              <tr>
                <th scope="col">Usuario</th>
                <th scope="col">Rol</th>
                <th scope="col">Documento / código</th>
                <th scope="col">Carrera</th>
                <th scope="col">Situación académica</th>
                <th scope="col">Estado</th>
                @if (auth.isAdmin()) {
                  <th scope="col" class="text-right"><span class="sr-only">Acciones</span></th>
                }
              </tr>
            </thead>
            <tbody>
              @for (u of rows(); track u.id) {
                <tr>
                  <td>
                    <p class="font-medium text-on-surface">{{ u.firstName }} {{ u.lastName }}</p>
                    <p class="text-xs text-on-surface-variant">{{ u.email }}</p>
                  </td>
                  <td><app-badge [tone]="u.role === 'ADMIN' ? 'purple' : u.role === 'LIBRARIAN' ? 'indigo' : 'slate'">{{ u.role | label: roleLabels }}</app-badge></td>
                  <td>
                    <p>{{ u.documentNumber ?? '—' }}</p>
                    <p class="text-xs text-on-surface-variant">{{ u.institutionalCode ?? '—' }}</p>
                  </td>
                  <td>
                    <p>{{ u.careerName ?? '—' }}</p>
                    @if (u.facultyName) {
                      <p class="text-xs text-on-surface-variant">{{ u.facultyName }}</p>
                    }
                  </td>
                  <td>
                    {{ u.academicStatus | label: academicLabels }}
                    @if (u.semester) {
                      <span class="text-xs text-on-surface-variant"> · Ciclo {{ u.semester }}</span>
                    }
                  </td>
                  <td><app-badge [tone]="u.active ? 'green' : 'slate'">{{ u.active ? 'Activo' : 'Inactivo' }}</app-badge></td>
                  @if (auth.isAdmin()) {
                    <td>
                      <div class="flex justify-end gap-1">
                        <button [appTooltip]="'Editar a ' + u.firstName + ' ' + u.lastName" appTooltipPosition="top" type="button" class="btn btn-ghost btn-icon" [attr.aria-label]="'Editar a ' + u.firstName + ' ' + u.lastName" (click)="openForm(u)"><app-icon name="edit" /></button>
                        <button [appTooltip]="'Restablecer contraseña de ' + u.firstName + ' ' + u.lastName" appTooltipPosition="top" type="button" class="btn btn-ghost btn-icon" [attr.aria-label]="'Restablecer contraseña de ' + u.firstName + ' ' + u.lastName" (click)="openReset(u)"><app-icon name="key" /></button>
                        @if (u.id !== auth.user()?.id) {
                          <button [appTooltip]="(u.active ? 'Desactivar a ' : 'Activar a ') + u.firstName + ' ' + u.lastName" appTooltipPosition="top" type="button" class="btn btn-ghost btn-icon" [attr.aria-label]="(u.active ? 'Desactivar a ' : 'Activar a ') + u.firstName + ' ' + u.lastName" (click)="toggle(u)">
                            <app-icon [name]="u.active ? 'ban' : 'check'" />
                          </button>
                          <button [appTooltip]="'Eliminar a ' + u.firstName + ' ' + u.lastName" appTooltipPosition="top" type="button" class="btn btn-ghost btn-icon text-status-danger hover:bg-error-container" [attr.aria-label]="'Eliminar a ' + u.firstName + ' ' + u.lastName" (click)="remove(u)"><app-icon name="trash" /></button>
                        }
                      </div>
                    </td>
                  }
                </tr>
              }
            </tbody>
          </table>
        </div>
        <app-pagination [(page)]="page" [lastPage]="data()?.lastPage ?? 1" [total]="data()?.total ?? 0" [perPage]="perPage" />
      }
    </section>

    @if (formOpen()) {
      <app-modal [title]="editing() ? 'Editar usuario' : 'Nuevo usuario'" size="xl" (closed)="formOpen.set(false)">
        <form id="user-form" [formRoot]="userForm" novalidate>
          <fieldset class="grid gap-4 sm:grid-cols-2">
            <legend class="mb-3 text-sm font-semibold text-on-surface">Datos personales</legend>
            <app-field label="Nombres" for="u-first" [required]="true" [error]="errorOf(userForm.firstName)">
              <input id="u-first" class="input" [formField]="userForm.firstName" [attr.aria-invalid]="errorOf(userForm.firstName) ? 'true' : null" [attr.aria-describedby]="errorOf(userForm.firstName) ? 'u-first-error' : null" />
            </app-field>
            <app-field label="Apellidos" for="u-last" [required]="true" [error]="errorOf(userForm.lastName)">
              <input id="u-last" class="input" [formField]="userForm.lastName" [attr.aria-invalid]="errorOf(userForm.lastName) ? 'true' : null" [attr.aria-describedby]="errorOf(userForm.lastName) ? 'u-last-error' : null" />
            </app-field>
            <app-field label="Correo electrónico" for="u-email" [required]="true" [error]="errorOf(userForm.email)">
              <input id="u-email" type="email" class="input" autocomplete="off" [formField]="userForm.email" [attr.aria-invalid]="errorOf(userForm.email) ? 'true' : null" [attr.aria-describedby]="errorOf(userForm.email) ? 'u-email-error' : null" />
            </app-field>
            @if (!editing()) {
              <app-field label="Contraseña temporal" for="u-pass" hint="Mínimo 8 caracteres. El usuario deberá cambiarla al ingresar." [required]="true" [error]="errorOf(userForm.password)">
                <input id="u-pass" type="password" class="input" autocomplete="new-password" [formField]="userForm.password" [attr.aria-invalid]="errorOf(userForm.password) ? 'true' : null" [attr.aria-describedby]="errorOf(userForm.password) ? 'u-pass-error' : 'u-pass-hint'" />
              </app-field>
            }
            <app-field label="Teléfono" for="u-phone" [error]="errorOf(userForm.phone)">
              <input id="u-phone" type="tel" class="input" [formField]="userForm.phone" [attr.aria-invalid]="errorOf(userForm.phone) ? 'true' : null" [attr.aria-describedby]="errorOf(userForm.phone) ? 'u-phone-error' : null" />
            </app-field>
            <app-field label="Fecha de nacimiento" for="u-birth" [error]="errorOf(userForm.birthDate)">
              <input id="u-birth" type="date" class="input" [formField]="userForm.birthDate" [attr.aria-invalid]="errorOf(userForm.birthDate) ? 'true' : null" [attr.aria-describedby]="errorOf(userForm.birthDate) ? 'u-birth-error' : null" />
            </app-field>
            <div class="sm:col-span-2">
              <app-field label="Dirección" for="u-address" [error]="errorOf(userForm.address)">
                <input id="u-address" class="input" [formField]="userForm.address" />
              </app-field>
            </div>
          </fieldset>

          <fieldset class="mt-6 grid gap-4 border-t border-outline-variant pt-5 sm:grid-cols-2">
            <legend class="mb-3 text-sm font-semibold text-on-surface">Perfil institucional</legend>
            <app-field label="Rol" for="u-role" [required]="true">
              <select id="u-role" class="input" [formField]="userForm.role">
                @for (r of roles; track r) {
                  <option [value]="r">{{ r | label: roleLabels }}</option>
                }
              </select>
            </app-field>
            <app-field label="Situación académica" for="u-acad">
              <select id="u-acad" class="input" [formField]="userForm.academicStatus">
                @for (a of academicStatuses; track a) {
                  <option [value]="a">{{ a | label: academicLabels }}</option>
                }
              </select>
            </app-field>
            <app-field label="Documento de identidad (DNI)" for="u-doc" [error]="errorOf(userForm.documentNumber)">
              <input id="u-doc" class="input" [formField]="userForm.documentNumber" [attr.aria-invalid]="errorOf(userForm.documentNumber) ? 'true' : null" [attr.aria-describedby]="errorOf(userForm.documentNumber) ? 'u-doc-error' : null" />
            </app-field>
            <app-field label="Código institucional" for="u-code" [error]="errorOf(userForm.institutionalCode)">
              <input id="u-code" class="input" [formField]="userForm.institutionalCode" [attr.aria-invalid]="errorOf(userForm.institutionalCode) ? 'true' : null" [attr.aria-describedby]="errorOf(userForm.institutionalCode) ? 'u-code-error' : null" />
            </app-field>
            <app-field label="Carrera" for="u-career">
              <select id="u-career" class="input" [formField]="userForm.careerId">
                <option value="">Sin carrera</option>
                @for (c of careers(); track c.id) {
                  <option [value]="c.id">{{ c.label }}</option>
                }
              </select>
            </app-field>
            <app-field label="Ciclo o semestre" for="u-sem" [error]="errorOf(userForm.semester)">
              <input id="u-sem" type="number" class="input" [formField]="userForm.semester" [attr.aria-invalid]="errorOf(userForm.semester) ? 'true' : null" [attr.aria-describedby]="errorOf(userForm.semester) ? 'u-sem-error' : null" />
            </app-field>
            @if (editing()) {
              <div class="sm:col-span-2">
                <label class="flex items-center gap-2 text-sm text-on-surface">
                  <input type="checkbox" class="size-4 rounded border-outline accent-primary-container" [formField]="userForm.active" />
                  Cuenta activa (puede iniciar sesión)
                </label>
              </div>
            }
          </fieldset>
        </form>
        <ng-container modal-footer>
          <button type="button" class="btn btn-secondary" (click)="formOpen.set(false)">Cancelar</button>
          <button type="submit" form="user-form" class="btn btn-primary" [disabled]="saving()">{{ saving() ? 'Guardando…' : 'Guardar' }}</button>
        </ng-container>
      </app-modal>
    }

    @if (resetTarget(); as target) {
      <app-modal title="Restablecer contraseña" [subtitle]="target.firstName + ' ' + target.lastName" size="sm" (closed)="resetTarget.set(null)">
        <form id="reset-form" [formRoot]="resetForm" class="space-y-3" novalidate>
          <p class="text-sm text-on-surface-variant">Define una contraseña temporal. El usuario deberá cambiarla al iniciar sesión y se desbloqueará su cuenta si estaba bloqueada.</p>
          <app-field label="Contraseña temporal" for="r-pass" hint="Mínimo 8 caracteres." [required]="true" [error]="errorOf(resetForm.newPassword)">
            <input id="r-pass" type="password" class="input" autocomplete="new-password" [formField]="resetForm.newPassword" [attr.aria-invalid]="errorOf(resetForm.newPassword) ? 'true' : null" [attr.aria-describedby]="errorOf(resetForm.newPassword) ? 'r-pass-error' : 'r-pass-hint'" />
          </app-field>
        </form>
        <ng-container modal-footer>
          <button type="button" class="btn btn-secondary" (click)="resetTarget.set(null)">Cancelar</button>
          <button type="submit" form="reset-form" class="btn btn-primary" [disabled]="saving()">{{ saving() ? 'Guardando…' : 'Restablecer' }}</button>
        </ng-container>
      </app-modal>
    }
  `,
})
export class UsersPage {
  protected readonly api = inject(ApiService);
  protected readonly auth = inject(AuthStore);
  private readonly lookups = inject(Lookups);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly errorOf = errorOf;
  protected readonly roleLabels = ROLE_LABELS;
  protected readonly academicLabels = ACADEMIC_STATUS_LABELS;
  protected readonly roles = Object.keys(ROLE_LABELS) as Role[];
  protected readonly academicStatuses = Object.keys(ACADEMIC_STATUS_LABELS) as AcademicStatus[];

  protected readonly perPage = 10;
  protected readonly search = signal('');
  protected readonly page = signal(1);
  protected readonly roleFilter = signal('');
  protected readonly activeFilter = signal('');
  private readonly debouncedSearch = debounced(this.search);

  protected readonly list = httpResource<Paginated<User>>(() => ({
    url: this.api.url('users'),
    params: cleanParams({
      q: this.debouncedSearch(),
      role: this.roleFilter(),
      active: this.activeFilter(),
      page: this.page(),
      perPage: this.perPage,
    }),
  }));
  protected readonly data = computed(() => this.list.value());
  protected readonly rows = computed(() => this.data()?.data ?? []);
  protected readonly errorText = computed(() => (this.list.error() ? errorMessage(this.list.error()) : ''));

  protected readonly careers = signal<Option[]>([]);
  protected readonly saving = signal(false);
  protected readonly formOpen = signal(false);
  protected readonly editing = signal<User | null>(null);

  private readonly model = signal<UserModel>(emptyModel());
  protected readonly userForm = form(
    this.model,
    (p) => {
      required(p.firstName, { message: 'Los nombres son obligatorios' });
      maxLength(p.firstName, 100, { message: 'Máximo 100 caracteres' });
      required(p.lastName, { message: 'Los apellidos son obligatorios' });
      maxLength(p.lastName, 100, { message: 'Máximo 100 caracteres' });
      required(p.email, { message: 'El correo es obligatorio' });
      email(p.email, { message: 'Ingresa un correo válido' });
      required(p.password, { message: 'La contraseña es obligatoria', when: () => !this.editing() });
      validate(p.password, ({ value }) =>
        !this.editing() && value() && value().length < 8 ? { kind: 'minlength', message: 'Mínimo 8 caracteres' } : undefined,
      );
      validate(p.phone, ({ value }) =>
        value().trim() && !PHONE.test(value().trim()) ? { kind: 'phone', message: 'Teléfono no válido' } : undefined,
      );
      validate(p.birthDate, ({ value }) =>
        value() && value() >= this.todayIso() ? { kind: 'past', message: 'Debe ser una fecha pasada' } : undefined,
      );
      maxLength(p.documentNumber, 20, { message: 'Máximo 20 caracteres' });
      maxLength(p.institutionalCode, 30, { message: 'Máximo 30 caracteres' });
      validate(p.semester, ({ value }) =>
        value() !== null && (value()! < 1 || value()! > 20) ? { kind: 'range', message: 'Debe estar entre 1 y 20' } : undefined,
      );
    },
    { submission: { action: async () => this.save() } },
  );

  // ---- Restablecer contraseña
  protected readonly resetTarget = signal<User | null>(null);
  private readonly resetModel = signal({ newPassword: '' });
  protected readonly resetForm = form(
    this.resetModel,
    (p) => {
      required(p.newPassword, { message: 'Ingresa la contraseña temporal' });
      validate(p.newPassword, ({ value }) =>
        value() && value().length < 8 ? { kind: 'minlength', message: 'Mínimo 8 caracteres' } : undefined,
      );
    },
    { submission: { action: async () => this.resetPassword() } },
  );

  private todayIso(): string {
    const d = new Date();
    const pad = (n: number): string => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  protected onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
    this.page.set(1);
  }

  protected onRole(event: Event): void {
    this.roleFilter.set((event.target as HTMLSelectElement).value);
    this.page.set(1);
  }

  protected onActive(event: Event): void {
    this.activeFilter.set((event.target as HTMLSelectElement).value);
    this.page.set(1);
  }

  protected async openForm(user: User | null): Promise<void> {
    try {
      this.careers.set(await this.lookups.careers());
    } catch (err) {
      this.toast.error(errorMessage(err));
      return;
    }
    this.editing.set(user);
    this.model.set(
      user
        ? {
            firstName: user.firstName,
            lastName: user.lastName,
            email: user.email,
            password: '',
            role: user.role,
            phone: user.phone ?? '',
            address: user.address ?? '',
            birthDate: user.birthDate ?? '',
            documentNumber: user.documentNumber ?? '',
            institutionalCode: user.institutionalCode ?? '',
            careerId: user.careerId ? String(user.careerId) : '',
            semester: user.semester,
            academicStatus: user.academicStatus ?? 'ACTIVE',
            active: user.active,
          }
        : emptyModel(),
    );
    this.userForm().reset();
    this.formOpen.set(true);
  }

  private async save(): Promise<void> {
    const m = this.model();
    const user = this.editing();
    const body = {
      firstName: m.firstName.trim(),
      lastName: m.lastName.trim(),
      email: m.email.trim(),
      phone: emptyToNull(m.phone),
      address: emptyToNull(m.address),
      birthDate: m.birthDate || null,
      role: m.role,
      active: user ? m.active : true,
      documentNumber: emptyToNull(m.documentNumber),
      institutionalCode: emptyToNull(m.institutionalCode),
      careerId: toId(m.careerId),
      semester: m.semester,
      academicStatus: m.academicStatus,
    };
    this.saving.set(true);
    try {
      if (user) await this.api.put(`users/${user.id}`, body);
      else await this.api.post('users', { ...body, password: m.password });
      this.toast.success(user ? 'Usuario actualizado correctamente' : 'Usuario creado. Deberá cambiar su contraseña al ingresar.');
      this.formOpen.set(false);
      this.list.reload();
    } catch (err) {
      this.toast.error(errorMessage(err));
    } finally {
      this.saving.set(false);
    }
  }

  protected openReset(user: User): void {
    this.resetModel.set({ newPassword: '' });
    this.resetForm().reset();
    this.resetTarget.set(user);
  }

  private async resetPassword(): Promise<void> {
    const target = this.resetTarget();
    if (!target) return;
    this.saving.set(true);
    try {
      await this.api.patch(`users/${target.id}/reset-password`, { newPassword: this.resetModel().newPassword });
      this.toast.success('Contraseña restablecida');
      this.resetTarget.set(null);
    } catch (err) {
      this.toast.error(errorMessage(err));
    } finally {
      this.saving.set(false);
    }
  }

  protected async toggle(user: User): Promise<void> {
    const name = `${user.firstName} ${user.lastName}`;
    const ok = await this.confirm.ask({
      title: user.active ? 'Desactivar usuario' : 'Activar usuario',
      message: user.active ? `${name} no podrá iniciar sesión.` : `${name} podrá volver a iniciar sesión.`,
      confirmText: user.active ? 'Desactivar' : 'Activar',
      danger: user.active,
    });
    if (!ok) return;
    try {
      await this.api.patch(`users/${user.id}/${user.active ? 'deactivate' : 'activate'}`);
      this.toast.success(user.active ? 'Usuario desactivado' : 'Usuario activado');
      this.list.reload();
    } catch (err) {
      this.toast.error(errorMessage(err));
    }
  }

  protected async remove(user: User): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Eliminar usuario',
      message: `¿Eliminar a ${user.firstName} ${user.lastName}? Si tiene historial de préstamos, es preferible desactivarlo.`,
      confirmText: 'Eliminar',
      danger: true,
    });
    if (!ok) return;
    try {
      await this.api.delete(`users/${user.id}`);
      this.toast.success('Usuario eliminado');
      if (this.rows().length === 1 && this.page() > 1) this.page.update((p) => p - 1);
      this.list.reload();
    } catch (err) {
      this.toast.error(errorMessage(err));
    }
  }
}
