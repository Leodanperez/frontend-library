import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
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
export class App { }
