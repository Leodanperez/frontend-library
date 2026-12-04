import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { ApiService, cleanParams } from '../../core/api';
import { AuditLog, Paginated } from '../../core/models';
import { errorMessage } from '../../core/utils';
import { Badge, Tone } from '../../shared/ui/badge';
import { PageHeader } from '../../shared/ui/page-header';
import { Pagination } from '../../shared/ui/pagination';
import { State } from '../../shared/ui/state';

const RESOURCES: Record<string, string> = {
  auth: 'Autenticación',
  users: 'Usuarios',
  books: 'Libros',
  'book-copies': 'Ejemplares',
  authors: 'Autores',
  categories: 'Categorías',
  publishers: 'Editoriales',
  locations: 'Ubicaciones',
  loans: 'Préstamos',
  fines: 'Multas',
  reservations: 'Reservas',
  faculties: 'Facultades',
  careers: 'Carreras',
  exams: 'Exámenes',
  'loan-policies': 'Políticas',
  notifications: 'Notificaciones',
  catalog: 'Catálogo',
};

const METHOD_TONES: Record<string, Tone> = { POST: 'green', PUT: 'blue', PATCH: 'amber', DELETE: 'red' };

@Component({
  selector: 'app-audit-page',
  imports: [DatePipe, PageHeader, Pagination, Badge, State],
  template: `
    <app-page-header title="Auditoría" subtitle="Bitácora de todas las operaciones que modifican datos: quién, qué, cuándo y desde dónde. No incluye contraseñas ni datos enviados." />

    <section class="card">
      <div class="grid gap-3 border-b border-outline-variant p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label class="label" for="audit-resource">Recurso</label>
          <select id="audit-resource" class="input" (change)="onResource($event)">
            <option value="">Todos</option>
            @for (r of resourceKeys; track r) {
              <option [value]="r">{{ resources[r] }}</option>
            }
          </select>
        </div>
        <div>
          <label class="label" for="audit-method">Operación</label>
          <select id="audit-method" class="input" (change)="onMethod($event)">
            <option value="">Todas</option>
            <option value="POST">Crear (POST)</option>
            <option value="PUT">Actualizar (PUT)</option>
            <option value="PATCH">Modificar (PATCH)</option>
            <option value="DELETE">Eliminar (DELETE)</option>
          </select>
        </div>
        <div>
          <label class="label" for="audit-from">Desde</label>
          <input id="audit-from" type="datetime-local" class="input" (change)="onFrom($event)" />
        </div>
        <div>
          <label class="label" for="audit-to">Hasta</label>
          <input id="audit-to" type="datetime-local" class="input" (change)="onTo($event)" />
        </div>
      </div>

      @if (list.isLoading()) {
        <app-state kind="loading" />
      } @else if (list.error()) {
        <app-state kind="error" [message]="errorText()">
          <button type="button" class="btn btn-secondary mt-2" (click)="list.reload()">Reintentar</button>
        </app-state>
      } @else if (rows().length === 0) {
        <app-state icon="shield" message="No hay registros para estos filtros" />
      } @else {
        <div class="overflow-x-auto">
          <table class="data-table">
            <caption class="sr-only">Registros de auditoría</caption>
            <thead>
              <tr>
                <th scope="col">Fecha</th>
                <th scope="col">Usuario</th>
                <th scope="col">Operación</th>
                <th scope="col">Recurso</th>
                <th scope="col">Resultado</th>
                <th scope="col">IP</th>
              </tr>
            </thead>
            <tbody>
              @for (l of rows(); track l.id) {
                <tr>
                  <td class="whitespace-nowrap">{{ l.createdAt | date: 'dd/MM/yyyy HH:mm:ss' }}</td>
                  <td>
                    @if (l.actorEmail) {
                      <p>{{ l.actorEmail }}</p>
                      <p class="text-xs text-on-surface-variant">{{ l.actorRole }}</p>
                    } @else {
                      <span class="text-on-surface-variant">Sin sesión</span>
                    }
                  </td>
                  <td><app-badge [tone]="methodTone(l.httpMethod)">{{ l.httpMethod }}</app-badge></td>
                  <td>
                    <p>{{ resources[l.entityType ?? ''] ?? l.entityType ?? '—' }}@if (l.entityId) { <span class="text-on-surface-variant"> #{{ l.entityId }}</span> }</p>
                    <p class="font-mono text-xs text-on-surface-variant">{{ l.path }}</p>
                  </td>
                  <td>
                    <app-badge [tone]="l.status < 300 ? 'green' : l.status < 500 ? 'amber' : 'red'">
                      <span class="sr-only">Código </span>{{ l.status }}
                    </app-badge>
                  </td>
                  <td class="font-mono text-xs">{{ l.ipAddress ?? '—' }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <app-pagination [(page)]="page" [lastPage]="data()?.lastPage ?? 1" [total]="data()?.total ?? 0" [perPage]="perPage" />
      }
    </section>
  `,
})
export class AuditPage {
  private readonly api = inject(ApiService);

  protected readonly resources = RESOURCES;
  protected readonly resourceKeys = Object.keys(RESOURCES);
  protected readonly perPage = 20;
  protected readonly page = signal(1);
  protected readonly resource = signal('');
  protected readonly method = signal('');
  protected readonly from = signal('');
  protected readonly to = signal('');

  protected readonly list = httpResource<Paginated<AuditLog>>(() => ({
    url: this.api.url('audit-logs'),
    params: cleanParams({
      entityType: this.resource(),
      method: this.method(),
      from: this.from(),
      to: this.to(),
      page: this.page(),
      perPage: this.perPage,
    }),
  }));
  protected readonly data = computed(() => this.list.value());
  protected readonly rows = computed(() => this.data()?.data ?? []);
  protected readonly errorText = computed(() => (this.list.error() ? errorMessage(this.list.error()) : ''));

  protected methodTone(method: string): Tone {
    return METHOD_TONES[method] ?? 'slate';
  }

  protected onResource(event: Event): void {
    this.resource.set((event.target as HTMLSelectElement).value);
    this.page.set(1);
  }

  protected onMethod(event: Event): void {
    this.method.set((event.target as HTMLSelectElement).value);
    this.page.set(1);
  }

  protected onFrom(event: Event): void {
    this.from.set(this.toInstant((event.target as HTMLInputElement).value));
    this.page.set(1);
  }

  protected onTo(event: Event): void {
    this.to.set(this.toInstant((event.target as HTMLInputElement).value));
    this.page.set(1);
  }

  /** `datetime-local` (hora local) → instante ISO UTC que espera la API. */
  private toInstant(local: string): string {
    return local ? new Date(local).toISOString() : '';
  }
}
