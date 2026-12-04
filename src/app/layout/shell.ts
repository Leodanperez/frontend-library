import { httpResource } from '@angular/common/http';
import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AuthStore } from '../core/auth.store';
import { API_URL } from '../core/config';
import { ROLE_LABELS } from '../core/models';
import { navFor } from '../core/nav';
import { Icon } from '../shared/ui/icon';

/** Estructura común: barra lateral según el rol, cabecera con notificaciones y contenido. */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon],
  host: { '(document:keydown.escape)': 'menuOpen.set(false)', class: 'block' },
  template: `
    <a
      href="#main"
      class="sr-only z-[200] rounded-lg bg-white px-4 py-2 text-sm font-medium text-indigo-800 shadow focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      (click)="skipToContent($event)"
    >
      Saltar al contenido
    </a>

    <div class="min-h-dvh lg:grid lg:grid-cols-[17rem_1fr]">
      @if (menuOpen() && !desktop()) {
        <div class="fixed inset-0 z-30 bg-slate-900/50 lg:hidden" aria-hidden="true" (click)="menuOpen.set(false)"></div>
      }

      <aside
        class="fixed inset-y-0 left-0 z-40 flex w-72 -translate-x-full flex-col bg-slate-900 text-slate-200 transition-transform duration-200 lg:sticky lg:top-0 lg:z-10 lg:h-dvh lg:w-auto lg:translate-x-0"
        [class.translate-x-0]="menuOpen()"
        [attr.inert]="!desktop() && !menuOpen() ? '' : null"
        aria-label="Barra lateral"
      >
        <div class="flex items-center gap-3 px-5 py-5">
          <span class="grid size-10 place-items-center rounded-xl bg-indigo-600 text-white">
            <app-icon name="book" class="size-6" />
          </span>
          <div class="leading-tight">
            <p class="text-base font-semibold text-white">Biblioteca</p>
            <p class="text-xs text-slate-300">{{ roleLabel() }}</p>
          </div>
          <button
            type="button"
            class="btn btn-icon ml-auto text-slate-200 hover:bg-slate-800 lg:hidden"
            aria-label="Cerrar menú"
            (click)="menuOpen.set(false)"
          >
            <app-icon name="x" />
          </button>
        </div>

        <nav class="flex-1 overflow-y-auto px-3 pb-4" aria-label="Principal">
          @for (group of nav(); track group.label) {
            <div class="mt-4 first:mt-0">
              @if (group.label) {
                <p class="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-slate-400">{{ group.label }}</p>
              }
              <ul class="space-y-0.5">
                @for (item of group.items; track item.path) {
                  <li>
                    <a
                      [routerLink]="item.path"
                      routerLinkActive="bg-indigo-600 text-white"
                      ariaCurrentWhenActive="page"
                      class="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800"
                    >
                      <app-icon [name]="item.icon" />
                      <span class="flex-1">{{ item.label }}</span>
                      @if (item.path === '/notifications' && unread() > 0) {
                        <span class="rounded-full bg-red-600 px-2 py-0.5 text-xs font-semibold text-white">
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

        <div class="border-t border-slate-800 p-4">
          <div class="flex items-center gap-3">
            <span class="grid size-9 shrink-0 place-items-center rounded-full bg-slate-700 text-sm font-semibold text-white" aria-hidden="true">
              {{ auth.initials() }}
            </span>
            <div class="min-w-0 flex-1 leading-tight">
              <p class="truncate text-sm font-medium text-white">{{ auth.fullName() }}</p>
              <p class="truncate text-xs text-slate-300">{{ auth.user()?.email }}</p>
            </div>
            <button type="button" class="btn btn-icon text-slate-200 hover:bg-slate-800" aria-label="Cerrar sesión" (click)="auth.logout()">
              <app-icon name="logout" />
            </button>
          </div>
        </div>
      </aside>

      <div class="flex min-w-0 flex-col">
        <header class="sticky top-0 z-20 flex items-center gap-3 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur lg:px-8">
          <button
            type="button"
            class="btn btn-secondary btn-icon lg:hidden"
            aria-label="Abrir menú"
            [attr.aria-expanded]="menuOpen()"
            (click)="menuOpen.set(true)"
          >
            <app-icon name="menu" />
          </button>
          <div class="ml-auto flex items-center gap-2">
            <a routerLink="/notifications" class="btn btn-secondary btn-icon relative" [attr.aria-label]="bellLabel()">
              <app-icon name="bell" />
              @if (unread() > 0) {
                <span class="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-red-700 px-1 text-[11px] font-semibold text-white" aria-hidden="true">
                  {{ unread() > 99 ? '99+' : unread() }}
                </span>
              }
            </a>
          </div>
        </header>

        <main #main id="main" tabindex="-1" class="flex-1 px-4 py-6 outline-none lg:px-8 lg:py-8">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
})
export class Shell {
  protected readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly api = inject(API_URL);

  protected readonly menuOpen = signal(false);
  protected readonly nav = computed(() => navFor(this.auth.role()));
  protected readonly roleLabel = computed(() => (this.auth.role() ? ROLE_LABELS[this.auth.role()!] : ''));

  private readonly mq = this.document.defaultView?.matchMedia?.('(min-width: 1024px)');
  protected readonly desktop = signal(this.mq?.matches ?? true);

  private readonly unreadResource = httpResource<{ unread: number }>(() => ({
    url: `${this.api}/notifications/my/unread-count`,
  }));
  protected readonly unread = computed(() => this.unreadResource.value()?.unread ?? 0);
  protected readonly bellLabel = computed(() =>
    this.unread() > 0 ? `Notificaciones, ${this.unread()} sin leer` : 'Notificaciones',
  );

  private readonly mainEl = viewChild.required<ElementRef<HTMLElement>>('main');

  constructor() {
    const destroyRef = inject(DestroyRef);

    const onChange = (e: MediaQueryListEvent): void => this.desktop.set(e.matches);
    this.mq?.addEventListener('change', onChange);
    destroyRef.onDestroy(() => this.mq?.removeEventListener('change', onChange));

    // Refresca el contador al navegar y cada minuto.
    const sub = this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => {
      this.menuOpen.set(false);
      this.unreadResource.reload();
      // Lleva el foco al contenido para lectores de pantalla.
      this.mainEl().nativeElement.focus({ preventScroll: true });
    });
    const timer = setInterval(() => this.unreadResource.reload(), 60_000);
    destroyRef.onDestroy(() => {
      sub.unsubscribe();
      clearInterval(timer);
    });
  }

  protected skipToContent(event: Event): void {
    event.preventDefault();
    this.mainEl().nativeElement.focus();
  }
}
