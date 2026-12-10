import { ConnectedPosition, Overlay, OverlayRef } from '@angular/cdk/overlay';
import { ComponentPortal } from '@angular/cdk/portal';
import { Component, DestroyRef, Directive, effect, ElementRef, inject, input } from '@angular/core';

export type TooltipPosition = 'right' | 'left' | 'top' | 'bottom';

const RIGHT: ConnectedPosition = { originX: 'end', originY: 'center', overlayX: 'start', overlayY: 'center', offsetX: 10 };
const LEFT: ConnectedPosition = { originX: 'start', originY: 'center', overlayX: 'end', overlayY: 'center', offsetX: -10 };
const TOP: ConnectedPosition = { originX: 'center', originY: 'top', overlayX: 'center', overlayY: 'bottom', offsetY: -8 };
const BOTTOM: ConnectedPosition = { originX: 'center', originY: 'bottom', overlayX: 'center', overlayY: 'top', offsetY: 8 };

/** Posición preferida primero; las demás son alternativas si no cabe en pantalla. */
const POSITIONS: Record<TooltipPosition, ConnectedPosition[]> = {
  right: [RIGHT, LEFT],
  left: [LEFT, RIGHT],
  top: [TOP, BOTTOM],
  bottom: [BOTTOM, TOP],
};

@Component({
  imports: [],
  selector: 'app-tooltip-panel',
  host: {
    role: 'tooltip',
    class:
      'animate-fade-in bg-inverse-surface text-inverse-on-surface pointer-events-none block rounded-lg px-2.5 py-1.5 text-xs font-medium shadow-lg',
  },
  template: `{{ text() }}`,
})
export class TooltipPanel {
  readonly text = input('');
}

@Directive({
  selector: '[appTooltip]',
  host: {
    '(mouseenter)': 'show()',
    '(mouseleave)': 'hide()',
    '(focusin)': 'show()',
    '(focusout)': 'hide()',
    '(click)': 'hide()',
  },
})
export class Tooltip {
  readonly appTooltip = input.required<string>();
  readonly appTooltipEnabled = input(true);
  readonly appTooltipPosition = input<TooltipPosition>('right');

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly overlay = inject(Overlay);
  private ref: OverlayRef | null = null;
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.hide());
    effect(() => {
      if (!this.appTooltipEnabled()) this.hide();
    });
  }

  protected show(): void {
    if (!this.appTooltipEnabled() || this.ref) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      const positionStrategy = this.overlay
        .position()
        .flexibleConnectedTo(this.host)
        .withPositions(POSITIONS[this.appTooltipPosition()]);
      this.ref = this.overlay.create({
        positionStrategy,
        scrollStrategy: this.overlay.scrollStrategies.close(),
      });
      this.ref.attach(new ComponentPortal(TooltipPanel)).setInput('text', this.appTooltip());
    }, 120);
  }

  protected hide(): void {
    clearTimeout(this.timer);
    this.ref?.dispose();
    this.ref = null;
  }
}
