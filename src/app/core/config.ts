import { InjectionToken } from '@angular/core';

/** URL base de la API. Debe usar el mismo host que el frontend (localhost) para que viajen las cookies. */
export const API_URL = new InjectionToken<string>('API_URL', {
  providedIn: 'root',
  factory: () => 'http://localhost:8080/api/v1',
});
