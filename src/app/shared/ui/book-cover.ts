import { NgOptimizedImage } from '@angular/common';
import { Component, input, linkedSignal } from '@angular/core';
import { Icon } from './icon';

/** Portada de libro con imagen optimizada y un icono de respaldo si no hay URL o falla la carga. */
@Component({
  selector: 'app-book-cover',
  imports: [NgOptimizedImage, Icon],
  host: {
    class: 'block shrink-0 overflow-hidden rounded-md bg-surface-container-high',
    '[style.width.px]': 'fluid() ? null : width()',
    '[style.height.px]': 'fluid() ? null : height()',
    '[style.aspect-ratio]': 'width() + " / " + height()',
  },
  template: `
    @if (src() && !failed()) {
      <img
        class="size-full object-cover"
        [ngSrc]="src()!"
        [width]="width()"
        [height]="height()"
        [priority]="priority()"
        [alt]="alt()"
        (error)="failed.set(true)"
      />
    } @else {
      <div class="grid size-full place-items-center text-on-surface-variant" role="img" [attr.aria-label]="alt() || 'Sin portada'">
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
  /** Marca la imagen como prioritaria (LCP): carga inmediata con alta prioridad. */
  readonly priority = input(false);

  /** Si es true, el ancho lo define el contenedor (clases CSS) y la altura sigue la proporción width/height. */
  readonly fluid = input(false);

  /** Se reinicia cuando cambia la URL. */
  protected readonly failed = linkedSignal<string | null | undefined, boolean>({
    source: this.src,
    computation: () => false,
  });
}
