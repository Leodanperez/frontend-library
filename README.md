# Frontend de la biblioteca

Aplicación Angular 22 (componentes standalone, señales, Signal Forms y `httpResource`) con Tailwind CSS 4.
Consume la API de `backend-library` y adapta el menú y las pantallas al rol del usuario.

## Puesta en marcha

```bash
npm install
npm start          # http://localhost:4200
```

El backend debe estar en `http://localhost:8080` (ver `src/app/core/config.ts`). El frontend se sirve desde
`localhost` para que las cookies de sesión del backend (JWT httpOnly, `SameSite=Lax`) viajen en cada llamada.
Si cambias el puerto o el host del backend, ajusta `API_URL` y `app.cors.allowed-origins` en el backend.

```bash
npm test           # pruebas unitarias, de integración y de accesibilidad (Vitest + axe-core)
npm run build      # compilación de producción en dist/
```

## Roles y menú

| Rol | Entra a |
|-----|---------|
| `ADMIN` | Todo, incluida la auditoría y el mantenimiento de usuarios, facultades y carreras |
| `LIBRARIAN` | Panel, préstamos, reservas, multas, catálogo, ejemplares, reportes. Usuarios, facultades y carreras en solo lectura; edita las políticas de préstamo |
| `STUDENT`, `TEACHER`, `STAFF` | Inicio, catálogo, mis préstamos, mis reservas, mis multas |
| Todos | Notificaciones y perfil (cambio de contraseña) |

El menú lateral sale de `src/app/core/nav.ts` y las rutas se protegen en `src/app/app.routes.ts`
con `authGuard` y `roleGuard`. El backend vuelve a validar cada permiso.

## Flujo de sesión

1. `POST /auth/login` deja las cookies `access_token` y `refresh_token`. El perfil se obtiene de `GET /auth/me`.
2. Ante un `401` el interceptor (`core/interceptors.ts`) renueva el token una vez y repite la petición.
   Si falla, vuelve al login.
3. Si el usuario debe cambiar su contraseña (cuenta nueva o reseteada), todas las rutas lo llevan a `/change-password`.

## Estructura

```
src/app/
  core/        sesión (AuthStore), interceptor, guards, menú, modelos, servicios de API
  layout/      estructura con barra lateral y cabecera
  shared/
    ui/        modal (<dialog>), confirmación, avisos, paginación, combobox, gráficos, campos
    crud/      pantalla de mantenimiento genérica (categorías, autores, editoriales, ubicaciones,
               facultades, carreras, exámenes) configurada con `defineCrud`
  features/    una carpeta por módulo (libros, préstamos, multas, reservas, usuarios, reportes, ...)
```

Para agregar otro catálogo simple basta con una configuración en `features/catalogs/crud-configs.ts`
y una ruta con `loadComponent: crud` y `resolve: { config }`.

## Decisiones de diseño

- **Diálogos** sobre el elemento nativo `<dialog>`: el navegador gestiona el foco, Escape y el fondo inerte.
  Al cerrar, el foco vuelve al botón que lo abrió.
- **Listados** con `httpResource`: cambian los filtros (señales) y se vuelve a consultar solos.
- **Formularios** con Signal Forms. El selector con búsqueda (`app-combobox`) es un control personalizado
  del patrón ARIA *combobox*. Solo el CRUD genérico usa Reactive Forms, porque sus campos se definen por configuración.
- **Accesibilidad**: etiquetas enlazadas, errores con `role="alert"`, tablas con `caption` y `scope`,
  paginación y pestañas con `aria-current`/`aria-selected`, enlace «Saltar al contenido» y foco al cambiar de ruta.
  Las pruebas ejecutan axe-core sobre las vistas principales. El contraste de color no se puede medir en jsdom
  y se cuida por diseño (texto `slate-700` o más oscuro sobre fondos claros).
- **Moneda**: los importes se muestran en soles (`S/`). Se cambia en `shared/pipes.ts`.
