import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { AuthStore } from './auth.store';
import { API_URL } from './config';

const PUBLIC_AUTH_PATHS = ['/auth/login', '/auth/refresh-token', '/auth/logout'];

/**
 * - Envía las cookies de sesión en cada llamada a la API.
 * - Ante un 401 intenta renovar el token una vez y repite la petición.
 * - Si el servidor exige cambiar la contraseña, redirige a esa pantalla.
 */
export const apiInterceptor: HttpInterceptorFn = (req, next) => {
  const base = inject(API_URL);
  if (!req.url.startsWith(base)) return next(req);

  const auth = inject(AuthStore);
  const router = inject(Router);
  const request = req.clone({ withCredentials: true });
  const isAuthCall = PUBLIC_AUTH_PATHS.some((p) => req.url.endsWith(p));

  return next(request).pipe(
    catchError((err: unknown) => {
      if (!(err instanceof HttpErrorResponse)) return throwError(() => err);

      if (err.status === 401 && !isAuthCall) {
        return from(auth.refresh()).pipe(
          switchMap((renewed) => {
            if (renewed) return next(request);
            auth.clear();
            void router.navigateByUrl('/login');
            return throwError(() => err);
          }),
        );
      }

      const body: unknown = err.error;
      const code =
        body && typeof body === 'object' ? (body as Record<string, unknown>)['code'] : undefined;
      if (err.status === 403 && code === 'PASSWORD_CHANGE_REQUIRED') {
        auth.requirePasswordChange();
        void router.navigateByUrl('/change-password');
      }
      return throwError(() => err);
    }),
  );
};
