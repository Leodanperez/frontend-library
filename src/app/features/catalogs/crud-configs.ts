import {
  Author,
  Career,
  Category,
  Exam,
  Faculty,
  Location,
  Publisher,
  STAFF_ROLES,
} from '../../core/models';
import { Lookups } from '../../core/lookups';
import { defineCrud, numberOrNull, text, textOrNull } from '../../shared/crud/crud.types';

const dash = (v: string | number | null | undefined): string => (v === null || v === undefined || v === '' ? '—' : String(v));

export const categoriesConfig = defineCrud<Category>({
  title: 'Categorías',
  subtitle: 'Clasifica los libros por área temática.',
  singular: 'categoría',
  feminine: true,
  path: 'categories',
  icon: 'tag',
  searchPlaceholder: 'Buscar por nombre…',
  writeRoles: STAFF_ROLES,
  deleteRoles: ['ADMIN'],
  toggleable: true,
  columns: [
    { header: 'Nombre', cell: (r) => r.name },
    { header: 'Descripción', cell: (r) => dash(r.description) },
    { header: 'Libros', cell: (r) => String(r.bookCount) },
  ],
  fields: [
    { key: 'name', label: 'Nombre', type: 'text', required: true, maxLength: 100, wide: true },
    { key: 'description', label: 'Descripción', type: 'textarea', maxLength: 255 },
  ],
  nameOf: (r) => r.name,
  toForm: (r) => ({ name: r?.name ?? '', description: r?.description ?? '' }),
  toPayload: (raw) => ({ name: text(raw, 'name'), description: textOrNull(raw, 'description') }),
  deleteWarning: 'No se puede eliminar una categoría que tiene libros asociados.',
});

export const authorsConfig = defineCrud<Author>({
  title: 'Autores',
  subtitle: 'Autores y coautores de los libros del catálogo.',
  singular: 'autor',
  feminine: false,
  path: 'authors',
  icon: 'pen',
  searchPlaceholder: 'Buscar por nombre, seudónimo o correo…',
  writeRoles: STAFF_ROLES,
  deleteRoles: ['ADMIN'],
  toggleable: true,
  columns: [
    { header: 'Nombre', cell: (r) => `${r.firstName} ${r.lastName}` },
    { header: 'Seudónimo', cell: (r) => dash(r.pseudonym) },
    { header: 'Nacionalidad', cell: (r) => dash(r.nationality) },
    { header: 'Libros', cell: (r) => String(r.bookCount) },
  ],
  fields: [
    { key: 'firstName', label: 'Nombres', type: 'text', required: true, maxLength: 100 },
    { key: 'lastName', label: 'Apellidos', type: 'text', required: true, maxLength: 100 },
    { key: 'pseudonym', label: 'Seudónimo', type: 'text', maxLength: 100 },
    { key: 'nationality', label: 'Nacionalidad', type: 'text', maxLength: 80 },
    { key: 'birthDate', label: 'Fecha de nacimiento', type: 'date' },
    { key: 'email', label: 'Correo electrónico', type: 'email', maxLength: 150 },
    { key: 'biography', label: 'Biografía', type: 'textarea' },
  ],
  nameOf: (r) => `${r.firstName} ${r.lastName}`,
  toForm: (r) => ({
    firstName: r?.firstName ?? '',
    lastName: r?.lastName ?? '',
    pseudonym: r?.pseudonym ?? '',
    nationality: r?.nationality ?? '',
    birthDate: r?.birthDate ?? '',
    email: r?.email ?? '',
    biography: r?.biography ?? '',
  }),
  toPayload: (raw) => ({
    firstName: text(raw, 'firstName'),
    lastName: text(raw, 'lastName'),
    pseudonym: textOrNull(raw, 'pseudonym'),
    nationality: textOrNull(raw, 'nationality'),
    birthDate: textOrNull(raw, 'birthDate'),
    email: textOrNull(raw, 'email'),
    biography: textOrNull(raw, 'biography'),
  }),
  deleteWarning: 'No se puede eliminar un autor que tiene libros asociados.',
});

