import { Component, ElementRef, computed, input, model, output, signal, viewChild } from '@angular/core';
import type { FormValueControl } from '@angular/forms/signals';
import { Option } from '../../core/models';
import { Icon } from './icon';
import { Tooltip } from './tooltip';

let nextId = 0;

/**
 * Selector con búsqueda en servidor (patrón ARIA "combobox" con lista).
 * Funciona como control de Signal Forms: `<app-combobox [formField]="f.user" [search]="searchUsers" />`.
 */
@Component({
  selector: 'app-combobox',
  imports: [Icon, Tooltip],
  host: { class: 'relative block' },
  template: `
    <input
      #input
      type="text"
      role="combobox"
      autocomplete="off"
      class="input pr-16"
      aria-autocomplete="list"
      [id]="inputId()"
      [placeholder]="placeholder()"
      [disabled]="disabled()"
      [value]="text()"
      [attr.aria-expanded]="open()"
      [attr.aria-controls]="listId"
      [attr.aria-activedescendant]="activeId()"
      [attr.aria-invalid]="invalid() ? 'true' : null"
      [attr.aria-describedby]="invalid() ? inputId() + '-error' : null"
      (input)="onInput($event)"
      (keydown)="onKeydown($event)"
      (focus)="openList()"
      (blur)="onBlur()"
    />
    @if (value() && !disabled()) {
      <button appTooltip="Quitar selección" appTooltipPosition="top"
        type="button"
        class="btn btn-ghost btn-icon absolute right-8 top-1/2 -translate-y-1/2 p-1"
        aria-label="Quitar selección"
        (click)="clear()"
      >
        <app-icon name="x" class="size-4" />
      </button>
    }
    <app-icon name="search" class="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-on-surface-variant" />

    @if (open()) {
      <ul
        role="listbox"
        class="absolute z-30 mt-2 max-h-72 w-full space-y-0.5 overflow-auto rounded-2xl border border-outline-variant/60 bg-surface-container p-2 shadow-xl"
        [id]="listId"
        [attr.aria-label]="'Resultados'"
      >
        @for (o of options(); track o.id; let i = $index) {
          <li
            role="option"
            class="cursor-pointer rounded-xl px-3 py-2.5 text-sm font-medium text-on-surface transition-colors hover:bg-surface-container-high"
            [id]="listId + '-' + i"
            [class.bg-primary-fixed]="i === active()"
            [attr.aria-selected]="o.id === value()?.id"
            (mousedown)="$event.preventDefault()"
            (click)="choose(o)"
          >
            {{ o.label }}
          </li>
        } @empty {
          <li role="presentation" class="px-3 py-8 text-center text-sm text-on-surface-variant">
            {{ loading() ? 'Buscando…' : 'Sin resultados' }}
          </li>
        }
      </ul>
    }
  `,
})
export class Combobox implements FormValueControl<Option | null> {
  readonly value = model<Option | null>(null);
  readonly disabled = input(false);
  readonly invalid = input(false);
  readonly touch = output<void>();
  /** Se emite al elegir una opción (útil con clearOnSelect). */
  readonly selected = output<Option>();
  /** Tras elegir, vacía el campo: para listas de varios elementos (chips). */
  readonly clearOnSelect = input(false);

  readonly inputId = input.required<string>();
  readonly placeholder = input('Escribe para buscar…');
  /** Consulta al servidor; recibe el texto escrito (puede ser vacío) y devuelve opciones. */
  readonly search = input.required<(query: string) => Promise<Option[]>>();

  protected readonly listId = `combobox-list-${nextId++}`;
  protected readonly open = signal(false);
  protected readonly loading = signal(false);
  protected readonly options = signal<Option[]>([]);
  protected readonly active = signal(-1);
  protected readonly query = signal<string | null>(null);
  protected readonly text = computed(() => this.query() ?? this.value()?.label ?? '');
  protected readonly activeId = computed(() =>
    this.open() && this.active() >= 0 ? `${this.listId}-${this.active()}` : null,
  );

  private readonly inputEl = viewChild.required<ElementRef<HTMLInputElement>>('input');
  private timer: ReturnType<typeof setTimeout> | undefined;
  private requestSeq = 0;

  focus(options?: FocusOptions): void {
    this.inputEl().nativeElement.focus(options);
  }

  protected openList(): void {
    this.open.set(true);
    void this.runSearch(this.query() ?? '');
  }

  protected onInput(event: Event): void {
    const text = (event.target as HTMLInputElement).value;
    this.query.set(text);
    this.open.set(true);
    if (this.value()) this.value.set(null);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.runSearch(text), 250);
  }

  protected onBlur(): void {
    this.open.set(false);
    this.query.set(null);
    this.touch.emit();
  }

  protected clear(): void {
    this.value.set(null);
    this.query.set(null);
    this.focus();
  }

  protected choose(option: Option): void {
    this.value.set(this.clearOnSelect() ? null : option);
    this.selected.emit(option);
    this.query.set(null);
    this.open.set(false);
  }

  protected onKeydown(event: KeyboardEvent): void {
    const count = this.options().length;
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        if (!this.open()) this.openList();
        else this.active.set(count ? (this.active() + 1) % count : -1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        if (count) this.active.set(this.active() <= 0 ? count - 1 : this.active() - 1);
        break;
      case 'Enter':
        if (this.open() && this.active() >= 0) {
          event.preventDefault();
          this.choose(this.options()[this.active()]);
        }
        break;
      case 'Escape':
        if (this.open()) {
          event.stopPropagation();
          this.open.set(false);
        }
        break;
    }
  }

  private async runSearch(text: string): Promise<void> {
    const seq = ++this.requestSeq;
    this.loading.set(true);
    try {
      const results = await this.search()(text);
      if (seq !== this.requestSeq) return;
      this.options.set(results);
      this.active.set(results.length ? 0 : -1);
    } catch {
      if (seq === this.requestSeq) this.options.set([]);
    } finally {
      if (seq === this.requestSeq) this.loading.set(false);
    }
  }
}
