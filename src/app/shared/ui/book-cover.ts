import { NgOptimizedImage } from '@angular/common';
import { Component, input, linkedSignal } from '@angular/core';
import { Icon } from './icon';

/** Portada de libro con imagen optimizada y un icono de respaldo si no hay URL o falla la carga. */
@Component({
  selector: 'app-book-cover',
  imports: [NgOptimizedImage, Icon],
  host: {
    class: 'block shrink-0 overflow-hidden rounded-md bg-slate-100',
    '[style.width.px]': 'width()',
    '[style.height.px]': 'height()',
  },
  template: `
    @if (src() && !failed()) {
      <img
        class="size-full object-cover"
        [ngSrc]="src()!"
        [width]="width()"
        [height]="height()"
        [alt]="alt()"
        (error)="failed.set(true)"
      />
    } @else {
      <div class="grid size-full place-items-center text-slate-500" role="img" [attr.aria-label]="alt() || 'Sin portada'">
        <app-icon name="book" class="size-1/2" />
      </div>
    }
  `,
})
export class BookCover {
  readonly src = input<string | null | undefined>(null);
  readonly alt = input('');
  readonly width = input(48);
  readonly height = input(64);

  /** Se reinicia cuando cambia la URL. */
  protected readonly failed = linkedSignal<string | null | undefined, boolean>({
    source: this.src,
    computation: () => false,
  });
}
