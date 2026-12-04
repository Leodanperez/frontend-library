import { DialogRef } from '@angular/cdk/dialog';
import { Component, DOCUMENT, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { LucideIconInput, LucideLogOut, LucideMoon, LucidePanelLeft, LucideSearch, LucideSun } from '@lucide/angular';
import { AuthStore } from '../../core/auth.store';
import { navFor } from '../../core/nav';
import { SidebarService } from '../../core/sidebar';
import { Theme } from '../../core/theme';
import { Icon } from './icon';

type CommandGroup = 'Páginas' | 'Acciones';

interface Command {
  id: string;
  group: CommandGroup;
  label: string;
  hint?: string;
  icon: string | LucideIconInput;
  run: () => void;
}

const normalize = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/** Paleta de comandos (Ctrl K): páginas del menú según el rol y acciones rápidas. */
@Component({
  imports: [Icon],
  selector: 'app-command-palette',
  template: `<div
    class="animate-scale-in overflow-hidden rounded-2xl border border-outline-variant bg-surface-container shadow-2xl"
  >
    <div class="flex items-center gap-3 border-b border-outline-variant px-4">
      <app-icon [name]="searchIcon" [size]="18" class="text-outline" />
      <input
        type="text"
        role="combobox"
        aria-expanded="true"
        aria-controls="cmd-list"
        aria-label="Buscar páginas y acciones"
        [attr.aria-activedescendant]="rows().length ? 'cmd-' + active() : null"
        placeholder="Buscar páginas y acciones…"
        autocomplete="off"
        spellcheck="false"
        [value]="query()"
        (input)="onInput($event)"
        (keydown.arrowdown)="move(1, $event)"
        (keydown.arrowup)="move(-1, $event)"
        (keydown.enter)="runActive($event)"
        class="h-14 flex-1 bg-transparent text-sm text-on-surface placeholder:text-outline focus:outline-none"
      />
      <span class="kbd">Esc</span>
    </div>
    <ul id="cmd-list" role="listbox" aria-label="Resultados" class="max-h-80 overflow-y-auto p-2">
      @for (row of rows(); track row.id; let i = $index) {
        @if (row.showHeading) {
          <li role="presentation" class="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-outline">
            {{ row.group }}
          </li>
        }
        <li
          role="option"
          [id]="'cmd-' + i"
          [attr.aria-selected]="i === active()"
          (click)="run(row)"
          (mousemove)="active.set(i)"
          class="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm"
          [class]="i === active() ? 'bg-surface-container-high text-on-surface' : 'text-on-surface-variant'"
        >
          <app-icon [name]="row.icon" [size]="18" [class]="i === active() ? 'text-primary-ink' : 'text-outline'" />
          <span class="flex-1 truncate">{{ row.label }}</span>
          @if (row.hint) {
            <span class="text-xs text-outline">{{ row.hint }}</span>
          }
        </li>
      } @empty {
        <li class="px-3 py-10 text-center text-sm text-on-surface-variant">Sin resultados para “{{ query() }}”</li>
      }
    </ul>
    <div
      class="flex items-center gap-4 border-t border-outline-variant bg-surface-container-low px-4 py-2 text-[11px] text-on-surface-variant"
    >
      <span><span class="kbd">↑</span> <span class="kbd">↓</span> navegar</span>
      <span><span class="kbd">Enter</span> abrir</span>
    </div>
  </div>`,
})
export class CommandPalette {
  private readonly ref = inject(DialogRef);
  private readonly router = inject(Router);
  private readonly theme = inject(Theme);
  private readonly sidebar = inject(SidebarService);
  private readonly auth = inject(AuthStore);
  private readonly doc = inject(DOCUMENT);

  protected readonly searchIcon = LucideSearch;
  protected readonly query = signal('');
  protected readonly active = signal(0);

  private readonly commands = computed<Command[]>(() => {
    const pages = navFor(this.auth.role()).flatMap((g) =>
      g.items.map(
        (item): Command => ({
          id: item.path,
          group: 'Páginas',
          label: item.label,
          hint: g.label || undefined,
          icon: item.icon,
          run: () => void this.router.navigateByUrl(item.path),
        }),
      ),
    );
    const dark = this.theme.isDark();
    const actions: Command[] = [
      {
        id: 'action-theme',
        group: 'Acciones',
        label: dark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro',
        icon: dark ? LucideSun : LucideMoon,
        run: () => this.theme.set(dark ? 'light' : 'dark'),
      },
      {
        id: 'action-sidebar',
        group: 'Acciones',
        label: 'Colapsar o expandir el menú lateral',
        icon: LucidePanelLeft,
        run: () => this.sidebar.toggle(),
      },
      {
        id: 'action-logout',
        group: 'Acciones',
        label: 'Cerrar sesión',
        icon: LucideLogOut,
        run: () => this.auth.logout(),
      },
    ];
    return [...pages, ...actions];
  });

  protected readonly rows = computed(() => {
    const q = normalize(this.query().trim());
    const list = this.commands().filter((c) => !q || normalize(`${c.label} ${c.hint ?? ''}`).includes(q));
    return list.map((c, i) => ({ ...c, showHeading: i === 0 || list[i - 1].group !== c.group }));
  });

  protected onInput(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
    this.active.set(0);
  }

  protected move(step: number, event: Event): void {
    event.preventDefault();
    const total = this.rows().length;
    if (!total) return;
    const next = (this.active() + step + total) % total;
    this.active.set(next);
    queueMicrotask(() => this.doc.getElementById(`cmd-${next}`)?.scrollIntoView({ block: 'nearest' }));
  }

  protected runActive(event: Event): void {
    event.preventDefault();
    const row = this.rows()[this.active()];
    if (row) this.run(row);
  }

  protected run(command: Command): void {
    this.ref.close();
    command.run();
  }
}
