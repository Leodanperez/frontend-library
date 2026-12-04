import { HttpClient, HttpParams } from '@angular/common/http';
import { DOCUMENT } from '@angular/common';
import { Service, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_URL } from './config';
import { SuccessResponse } from './models';

export type Params = Record<string, string | number | boolean | null | undefined>;

/** Quita los parámetros vacíos para no enviar `?q=&active=` a la API. */
export function cleanParams(params?: Params): Record<string, string | number | boolean> {
  const result: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value !== null && value !== undefined && value !== '') result[key] = value;
  }
  return result;
}

/** Cliente HTTP para las mutaciones y descargas. Las lecturas reactivas usan `httpResource`. */
@Service()
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly document = inject(DOCUMENT);
  readonly base = inject(API_URL);

  url(path: string): string {
    return `${this.base}/${path}`;
  }

  get<T>(path: string, params?: Params): Promise<T> {
    return firstValueFrom(this.http.get<T>(this.url(path), { params: cleanParams(params) }));
  }

  post<T = SuccessResponse>(path: string, body?: unknown): Promise<T> {
    return firstValueFrom(this.http.post<T>(this.url(path), body ?? {}));
  }

  put<T = SuccessResponse>(path: string, body?: unknown): Promise<T> {
    return firstValueFrom(this.http.put<T>(this.url(path), body ?? {}));
  }

  patch<T = SuccessResponse>(path: string, body?: unknown): Promise<T> {
    return firstValueFrom(this.http.patch<T>(this.url(path), body ?? {}));
  }

  delete<T = SuccessResponse>(path: string): Promise<T> {
    return firstValueFrom(this.http.delete<T>(this.url(path)));
  }

  /** Descarga un archivo (por ejemplo CSV) y dispara el guardado en el navegador. */
  async download(path: string, params: Params, filename: string): Promise<void> {
    const httpParams = new HttpParams({ fromObject: cleanParams(params) as Record<string, string> });
    const blob = await firstValueFrom(
      this.http.get(this.url(path), { params: httpParams, responseType: 'blob' }),
    );
    const objectUrl = URL.createObjectURL(blob);
    const link = this.document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(objectUrl);
  }
}
