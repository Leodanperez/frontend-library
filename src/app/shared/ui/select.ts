import { Component, computed, effect, input, model, output, signal } from '@angular/core';
import { FormValueControl } from '@angular/forms/signals';
import {
  LucideChevronDown,
  LucideSearch,
  LucideCheck,
  LucideX,
  LucideListChecks,
  LucideEraser,
  LucideInbox,
  LucideCheckCheck,
} from '@lucide/angular';
import { Icon } from './icon';
import { Tooltip } from './tooltip';

export interface SelectOption {
  [key: string]: any;
}

@Component({
  imports: [Icon, Tooltip],
  selector: 'app-select',
  template: `
    <div class="w-full">
      <!-- Label -->
      @if (label()) {
        <label class="label mb-1.5 block">
          {{ label() }}
        </label>
      }

      <div class="relative">
        <!-- Trigger -->
        <button
          type="button"
          class="input group flex w-full items-center justify-between gap-3 text-left
             transition-all duration-200
             hover:border-primary/50
             focus-visible:border-primary focus-visible:ring-2
             focus-visible:ring-primary/15
             disabled:cursor-not-allowed disabled:opacity-50"
          [class.input-invalid]="touched() && invalid()"
          [attr.aria-invalid]="touched() && invalid() ? true : null"
          [disabled]="disabled()"
          [attr.aria-expanded]="open()"
          aria-haspopup="listbox"
          (click)="toggleOpen()"
        >
          <span
            class="min-w-0 flex-1 truncate"
            [class.text-on-surface-variant]="!selected().length"
          >
            {{ summary() }}
          </span>

          <app-icon
            [name]="icons.down"
            class="size-4 text-on-surface-variant transition-transform duration-200"
            [class.rotate-180]="open()"
          />
        </button>

        <!-- Dropdown -->
        @if (open()) {
          <div
            class="absolute z-30 mt-2 w-full overflow-hidden
               rounded-2xl border border-outline-variant/60
               bg-surface-container shadow-xl"
          >
            <!-- Search -->
            @if (searchable()) {
              <div class="border-b border-outline-variant/50 p-3">
                <div class="relative">
                  <app-icon
                    [name]="icons.search"
                    class="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-on-surface-variant"
                  />

                  <input
                    type="search"
                    class="input w-full pl-9 pr-3"
                    [placeholder]="searchPlaceholder()"
                    [value]="query()"
                    (input)="query.set($any($event.target).value)"
                    autocomplete="off"
                  />
                </div>

                <!-- Toolbar -->
                <div class="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <span class="text-xs font-medium text-on-surface-variant">
                    {{ filteredOptions().length }}
                    {{ filteredOptions().length === 1 ? 'opción' : 'opciones' }}
                  </span>

                  @if (multiple()) {
                    <div class="flex items-center gap-1">
                      @if (showSelectAll()) {
                        <button
                          type="button"
                          class="inline-flex items-center gap-1.5 rounded-lg
                             px-2.5 py-1.5 text-xs font-medium text-primary
                             transition-colors hover:bg-primary-fixed"
                          (click)="selectVisible()"
                        >
                          <app-icon [name]="icons.listCheck" [size]="14" />
                          Seleccionar visibles
                        </button>
                      }

                      @if (clearable()) {
                        <button
                          type="button"
                          class="inline-flex items-center gap-1.5 rounded-lg
                             px-2.5 py-1.5 text-xs font-medium
                             text-on-surface-variant transition-colors
                             hover:bg-surface-container-high"
                          (click)="clear()"
                        >
                          <app-icon [name]="icons.eraser" [size]="14" />
                          Limpiar
                        </button>
                      }
                    </div>
                  }
                </div>
              </div>
            }

            <!-- Options -->
            <ul
              class="max-h-72 space-y-0.5 overflow-y-auto p-2"
              role="listbox"
              [attr.aria-multiselectable]="multiple()"
            >
              @for (option of filteredOptions(); track option[valueKey()]) {
                <li role="option" [attr.aria-selected]="isSelected(option)">
                  <button
                    type="button"
                    class="flex w-full items-center gap-3 rounded-xl
                       px-3 py-2.5 text-left transition-colors
                       hover:bg-surface-container-high"
                    [class.bg-primary-fixed]="isSelected(option)"
                    (click)="toggle(option)"
                  >
                    <!-- Checkbox -->
                    @if (multiple()) {
                      <span
                        class="grid size-4 shrink-0 place-items-center
                           rounded border transition-all"
                        [class.border-primary]="isSelected(option)"
                        [class.bg-primary]="isSelected(option)"
                        [class.border-outline]="!isSelected(option)"
                      >
                        @if (isSelected(option)) {
                          <app-icon [name]="icons.check2" class="text-white" [size]="12" />
                        }
                      </span>
                    }

                    <!-- Content -->
                    <span class="min-w-0 flex-1">
                      <span class="block truncate text-sm font-medium text-on-surface">
                        {{ getLabel(option) }}
                      </span>

                      @if (descriptionKey() && getDescription(option)) {
                        <span class="mt-0.5 block truncate text-xs text-on-surface-variant">
                          {{ getDescription(option) }}
                        </span>
                      }
                    </span>

                    <!-- Selected indicator -->
                    @if (!multiple() && isSelected(option)) {
                      <app-icon [name]="icons.check" class="shrink-0 text-primary" [size]="16" />
                    }
                  </button>
                </li>
              } @empty {
                <li class="flex flex-col items-center justify-center gap-2 px-3 py-8 text-center">
                  <span
                    class="grid size-10 place-items-center rounded-full bg-surface-container-high"
                  >
                    <app-icon [name]="icons.inbox" class="text-on-surface-variant" [size]="20" />
                  </span>

                  <span class="text-sm font-medium text-on-surface">
                    {{ emptyMessage() }}
                  </span>

                  <span class="text-xs text-on-surface-variant">
                    Intenta con otro término de búsqueda.
                  </span>
                </li>
              }
            </ul>
          </div>
        }
      </div>

      <!-- Selected chips -->
      @if (multiple() && showChips() && selectedOptions().length) {
        <ul class="mt-3 flex flex-wrap gap-2" aria-label="Elementos seleccionados">
          @for (option of selectedOptions(); track option[valueKey()]) {
            <li
              class="inline-flex max-w-full items-center gap-1.5
                 rounded-full border border-primary/20
                 bg-primary-fixed py-1 pl-3 pr-1
                 text-xs font-medium text-primary"
            >
              <span class="truncate">
                {{ getLabel(option) }}
              </span>

              <button [appTooltip]="'Quitar ' + getLabel(option)" appTooltipPosition="top"
                type="button"
                class="grid size-5 shrink-0 place-items-center rounded-full
                   transition-colors hover:bg-primary/15
                   focus-visible:outline-none
                   focus-visible:ring-2 focus-visible:ring-primary"
                [attr.aria-label]="'Quitar ' + getLabel(option)"
                [disabled]="disabled()"
                (click)="remove(option[valueKey()])"
              >
                <app-icon [name]="icons.cancel" [size]="14" />
              </button>
            </li>
          }
        </ul>
      }
    </div>
  `,
})
export class Select implements FormValueControl<any> {
  protected readonly icons = {
    down: LucideChevronDown,
    search: LucideSearch,
    check2: LucideCheck,
    listCheck: LucideListChecks,
    eraser: LucideEraser,
    inbox: LucideInbox,
    cancel: LucideX,
    check: LucideCheckCheck,
  };

