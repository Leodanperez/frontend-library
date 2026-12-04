import { Service, inject } from '@angular/core';
import { ApiService } from './api';
import { Author, Book, BookCopy, Option, Paginated, User } from './models';

interface Named {
  id: number;
  name: string;
}

/**
 * Listas de apoyo para selectores. Las listas pequeñas se cargan una vez y se guardan en caché;
 * las grandes (usuarios, libros, ejemplares, autores) se consultan por texto desde el combobox.
 */
@Service()
export class Lookups {
  private readonly api = inject(ApiService);
  private readonly cache = new Map<string, Promise<Option[]>>();

  faculties(): Promise<Option[]> {
    return this.cached('faculties', () => this.api.get<Option[]>('faculties/select'));
  }

  careers(): Promise<Option[]> {
    return this.cached('careers', () => this.api.get<Option[]>('careers/select'));
  }

  categories(): Promise<Option[]> {
    return this.cached('categories', () => this.named('categories'));
  }

  publishers(): Promise<Option[]> {
    return this.cached('publishers', () => this.named('publishers'));
  }

  locations(): Promise<Option[]> {
    return this.cached('locations', () => this.named('locations'));
  }

  /** Vacía la caché tras crear, editar o eliminar registros. */
  invalidate(): void {
    this.cache.clear();
  }

  searchUsers = async (q: string): Promise<Option[]> => {
    const res = await this.api.get<Paginated<User>>('users', { q, active: true, perPage: 15 });
    return res.data.map((u) => ({
      id: u.id,
      label: `${u.lastName}, ${u.firstName} · ${u.institutionalCode ?? u.email}`,
    }));
  };

  searchAuthors = async (q: string): Promise<Option[]> => {
    const res = await this.api.get<Paginated<Author>>('authors', { q, active: true, perPage: 15 });
    return res.data.map((a) => ({ id: a.id, label: `${a.firstName} ${a.lastName}` }));
  };

  searchBooks = async (q: string): Promise<Option[]> => {
    const res = await this.api.get<Paginated<Book>>('books', { q, active: true, perPage: 15 });
    return res.data.map((b) => ({ id: b.id, label: `${b.title} — ${b.authorName}` }));
  };

  /** Ejemplares disponibles, buscados por código o ubicación. */
  searchAvailableCopies = async (q: string): Promise<Option[]> => {
    const res = await this.api.get<Paginated<BookCopy>>('book-copies', { q, status: 'AVAILABLE', perPage: 15 });
    return res.data.map((c) => ({ id: c.id, label: `${c.code} — ${c.bookTitle}` }));
  };

  private cached(key: string, load: () => Promise<Option[]>): Promise<Option[]> {
    let hit = this.cache.get(key);
    if (!hit) {
      hit = load().catch((err: unknown) => {
        this.cache.delete(key);
        throw err;
      });
      this.cache.set(key, hit);
    }
    return hit;
  }

  private async named(path: string): Promise<Option[]> {
    const res = await this.api.get<Paginated<Named>>(path, { active: true, perPage: 500 });
    return res.data.map((r) => ({ id: r.id, label: r.name }));
  }
}
