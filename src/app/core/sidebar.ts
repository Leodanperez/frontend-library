import { DOCUMENT, inject, Service, signal } from '@angular/core';

const STORAGE_KEY = 'sidebar-collapsed';

@Service()
export class SidebarService {
  private readonly doc = inject(DOCUMENT);

  /** Colapsado (solo aplica en escritorio) */
  readonly collapsed = signal(this.read());
  /** Drawer abierto (solo aplica en móvil) */
  readonly mobileOpen = signal(false);

  /** Botón del sidebar: en escritorio colapsa/expande, en móvil cierra el drawer */
  toggle(): void {
    if (this.isDesktop()) {
      this.collapsed.update((v) => !v);
      try {
        localStorage.setItem(STORAGE_KEY, String(this.collapsed()));
      } catch {}
    } else {
      this.closeMobile();
    }
  }

  openMobile(): void {
    this.mobileOpen.set(true);
  }

  closeMobile(): void {
    this.mobileOpen.set(false);
  }

  private isDesktop(): boolean {
    return this.doc.defaultView?.matchMedia?.('(min-width: 1024px)')?.matches ?? true;
  }

  private read(): boolean {
    try {
      return localStorage.getItem(STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  }
}
