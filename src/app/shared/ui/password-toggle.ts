import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { Icon } from './icon';
import { LucideEye, LucideEyeOff } from '@lucide/angular';
import { Tooltip } from './tooltip';

@Component({
  imports: [Icon, Tooltip],
  selector: 'app-password-toggle',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'absolute inset-y-0 right-1 flex items-center' },
  template: `<button [appTooltip]="visible() ? 'Ocultar contraseña' : 'Mostrar contraseña'" appTooltipPosition="top"
    type="button"
    class="btn-icon h-8 w-8"
    (click)="toggle()"
    [attr.aria-label]="visible() ? 'Ocultar contraseña' : 'Mostrar contraseña'"
    [attr.aria-pressed]="visible()"
    [attr.aria-controls]="target().id || null"
  >
    <app-icon [name]="visible() ? hide : show" [size]="18" />
  </button>`,
})
export class PasswordToggle {
  readonly target = input.required<HTMLInputElement>();

  protected readonly visible = signal(false);
  protected readonly show = LucideEye;
  protected readonly hide = LucideEyeOff;

  protected toggle(): void {
    const next = !this.visible();
    this.visible.set(next);
    this.target().type = next ? 'text' : 'password';
  }
}
