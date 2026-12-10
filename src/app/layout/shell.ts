import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import {
  LucideChevronDown,
  LucideKeyRound,
  LucideLogOut,
  LucideMenu,
  LucideMoon,
  LucidePanelLeft,
  LucideSearch,
  LucideSun,
  LucideUserRound,
} from '@lucide/angular';
import { filter } from 'rxjs';
import { AuthStore } from '../core/auth.store';
import { BreadcrumbService } from '../core/breadcrumbs';
import { CommandPaletteService } from '../core/command-palette';
import { ROLE_LABELS } from '../core/models';
import { NotificationStream } from '../core/notification-stream';
import { navFor } from '../core/nav';
import { SidebarService } from '../core/sidebar';
import { Theme } from '../core/theme';
import { Breadcrumbs } from '../shared/ui/breadcrumbs';
import { Icon } from '../shared/ui/icon';
import { Tooltip } from '../shared/ui/tooltip';

/** Estructura común: barra lateral según el rol, cabecera con notificaciones y contenido. */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, Tooltip, Breadcrumbs],
  host: {
    class: 'block',
    '(document:keydown.escape)': 'closeAll()',
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.control.k)': 'onShortcut($event)',
    '(document:keydown.meta.k)': 'onShortcut($event)',
  },
  template: `
    <a
      href="#main"
      class="sr-only z-[200] rounded-lg bg-surface-container px-4 py-2 text-sm font-medium text-primary-ink shadow-card focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      (click)="skipToContent($event)"
    >
      Saltar al contenido
    </a>

    <div class="flex h-dvh overflow-hidden bg-surface text-on-surface">
      @if (sidebar.mobileOpen() && !desktop()) {
        <div
          class="animate-fade-in fixed inset-0 z-30 bg-black/50 backdrop-blur-sm lg:hidden"
          aria-hidden="true"
          (click)="sidebar.closeMobile()"
        ></div>
      }

      <aside
        [attr.data-collapsed]="sidebar.collapsed()"
        [class.-translate-x-full]="!sidebar.mobileOpen()"
        [attr.inert]="!desktop() && !sidebar.mobileOpen() ? '' : null"
        aria-label="Barra lateral"
        class="group/sb fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-outline-variant bg-surface-container transition-all duration-300 ease-in-out lg:static lg:translate-x-0 lg:data-[collapsed=true]:w-18"
      >
        <!-- Cabecera del sidebar -->
        <header class="flex h-16 shrink-0 items-center justify-between gap-2 px-4">
          <a routerLink="/" class="flex min-w-0 items-center gap-2.5 overflow-hidden lg:group-data-[collapsed=true]/sb:hidden">
            <span class="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-on-primary shadow-md shadow-primary/30">
              <app-icon name="book" [size]="20" />
            </span>
            <span class="min-w-0 leading-tight">
              <span class="block truncate text-[15px] font-semibold tracking-tight text-on-surface">Biblioteca</span>
              <span class="block truncate text-xs text-on-surface-variant">{{ roleLabel() }}</span>
            </span>
          </a>
          <button [appTooltip]="desktop() ? 'Colapsar menú lateral' : 'Cerrar menú'" appTooltipPosition="top"
            type="button"
            [attr.aria-label]="desktop() ? 'Colapsar menú lateral' : 'Cerrar menú'"
            (click)="sidebar.toggle()"
            class="btn-icon shrink-0 lg:group-data-[collapsed=true]/sb:hidden"
          >
            <app-icon [name]="icons.panel" [size]="20" />
          </button>
          <!-- Colapsado: el logo se convierte en botón de expandir al pasar el mouse -->
          <button
            type="button"
            aria-label="Expandir menú lateral"
            appTooltip="Expandir menú"
            [appTooltipEnabled]="tipsOn()"
            (click)="sidebar.toggle()"
            class="group/logo relative mx-auto hidden size-10 cursor-pointer place-items-center rounded-xl lg:group-data-[collapsed=true]/sb:grid"
          >
            <span class="absolute inset-0 grid place-items-center rounded-xl bg-primary text-on-primary transition group-hover/logo:opacity-0">
              <app-icon name="book" [size]="20" />
            </span>
            <span class="absolute inset-0 grid place-items-center rounded-xl bg-surface-container-high text-on-surface opacity-0 transition group-hover/logo:opacity-100">
              <app-icon [name]="icons.panel" [size]="20" />
            </span>
          </button>
        </header>

        <!-- Navegación -->
        <nav class="flex-1 overflow-y-auto overflow-x-hidden px-3 py-2" aria-label="Principal">
          @for (group of nav(); track group.label) {
            <div class="mb-3">
              @if (!$first) {
                <hr class="mb-3 hidden border-outline-variant lg:group-data-[collapsed=true]/sb:block" />
              }
              @if (group.label) {
                <p class="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-outline lg:group-data-[collapsed=true]/sb:hidden">
                  {{ group.label }}
                </p>
              }
              <ul class="space-y-1">
                @for (item of group.items; track item.path) {
                  <li>
                    <a
                      [routerLink]="item.path"
                      routerLinkActive="active"
                      ariaCurrentWhenActive="page"
                      [appTooltip]="item.label"
                      [appTooltipEnabled]="tipsOn()"
                      class="relative flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium text-on-surface-variant transition hover:bg-surface-container-high hover:text-on-surface lg:group-data-[collapsed=true]/sb:justify-center lg:group-data-[collapsed=true]/sb:px-0 [&.active]:bg-primary-container [&.active]:text-on-primary-container [&.active]:hover:bg-primary-container"
                    >
                      <app-icon [name]="item.icon" [size]="20" />
                      <span class="flex-1 whitespace-nowrap lg:group-data-[collapsed=true]/sb:sr-only">{{ item.label }}</span>
                      @if (item.path === '/notifications' && unread() > 0) {
                        <span
                          class="rounded-full bg-status-danger px-2 py-0.5 text-[11px] font-semibold text-white lg:group-data-[collapsed=true]/sb:absolute lg:group-data-[collapsed=true]/sb:right-1 lg:group-data-[collapsed=true]/sb:top-0.5 lg:group-data-[collapsed=true]/sb:px-1.5 lg:group-data-[collapsed=true]/sb:text-[10px]"
                        >
                          {{ unread() }}<span class="sr-only"> sin leer</span>
                        </span>
                      }
                    </a>
                  </li>
                }
              </ul>
            </div>
          }
        </nav>

        <!-- Pie del sidebar: usuario -->
        <footer class="shrink-0 border-t border-outline-variant p-3">
          <a
            routerLink="/profile"
            appTooltip="Mi perfil"
            [appTooltipEnabled]="tipsOn()"
            class="flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-surface-container-high lg:group-data-[collapsed=true]/sb:justify-center lg:group-data-[collapsed=true]/sb:p-1.5"
          >
            <span
              class="grid size-9 shrink-0 place-items-center rounded-full bg-primary-container text-sm font-bold text-on-primary-container"
              aria-hidden="true"
            >
              {{ auth.initials() }}
            </span>
            <span class="min-w-0 flex-1 lg:group-data-[collapsed=true]/sb:sr-only">
              <span class="block truncate text-sm font-semibold text-on-surface">{{ auth.fullName() }}</span>
              <span class="block truncate text-xs text-on-surface-variant">{{ auth.user()?.email }}</span>
            </span>
          </a>
          <button
            type="button"
            appTooltip="Cerrar sesión"
            [appTooltipEnabled]="tipsOn()"
            (click)="auth.logout()"
            class="mt-1 flex h-10 w-full cursor-pointer items-center gap-3 rounded-lg px-3 text-sm font-medium text-on-surface-variant transition-colors hover:bg-error-container hover:text-error lg:group-data-[collapsed=true]/sb:justify-center lg:group-data-[collapsed=true]/sb:px-0"
          >
            <app-icon [name]="icons.logout" [size]="20" />
            <span class="whitespace-nowrap lg:group-data-[collapsed=true]/sb:sr-only">Cerrar sesión</span>
          </button>
        </footer>
      </aside>

      <div class="flex min-w-0 flex-1 flex-col">
        <!-- Cabecera -->
        <header
          class="sticky top-0 z-20 flex h-16 shrink-0 items-center gap-3 border-b border-outline-variant bg-surface-container/80 px-4 backdrop-blur-md md:px-6"
        >
          <button appTooltip="Abrir menú" appTooltipPosition="top"
            type="button"
            class="btn-icon lg:hidden"
            aria-label="Abrir menú"
            [attr.aria-expanded]="sidebar.mobileOpen()"
            (click)="sidebar.openMobile()"
          >
            <app-icon [name]="icons.menu" [size]="20" />
          </button>

          <div class="min-w-0">
            <app-breadcrumbs />
            <p class="truncate text-base font-semibold leading-tight text-on-surface">{{ breadcrumbs.title() }}</p>
          </div>

          <button
            type="button"
            (click)="palette.open()"
            aria-label="Buscar páginas y acciones"
            class="hidden h-10 cursor-pointer items-center gap-3 rounded-xl border border-outline-variant bg-surface-container-low pl-3.5 pr-3 text-left text-sm text-outline transition-colors hover:border-outline hover:bg-surface-container md:ml-6 md:flex md:max-w-md md:flex-1"
          >
            <app-icon [name]="icons.search" [size]="16" />
            <span class="flex-1 truncate">Buscar páginas y acciones…</span>
            <kbd class="kbd">Ctrl K</kbd>
          </button>

          <div class="ml-auto flex items-center gap-1.5">
            <button appTooltip="Buscar" appTooltipPosition="top" type="button" aria-label="Buscar" (click)="palette.open()" class="btn-icon size-10 rounded-xl md:hidden">
              <app-icon [name]="icons.search" [size]="20" />
            </button>

            <!-- Notificaciones -->
            <a routerLink="/notifications" class="btn-icon relative size-10 rounded-xl" [attr.aria-label]="bellLabel()">
              <app-icon name="bell" [size]="20" />
              @if (unread() > 0) {
                <span
                  class="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-status-danger px-1 text-[10px] font-bold leading-none text-white ring-2 ring-surface-container"
                  aria-hidden="true"
                >
                  {{ unread() > 99 ? '99+' : unread() }}
                </span>
              }
            </a>

            <!-- Tema claro / oscuro -->
            <button
              type="button"
              [appTooltip]="theme.isDark() ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'"
              appTooltipPosition="bottom"
              (click)="theme.set(theme.isDark() ? 'light' : 'dark')"
              [attr.aria-label]="theme.isDark() ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'"
              class="btn-icon relative size-10 overflow-hidden rounded-xl"
            >
              <span
                class="absolute inset-0 grid place-items-center transition-all duration-300"
                [class.-rotate-90]="theme.isDark()"
                [class.scale-50]="theme.isDark()"
                [class.opacity-0]="theme.isDark()"
              >
                <app-icon [name]="icons.moon" [size]="19" />
              </span>
              <span
                class="absolute inset-0 grid place-items-center transition-all duration-300"
                [class.rotate-90]="!theme.isDark()"
                [class.scale-50]="!theme.isDark()"
                [class.opacity-0]="!theme.isDark()"
              >
                <app-icon [name]="icons.sun" [size]="19" />
              </span>
            </button>

            <div class="mx-1.5 hidden h-7 w-px bg-outline-variant sm:block" aria-hidden="true"></div>

            <!-- Perfil -->
            <div class="relative" data-menu>
              <button
                type="button"
                (click)="profileOpen.set(!profileOpen())"
                [attr.aria-expanded]="profileOpen()"
                aria-haspopup="menu"
                aria-label="Menú de usuario"
                class="flex cursor-pointer items-center gap-2.5 rounded-xl py-1 pl-1 pr-2 transition-colors hover:bg-surface-container-high"
              >
                <span class="relative">
                  <span
                    class="flex size-9 items-center justify-center rounded-xl bg-primary-container text-xs font-bold text-on-primary-container"
                    aria-hidden="true"
                  >
                    {{ auth.initials() }}
                  </span>
                  <span class="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full bg-status-active ring-2 ring-surface-container"></span>
                </span>
                <span class="hidden flex-col items-start leading-tight sm:flex">
                  <span class="text-sm font-semibold text-on-surface">{{ auth.fullName() }}</span>
                  <span class="text-xs text-on-surface-variant">{{ roleLabel() }}</span>
                </span>
                <app-icon
                  [name]="icons.chevron"
                  [size]="16"
                  class="hidden text-on-surface-variant transition-transform duration-200 sm:inline-flex"
                  [class.rotate-180]="profileOpen()"
                />
              </button>
              @if (profileOpen()) {
                <div role="menu" aria-label="Menú de usuario" class="menu-panel absolute right-0 top-full z-50 mt-2 w-64 origin-top-right">
                  <div class="border-b border-outline-variant px-4 py-3">
                    <p class="truncate text-sm font-semibold text-on-surface">{{ auth.fullName() }}</p>
                    <p class="truncate text-xs text-on-surface-variant">{{ auth.user()?.email }}</p>
                  </div>
                  <div class="py-1">
                    <a role="menuitem" routerLink="/profile" class="menu-item" (click)="profileOpen.set(false)">
                      <app-icon [name]="icons.profile" [size]="16" />
                      Mi perfil
                    </a>
                    <a role="menuitem" routerLink="/change-password" class="menu-item" (click)="profileOpen.set(false)">
                      <app-icon [name]="icons.key" [size]="16" />
                      Cambiar contraseña
                    </a>
                  </div>
                  <div class="border-t border-outline-variant py-1">
                    <button type="button" role="menuitem" (click)="logout()" class="menu-item text-status-danger">
                      <app-icon [name]="icons.logout" [size]="16" />
                      Cerrar sesión
                    </button>
                  </div>
                </div>
              }
            </div>
          </div>
        </header>

        <main #main id="main" tabindex="-1" class="flex-1 overflow-y-auto p-4 outline-none sm:p-6">
          <router-outlet />
        </main>

        <footer
          class="flex flex-col items-center justify-between gap-2 border-t border-outline-variant bg-surface-container px-4 py-3 text-xs text-on-surface-variant sm:flex-row sm:px-6"
        >
          <p>© {{ year }} Biblioteca universitaria. Todos los derechos reservados.</p>
          <p>Acceso exclusivo para la comunidad académica.</p>
        </footer>
      </div>
    </div>
  `,
})
export class Shell {
  protected readonly auth = inject(AuthStore);
  protected readonly sidebar = inject(SidebarService);
  protected readonly theme = inject(Theme);
  protected readonly palette = inject(CommandPaletteService);
  protected readonly breadcrumbs = inject(BreadcrumbService);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly stream = inject(NotificationStream);

