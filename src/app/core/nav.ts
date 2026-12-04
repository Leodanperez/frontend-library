import { MEMBER_ROLES, ROLE_LABELS, Role, STAFF_ROLES } from './models';

export interface NavItem {
  label: string;
  path: string;
  icon: string;
  roles: Role[];
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

const ALL_ROLES = Object.keys(ROLE_LABELS) as Role[];

export const NAV_GROUPS: NavGroup[] = [
  {
    label: '',
    items: [
      { label: 'Panel', path: '/dashboard', icon: 'chart', roles: STAFF_ROLES },
      { label: 'Inicio', path: '/home', icon: 'home', roles: MEMBER_ROLES },
    ],
  },
  {
    label: 'Mi biblioteca',
    items: [
      { label: 'Catálogo', path: '/catalog', icon: 'book', roles: MEMBER_ROLES },
      { label: 'Mis préstamos', path: '/my/loans', icon: 'swap', roles: MEMBER_ROLES },
      { label: 'Mis reservas', path: '/my/reservations', icon: 'bookmark', roles: MEMBER_ROLES },
      { label: 'Mis multas', path: '/my/fines', icon: 'cash', roles: MEMBER_ROLES },
    ],
  },
  {
    label: 'Operaciones',
    items: [
      { label: 'Préstamos', path: '/loans', icon: 'swap', roles: STAFF_ROLES },
      { label: 'Reservas', path: '/reservations', icon: 'bookmark', roles: STAFF_ROLES },
      { label: 'Multas', path: '/fines', icon: 'cash', roles: STAFF_ROLES },
    ],
  },
  {
    label: 'Catálogo',
    items: [
      { label: 'Libros', path: '/books', icon: 'book', roles: STAFF_ROLES },
      { label: 'Ejemplares', path: '/book-copies', icon: 'layers', roles: STAFF_ROLES },
      { label: 'Autores', path: '/authors', icon: 'pen', roles: STAFF_ROLES },
      { label: 'Editoriales', path: '/publishers', icon: 'building', roles: STAFF_ROLES },
      { label: 'Categorías', path: '/categories', icon: 'tag', roles: STAFF_ROLES },
      { label: 'Ubicaciones', path: '/locations', icon: 'pin', roles: STAFF_ROLES },
    ],
  },
  {
    label: 'Comunidad académica',
    items: [
      { label: 'Usuarios', path: '/users', icon: 'users', roles: STAFF_ROLES },
      { label: 'Facultades', path: '/faculties', icon: 'cap', roles: STAFF_ROLES },
      { label: 'Carreras', path: '/careers', icon: 'cap', roles: STAFF_ROLES },
      { label: 'Exámenes', path: '/exams', icon: 'calendar', roles: STAFF_ROLES },
    ],
  },
  {
    label: 'Administración',
    items: [
      { label: 'Políticas de préstamo', path: '/loan-policies', icon: 'sliders', roles: STAFF_ROLES },
      { label: 'Reportes', path: '/reports', icon: 'chart', roles: STAFF_ROLES },
      { label: 'Auditoría', path: '/audit', icon: 'shield', roles: ['ADMIN'] },
    ],
  },
  {
    label: 'Cuenta',
    items: [
      { label: 'Notificaciones', path: '/notifications', icon: 'bell', roles: ALL_ROLES },
      { label: 'Mi perfil', path: '/profile', icon: 'user', roles: ALL_ROLES },
    ],
  },
];

/** Menú visible para un rol: grupos sin ítems se omiten. */
export function navFor(role: Role | null): NavGroup[] {
  if (!role) return [];
  return NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => i.roles.includes(role)) })).filter(
    (g) => g.items.length > 0,
  );
}
