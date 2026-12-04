import { HttpClient } from '@angular/common/http';
import { Service, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { API_URL } from './config';
import { MEMBER_ROLES, Role, STAFF_ROLES, User } from './models';

/** Estado de la sesión. El JWT viaja en cookies httpOnly; aquí solo se guarda el perfil. */
@Service()
export class AuthStore {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly base = inject(API_URL);

  private refreshing: Promise<boolean> | null = null;

  readonly user = signal<User | null>(null);
  readonly isAuthenticated = computed(() => this.user() !== null);
  readonly role = computed<Role | null>(() => this.user()?.role ?? null);
  readonly isStaff = computed(() => STAFF_ROLES.includes(this.role() as Role));
  readonly isAdmin = computed(() => this.role() === 'ADMIN');
  readonly isMember = computed(() => MEMBER_ROLES.includes(this.role() as Role));
  readonly fullName = computed(() => {
    const u = this.user();
    return u ? `${u.firstName} ${u.lastName}` : '';
  });
  readonly initials = computed(() => {
    const u = this.user();
    return u ? `${u.firstName.charAt(0)}${u.lastName.charAt(0)}`.toUpperCase() : '';
  });

  /** Ruta de inicio según el rol. */
  readonly homePath = computed(() => (this.isStaff() ? '/dashboard' : '/home'));

  /** Carga el perfil de la sesión actual; si no hay sesión válida deja `user` en null. */
  async load(): Promise<void> {
    try {
      this.user.set(await firstValueFrom(this.http.get<User>(`${this.base}/auth/me`)));
    } catch {
      this.user.set(null);
    }
  }

  async login(email: string, password: string): Promise<void> {
    await firstValueFrom(this.http.post(`${this.base}/auth/login`, { email, password }));
    await this.load();
  }

  async logout(): Promise<void> {
    try {
      await firstValueFrom(this.http.post(`${this.base}/auth/logout`, {}));
    } finally {
      this.clear();
      await this.router.navigateByUrl('/login');
    }
  }

  /** Renueva el access token con la cookie de refresco. Varias llamadas simultáneas comparten una sola petición. */
  refresh(): Promise<boolean> {
    this.refreshing ??= firstValueFrom(this.http.post(`${this.base}/auth/refresh-token`, {}))
      .then(() => true)
      .catch(() => false)
      .finally(() => {
        this.refreshing = null;
      });
    return this.refreshing;
  }

  /** Marca que el servidor exige cambiar la contraseña antes de seguir. */
  requirePasswordChange(): void {
    this.user.update((u) => (u ? { ...u, mustChangePassword: true } : u));
  }

  clear(): void {
    this.user.set(null);
  }
}
