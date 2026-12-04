import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthStore } from './auth.store';
import { Role } from './models';

/** Exige sesión iniciada y, si corresponde, el cambio obligatorio de contraseña. */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthStore);
  const router = inject(Router);
  const user = auth.user();
  if (!user) {
    return router.createUrlTree(['/login'], {
      queryParams: state.url && state.url !== '/' ? { redirect: state.url } : {},
    });
  }
  if (user.mustChangePassword && state.url !== '/change-password') {
    return router.createUrlTree(['/change-password']);
  }
  return true;
};

/** Evita mostrar el login a quien ya inició sesión. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthStore);
  return auth.isAuthenticated() ? inject(Router).createUrlTree([auth.homePath()]) : true;
};

/** Restringe una ruta a ciertos roles; el resto va a su inicio. */
export const roleGuard =
  (...roles: Role[]): CanActivateFn =>
  () => {
    const auth = inject(AuthStore);
    const role = auth.role();
    return role && roles.includes(role) ? true : inject(Router).createUrlTree([auth.homePath()]);
  };

/** La ruta raíz redirige al inicio que corresponde al rol. */
export const homeRedirect: CanActivateFn = () => {
  const auth = inject(AuthStore);
  return inject(Router).createUrlTree([auth.homePath()]);
};