export const publishersConfig = defineCrud<Publisher>({
  title: 'Editoriales',
  subtitle: 'Casas editoriales de los libros.',
  singular: 'editorial',
  feminine: true,
  path: 'publishers',
  icon: 'building',
  searchPlaceholder: 'Buscar por nombre o país…',
  writeRoles: STAFF_ROLES,
  deleteRoles: ['ADMIN'],
  toggleable: true,
  columns: [
    { header: 'Nombre', cell: (r) => r.name },
    { header: 'País', cell: (r) => dash(r.country) },
    { header: 'Fundación', cell: (r) => dash(r.foundedYear) },
    { header: 'Sitio web', cell: (r) => dash(r.website) },
  ],
  fields: [
    { key: 'name', label: 'Nombre', type: 'text', required: true, maxLength: 150, wide: true },
    { key: 'country', label: 'País', type: 'text', maxLength: 100 },
    { key: 'foundedYear', label: 'Año de fundación', type: 'number', min: 1400, max: 2100 },
    { key: 'website', label: 'Sitio web', type: 'url', maxLength: 255, wide: true },
  ],
  nameOf: (r) => r.name,
  toForm: (r) => ({
    name: r?.name ?? '',
    country: r?.country ?? '',
    foundedYear: r?.foundedYear ?? null,
    website: r?.website ?? '',
  }),
  toPayload: (raw) => ({
    name: text(raw, 'name'),
    country: textOrNull(raw, 'country'),
    foundedYear: numberOrNull(raw, 'foundedYear'),
    website: textOrNull(raw, 'website'),
  }),
});

export const locationsConfig = defineCrud<Location>({
  title: 'Ubicaciones',
  subtitle: 'Estantes, salas y espacios donde se guardan los ejemplares.',
  singular: 'ubicación',
  feminine: true,
  path: 'locations',
  icon: 'pin',
  searchPlaceholder: 'Buscar por nombre…',
  writeRoles: STAFF_ROLES,
  deleteRoles: ['ADMIN'],
  toggleable: true,
  columns: [
    { header: 'Nombre', cell: (r) => r.name },
    { header: 'Piso', cell: (r) => dash(r.floor) },
    { header: 'Capacidad', cell: (r) => dash(r.capacity) },
    { header: 'Descripción', cell: (r) => dash(r.description) },
  ],
  fields: [
    { key: 'name', label: 'Nombre', type: 'text', required: true, maxLength: 150, wide: true },
    { key: 'floor', label: 'Piso', type: 'number', min: 0 },
    { key: 'capacity', label: 'Capacidad', type: 'number', min: 1 },
    { key: 'description', label: 'Descripción', type: 'textarea' },
  ],
  nameOf: (r) => r.name,
  toForm: (r) => ({
    name: r?.name ?? '',
    floor: r?.floor ?? null,
    capacity: r?.capacity ?? null,
    description: r?.description ?? '',
  }),
  toPayload: (raw) => ({
    name: text(raw, 'name'),
    floor: numberOrNull(raw, 'floor'),
    capacity: numberOrNull(raw, 'capacity'),
    description: textOrNull(raw, 'description'),
  }),
});

