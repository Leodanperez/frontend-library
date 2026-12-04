import { Dialog, DialogRef } from '@angular/cdk/dialog';
import { Overlay } from '@angular/cdk/overlay';
import { inject, Service } from '@angular/core';
import { CommandPalette } from '../shared/ui/command-palette';

@Service()
export class CommandPaletteService {
  private readonly dialog = inject(Dialog);
  private readonly overlay = inject(Overlay);
  private ref: DialogRef<unknown, CommandPalette> | null = null;

  open(): void {
    if (this.ref) return;
    this.ref = this.dialog.open(CommandPalette, {
      ariaLabel: 'Paleta de comandos',
      backdropClass: 'dialog-backdrop',
      panelClass: 'dialog-panel',
      width: '36rem',
      maxWidth: 'calc(100vw - 2rem)',
      positionStrategy: this.overlay.position().global().centerHorizontally().top('14vh'),
    });
    this.ref?.closed.subscribe(() => (this.ref = null));
  }

  toggle(): void {
    if (this.ref) this.ref.close();
    else this.open();
  }
}
