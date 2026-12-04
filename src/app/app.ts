import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Theme } from './core/theme';
import { ConfirmHost } from './shared/ui/confirm';
import { ToastHost } from './shared/ui/toast';

@Component({
  imports: [RouterOutlet, ToastHost, ConfirmHost],
  selector: 'app-root',
  template: `
    <router-outlet />
    <app-toast-host />
    <app-confirm-host />
  `,
})
export class App {
  // Aplica el tema guardado (claro/oscuro/sistema) desde el arranque, también en el login.
  private readonly theme = inject(Theme);
}
