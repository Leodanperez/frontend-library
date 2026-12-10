import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import { Lookups } from './core/lookups';
import { authGuard, guestGuard, homeRedirect, roleGuard } from './core/guards';
import { MEMBER_ROLES, STAFF_ROLES } from './core/models';

const staff = roleGuard(...STAFF_ROLES);
const member = roleGuard(...MEMBER_ROLES);

/** Mantenimientos con la pantalla CRUD genérica; cada uno aporta su configuración por `data.config`. */
const crud = () => import('./shared/crud/crud-page').then((m) => m.CrudPage);

export const routes: Routes = [
    {
        path: 'login',
        title: 'Iniciar sesión',
        canActivate: [guestGuard],
        loadComponent: () => import('@features/auth/login').then((m) => m.Login),
    },
    {
        path: 'change-password',
        title: 'Cambiar contraseña',
        canActivate: [authGuard],
        loadComponent: () => import('@features/auth/change-password-page').then((m) => m.ChangePasswordPage),
    },
    {
        path: '',
        canActivate: [authGuard],
        loadComponent: () => import('@layout/shell').then((m) => m.Shell),
        children: [
            { path: '', pathMatch: 'full', canActivate: [homeRedirect], children: [] },

            // ---- Personal de biblioteca (ADMIN y LIBRARIAN)
            {
                path: 'dashboard',
                title: 'Panel',
                canActivate: [staff],
                loadComponent: () => import('@features/dashboard/dashboard-page').then((m) => m.DashboardPage),
            },
            {
                path: 'loans',
                title: 'Préstamos',
                canActivate: [staff],
                loadComponent: () => import('@features/loans/staff-loans-page').then((m) => m.StaffLoansPage),
            },
            {
                path: 'reservations',
                title: 'Reservas',
                canActivate: [staff],
                loadComponent: () => import('@features/reservations/staff-reservations-page').then((m) => m.StaffReservationsPage),
            },
            {
                path: 'fines',
                title: 'Multas',
                canActivate: [staff],
                loadComponent: () => import('@features/fines/staff-fines-page').then((m) => m.StaffFinesPage),
            },
            {
                path: 'books',
                title: 'Libros',
                canActivate: [staff],
                loadComponent: () => import('@features/books/books-page').then((m) => m.BooksPage),
            },
            {
                path: 'book-copies',
                title: 'Ejemplares',
                canActivate: [staff],
                loadComponent: () => import('@features/books/copies-page').then((m) => m.CopiesPage),
            },
            {
                path: 'authors',
                title: 'Autores',
                canActivate: [staff],
                loadComponent: crud,
                resolve: { config: () => import('@features/catalogs/crud-configs').then((m) => m.authorsConfig) },
            },
            {
                path: 'publishers',
                title: 'Editoriales',
                canActivate: [staff],
                loadComponent: crud,
                resolve: { config: () => import('@features/catalogs/crud-configs').then((m) => m.publishersConfig) },
            },
            {
                path: 'categories',
                title: 'Categorías',
                canActivate: [staff],
                loadComponent: crud,
                resolve: { config: () => import('@features/catalogs/crud-configs').then((m) => m.categoriesConfig) },
            },
            {
                path: 'locations',
                title: 'Ubicaciones',
                canActivate: [staff],
                loadComponent: crud,
                resolve: { config: () => import('@features/catalogs/crud-configs').then((m) => m.locationsConfig) },
            },
            {
                path: 'users',
                title: 'Usuarios',
                canActivate: [staff],
                loadComponent: () => import('@features/users/users-page').then((m) => m.UsersPage),
            },
            {
                path: 'faculties',
                title: 'Facultades',
                canActivate: [staff],
                loadComponent: crud,
                resolve: { config: () => import('@features/catalogs/crud-configs').then((m) => m.facultiesConfig) },
            },
            {
                path: 'careers',
                title: 'Carreras',
                canActivate: [staff],
                loadComponent: crud,
                resolve: {
                    config: async () => {
                        const lookups = inject(Lookups);
                        return (await import('@features/catalogs/crud-configs')).careersConfig(lookups);
                    },
                },
            },
            {
                path: 'exams',
                title: 'Exámenes',
                canActivate: [staff],
                loadComponent: crud,
                resolve: { config: () => import('@features/catalogs/crud-configs').then((m) => m.examsConfig) },
            },
            {
                path: 'loan-policies',
                title: 'Políticas de préstamo',
                canActivate: [staff],
                loadComponent: () => import('@features/policies/policies-page').then((m) => m.PoliciesPage),
            },
            {
                path: 'reports',
                title: 'Reportes',
                canActivate: [staff],
                loadComponent: () => import('@features/reports/reports-page').then((m) => m.ReportsPage),
            },
            {
                path: 'audit',
                title: 'Auditoría',
                canActivate: [roleGuard('ADMIN')],
                loadComponent: () => import('@features/audit/audit-page').then((m) => m.AuditPage),
            },

            // ---- Comunidad (STUDENT, TEACHER, STAFF)
            {
                path: 'home',
                title: 'Inicio',
                canActivate: [member],
                loadComponent: () => import('@features/member/member-home-page').then((m) => m.MemberHomePage),
            },
            {
                path: 'catalog',
                title: 'Catálogo',
                canActivate: [member],
                loadComponent: () => import('@features/catalog/catalog-page').then((m) => m.CatalogPage),
            },
            {
                path: 'my/loans',
                title: 'Mis préstamos',
                canActivate: [member],
                loadComponent: () => import('@features/member/my-loans-page').then((m) => m.MyLoansPage),
            },
            {
                path: 'my/reservations',
                title: 'Mis reservas',
                canActivate: [member],
                loadComponent: () => import('@features/member/my-reservations-page').then((m) => m.MyReservationsPage),
            },
            {
                path: 'my/fines',
                title: 'Mis multas',
                canActivate: [member],
                loadComponent: () => import('@features/member/my-fines-page').then((m) => m.MyFinesPage),
            },

            // ---- Todos los roles
            {
                path: 'notifications',
                title: 'Notificaciones',
                loadComponent: () => import('@features/notifications/notifications-page').then((m) => m.NotificationsPage),
            },
            {
                path: 'profile',
                title: 'Mi perfil',
                loadComponent: () => import('@features/profile/profile-page').then((m) => m.ProfilePage),
            },
        ],
    },
    { path: '**', redirectTo: '' },
];