export const examsConfig = defineCrud<Exam>({
  title: 'Exámenes',
  subtitle: 'Calendario de exámenes parciales.',
  singular: 'examen',
  feminine: false,
  path: 'exams',
  icon: 'calendar',
  searchPlaceholder: 'Buscar por materia o aula…',
  writeRoles: STAFF_ROLES,
  deleteRoles: ['ADMIN'],
  toggleable: true,
  columns: [
    { header: 'Materia', cell: (r) => r.subject },
    { header: 'Fecha', cell: (r) => r.date.split('-').reverse().join('/') },
    { header: 'Aula', cell: (r) => r.classroom },
    { header: 'Duración', cell: (r) => `${r.durationMinutes} min` },
  ],
  fields: [
    { key: 'subject', label: 'Materia', type: 'text', required: true, maxLength: 100, wide: true },
    { key: 'date', label: 'Fecha', type: 'date', required: true },
    { key: 'classroom', label: 'Aula', type: 'text', required: true, maxLength: 50 },
    { key: 'durationMinutes', label: 'Duración (minutos)', type: 'number', required: true, min: 1 },
  ],
  nameOf: (r) => r.subject,
  toForm: (r) => ({
    subject: r?.subject ?? '',
    date: r?.date ?? '',
    classroom: r?.classroom ?? '',
    durationMinutes: r?.durationMinutes ?? null,
  }),
  toPayload: (raw) => ({
    subject: text(raw, 'subject'),
    date: text(raw, 'date'),
    classroom: text(raw, 'classroom'),
    durationMinutes: numberOrNull(raw, 'durationMinutes'),
  }),
});

export const facultiesConfig = defineCrud<Faculty>({
  title: 'Facultades',
  subtitle: 'Unidades académicas de la institución.',
  singular: 'facultad',
  feminine: true,
  path: 'faculties',
  icon: 'cap',
  searchPlaceholder: 'Buscar por código o nombre…',
  writeRoles: ['ADMIN'],
  deleteRoles: ['ADMIN'],
  toggleable: true,
  columns: [
    { header: 'Código', cell: (r) => r.code },
    { header: 'Nombre', cell: (r) => r.name },
  ],
  fields: [
    { key: 'code', label: 'Código', type: 'text', required: true, maxLength: 20 },
    { key: 'name', label: 'Nombre', type: 'text', required: true, maxLength: 150 },
  ],
  nameOf: (r) => r.name,
  toForm: (r) => ({ code: r?.code ?? '', name: r?.name ?? '' }),
  toPayload: (raw) => ({ code: text(raw, 'code'), name: text(raw, 'name') }),
  deleteWarning: 'No se puede eliminar una facultad que tiene carreras asociadas.',
});

/** La config de carreras necesita el servicio de listas para los selectores. */
export function careersConfig(lookups: Lookups) {
  return defineCrud<Career>({
    title: 'Carreras',
    subtitle: 'Programas académicos por facultad.',
    singular: 'carrera',
    feminine: true,
    path: 'careers',
    icon: 'cap',
    searchPlaceholder: 'Buscar por código o nombre…',
    writeRoles: ['ADMIN'],
    deleteRoles: ['ADMIN'],
    toggleable: true,
    filters: [{ key: 'facultyId', label: 'Facultad', options: () => lookups.faculties() }],
    columns: [
      { header: 'Código', cell: (r) => r.code },
      { header: 'Nombre', cell: (r) => r.name },
      { header: 'Facultad', cell: (r) => r.facultyName },
      { header: 'Semestres', cell: (r) => dash(r.durationSemesters) },
    ],
    fields: [
      { key: 'code', label: 'Código', type: 'text', required: true, maxLength: 20 },
      { key: 'name', label: 'Nombre', type: 'text', required: true, maxLength: 150 },
      { key: 'facultyId', label: 'Facultad', type: 'select', required: true, options: () => lookups.faculties() },
      { key: 'durationSemesters', label: 'Duración (semestres)', type: 'number', min: 1 },
    ],
    nameOf: (r) => r.name,
    toForm: (r) => ({
      code: r?.code ?? '',
      name: r?.name ?? '',
      facultyId: r ? String(r.facultyId) : '',
      durationSemesters: r?.durationSemesters ?? null,
    }),
    toPayload: (raw) => ({
      code: text(raw, 'code'),
      name: text(raw, 'name'),
      facultyId: numberOrNull(raw, 'facultyId'),
      durationSemesters: numberOrNull(raw, 'durationSemesters'),
    }),
    deleteWarning: 'No se puede eliminar una carrera que tiene usuarios asociados.',
  });
}
