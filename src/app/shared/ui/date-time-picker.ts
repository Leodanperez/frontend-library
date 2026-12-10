import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  model,
  output,
  ViewChild,
} from '@angular/core';
import { Icon } from './icon';
import { FormValueControl } from '@angular/forms/signals';
import { LucideCalendarClock, LucideCalendarDays, LucideClock, LucideX } from '@lucide/angular';
import { Tooltip } from './tooltip';

export type DateTimePickerType = 'date' | 'time' | 'datetime-local';

@Component({
  imports: [Icon, Tooltip],
  selector: 'app-date-time-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block w-full',
  },
  template: `
    <div class="relative w-full">
      <input
        #dateInput
        [id]="id()"
        [type]="type()"
        [value]="value()"
        [min]="min() ?? null"
        [max]="max() ?? null"
        [step]="step()"
        [disabled]="disabled()"
        [readOnly]="readonly()"
        [required]="required()"
        [name]="name()"
        [attr.aria-invalid]="invalid() ? 'true' : null"
        [attr.aria-describedby]="errorId() || null"
        [class]="inputClasses()"
        (input)="onInput($event)"
        (click)="openPicker()"
        (blur)="touch.emit()"
      />

      <!-- Icono -->
      <div
        class="pointer-events-none absolute inset-y-0 right-4
           flex items-center text-on-surface-variant"
      >
        @switch (type()) {
          @case ('date') {
            <app-icon [name]="icons.calendar" [size]="18" />
          }

          @case ('time') {
            <app-icon [name]="icons.clock" [size]="18" />
          }

          @case ('datetime-local') {
            <app-icon [name]="icons.calendarClock" [size]="18" />
          }
        }
      </div>

      <!-- Limpiar -->
      @if (clearable() && value() && !disabled() && !readonly()) {
        <button appTooltip="Limpiar fecha u hora" appTooltipPosition="top"
          type="button"
          class="absolute inset-y-0 right-11
             flex items-center text-outline
             transition-colors hover:text-on-surface"
          aria-label="Limpiar fecha u hora"
          (click)="clearValue()"
        >
          <app-icon [name]="icons.clear" [size]="14" />
        </button>
      }
    </div>

    @if (hint()) {
      <p class="hint">{{ hint() }}</p>
    }
  `,
})
export class DateTimePicker implements FormValueControl<string> {
  // Signal Forms
  readonly value = model('');

  // Identificación
  readonly id = input.required<string>();
  readonly name = input('');

  // Configuración
  readonly type = input<DateTimePickerType>('date');
  readonly placeholder = input('');
  readonly min = input<string | undefined>();
  readonly max = input<string | undefined>();
  readonly step = input<number | 'any'>('any');

  // Estado visual
  readonly disabled = input(false);
  readonly readonly = input(false);
  readonly required = input(false);
  readonly invalid = input(false);
  readonly errorId = input('');
  readonly hint = input('');
  readonly clearable = input(false);

  // Evento
  readonly touch = output<void>();

  @ViewChild('dateInput')
  private dateInput!: ElementRef<HTMLInputElement>;

  protected openPicker(): void {
    const input = this.dateInput?.nativeElement;

    if (!input || input.disabled || input.readOnly) {
      return;
    }

    if (typeof input.showPicker === 'function') {
      try {
        input.showPicker();
      } catch {
        input.focus();
      }
    }
  }

  protected onInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.value.set(target.value);
  }

  protected clearValue(): void {
    this.value.set('');
  }

  protected readonly icons = {
    calendar: LucideCalendarDays,
    clock: LucideClock,
    calendarClock: LucideCalendarClock,
    clear: LucideX,
  };

  protected inputClasses(): string {
    return `
      input
      pr-10
    `;
  }
}