  // Configuración
  label = input('Seleccionar');
  placeholder = input('Selecciona una opción');
  searchPlaceholder = input('Buscar...');
  emptyMessage = input('No se encontraron resultados');

  options = input<SelectOption[]>([]);

  valueKey = input('value');
  labelKey = input('label');
  descriptionKey = input<string | null>(null);

  multiple = input(false);
  searchable = input(true);
  clearable = input(true);
  showSelectAll = input(true);
  showChips = input(true);

  // FormValueControl: FormField empuja estos estados desde el FieldState
  touched = input(false);
  invalid = input(false);
  disabled = input(false);

  // FormValueControl: valor del campo (bidireccional)
  readonly value = model<any>(null);

  // FormValueControl: FormField escucha este output para marcar touched
  readonly touch = output<void>();

  // Estado interno
  open = signal(false);
  query = signal('');

  selected = signal<any[]>([]);

  constructor() {
    // Sincroniza el model() de FormSignals → selected interno
    effect(() => {
      const v = this.value();
      if (this.multiple()) {
        this.selected.set(Array.isArray(v) ? v : v == null ? [] : [v]);
      } else {
        this.selected.set(v == null || v === '' ? [] : [v]);
      }
    });
  }

  // Filtrar opciones
  filteredOptions = computed(() => {
    const search = this.query().trim().toLowerCase();

    if (!search) {
      return this.options();
    }

    return this.options().filter((option) => {
      const label = String(option[this.labelKey()] ?? '');
      const description = this.descriptionKey() ? String(option[this.descriptionKey()!] ?? '') : '';

      return `${label} ${description}`.toLowerCase().includes(search);
    });
  });

  selectedOptions = computed(() => {
    const values = this.selected();

    return this.options().filter((option) => values.includes(option[this.valueKey()]));
  });

  summary = computed(() => {
    const items = this.selectedOptions();

    if (!items.length) {
      return this.placeholder();
    }

    if (!this.multiple()) {
      return this.getLabel(items[0]);
    }

    return `${items.length} seleccionados`;
  });

  getLabel(option: SelectOption): string {
    return String(option[this.labelKey()] ?? '');
  }

  getDescription(option: SelectOption): string {
    if (!this.descriptionKey()) return '';

    return String(option[this.descriptionKey()!] ?? '');
  }

  isSelected(option: SelectOption): boolean {
    return this.selected().includes(option[this.valueKey()]);
  }

  toggle(option: SelectOption): void {
    if (this.disabled()) return;

    const val = option[this.valueKey()];

    if (this.multiple()) {
      const current = this.selected();
      const next = current.includes(val)
        ? current.filter((item) => item !== val)
        : [...current, val];
      this.selected.set(next);
      this.value.set(next);
      return;
    }

    this.selected.set([val]);
    this.value.set(val);
    this.close();
  }

  selectVisible(): void {
    if (this.disabled()) return;

    const current = new Set(this.selected());
    this.filteredOptions().forEach((option) => current.add(option[this.valueKey()]));
    const next = [...current];
    this.selected.set(next);
    this.value.set(next);
  }

  clear(): void {
    if (this.disabled()) return;

    this.selected.set([]);
    this.value.set(this.multiple() ? [] : null);
  }

  remove(val: any): void {
    if (this.disabled()) return;

    const next = this.selected().filter((item) => item !== val);
    this.selected.set(next);
    this.value.set(next);
  }

  toggleOpen(): void {
    if (this.disabled()) return;

    this.open.update((v) => !v);

    if (!this.open()) {
      this.query.set('');
      this.touch.emit();
    }
  }

  close(): void {
    this.open.set(false);
    this.query.set('');
    this.touch.emit();
  }
}