  protected readonly year = new Date().getFullYear();
  protected readonly profileOpen = signal(false);
  protected readonly nav = computed(() => navFor(this.auth.role()));
  protected readonly roleLabel = computed(() => (this.auth.role() ? ROLE_LABELS[this.auth.role()!] : ''));

  protected readonly icons = {
    panel: LucidePanelLeft,
    menu: LucideMenu,
    search: LucideSearch,
    sun: LucideSun,
    moon: LucideMoon,
    chevron: LucideChevronDown,
    profile: LucideUserRound,
    key: LucideKeyRound,
    logout: LucideLogOut,
  };

  private readonly mq = this.document.defaultView?.matchMedia?.('(min-width: 1024px)');
  protected readonly desktop = signal(this.mq?.matches ?? true);
  /** Tooltips solo con el menú colapsado en escritorio. */
  protected readonly tipsOn = computed(() => this.sidebar.collapsed() && this.desktop());

  /** Notificaciones sin leer, actualizadas en tiempo real. */
  protected readonly unread = this.stream.unread;
  protected readonly bellLabel = computed(() =>
    this.unread() > 0 ? `Notificaciones, ${this.unread()} sin leer` : 'Notificaciones',
  );

  private readonly mainEl = viewChild.required<ElementRef<HTMLElement>>('main');

  constructor() {
    const destroyRef = inject(DestroyRef);

    const onChange = (e: MediaQueryListEvent): void => this.desktop.set(e.matches);
    this.mq?.addEventListener('change', onChange);
    destroyRef.onDestroy(() => this.mq?.removeEventListener('change', onChange));

    // Notificaciones en tiempo real mientras el usuario esté dentro de la aplicación.
    this.stream.connect();
    destroyRef.onDestroy(() => this.stream.disconnect());

    const sub = this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => {
      this.sidebar.closeMobile();
      this.profileOpen.set(false);
      // Lleva el foco al contenido para lectores de pantalla.
      this.mainEl().nativeElement.focus({ preventScroll: true });
    });
    destroyRef.onDestroy(() => sub.unsubscribe());
  }

  protected closeAll(): void {
    this.sidebar.closeMobile();
    this.profileOpen.set(false);
  }

  protected logout(): void {
    this.profileOpen.set(false);
    this.auth.logout();
  }

  protected onShortcut(event: Event): void {
    event.preventDefault();
    this.profileOpen.set(false);
    this.palette.toggle();
  }

  protected onDocumentClick(event: MouseEvent): void {
    const target = event.target;
    if (!(target instanceof Element) || !target.closest('[data-menu]')) this.profileOpen.set(false);
  }

  protected skipToContent(event: Event): void {
    event.preventDefault();
    this.mainEl().nativeElement.focus();
  }
}
