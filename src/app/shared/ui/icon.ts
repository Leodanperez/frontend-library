import { Component, computed, input } from '@angular/core';

const circle = (cx: number, cy: number, r: number): string =>
  `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

const rect = (x: number, y: number, w: number, h: number, rx = 2): string =>
  `M${x + rx} ${y}h${w - 2 * rx}a${rx} ${rx} 0 0 1 ${rx} ${rx}v${h - 2 * rx}a${rx} ${rx} 0 0 1 ${-rx} ${rx}` +
  `h${-(w - 2 * rx)}a${rx} ${rx} 0 0 1 ${-rx} ${-rx}v${-(h - 2 * rx)}a${rx} ${rx} 0 0 1 ${rx} ${-rx}z`;

const ICONS: Record<string, string> = {
  home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  book: 'M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2V5zM4 19a2 2 0 012-2h13',
  layers: `${rect(8, 8, 12, 12)}M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2`,
  users: `${circle(9, 8, 3)}M3 20c0-3 3-5 6-5s6 2 6 5${circle(17, 9, 2.5)}M17 14c2.5 0 4 1.5 4 4`,
  user: `${circle(12, 8, 4)}M4 21c0-4 4-6 8-6s8 2 8 6`,
  pen: 'M4 20l4-1 11-11-3-3L5 16l-1 4z',
  building: `${rect(4, 3, 16, 18)}M9 7h2M13 7h2M9 11h2M13 11h2M10 21v-4h4v4`,
  tag: `M3 12V4h8l10 10-8 8L3 12z${circle(7.5, 8.5, 1.2)}`,
  pin: `M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11z${circle(12, 10, 2.5)}`,
  swap: 'M4 8h14l-3-3M20 16H6l3 3',
  clock: `${circle(12, 12, 9)}M12 7v5l3 2`,
  cash: `${rect(2, 6, 20, 12)}${circle(12, 12, 2.5)}M6 10v.01M18 14v.01`,
  bookmark: 'M6 3h12v18l-6-4-6 4V3z',
  bell: 'M6 17v-6a6 6 0 1112 0v6l2 2H4l2-2zM10 21h4',
  chart: 'M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3zM9 12l2 2 4-4',
  cap: 'M2 9l10-5 10 5-10 5-10-5zM6 11v5c0 1.5 3 3 6 3s6-1.5 6-3v-5',
  sliders: `M4 7h10M18 7h2M4 17h2M10 17h10${circle(16, 7, 2)}${circle(8, 17, 2)}`,
  calendar: `${rect(3, 5, 18, 16)}M3 10h18M8 3v4M16 3v4`,
  logout: 'M15 4h4a1 1 0 011 1v14a1 1 0 01-1 1h-4M10 8l-4 4 4 4M6 12h10',
  menu: 'M4 6h16M4 12h16M4 18h16',
  x: 'M6 6l12 12M18 6L6 18',
  plus: 'M12 5v14M5 12h14',
  search: `${circle(11, 11, 7)}M20 20l-4-4`,
  edit: 'M4 20h4L19 9l-4-4L4 16v4z',
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  check: 'M5 12l5 5L20 7',
  download: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  left: 'M15 6l-6 6 6 6',
  right: 'M9 6l6 6-6 6',
  key: `${circle(8, 15, 4)}M11 12l9-9M16 7l3 3`,
  refresh: 'M20 12a8 8 0 11-3-6.2M20 4v5h-5',
  warning: 'M12 3l10 18H2L12 3zM12 10v5M12 18v.01',
  info: `${circle(12, 12, 9)}M12 11v6M12 7v.01`,
  ban: `${circle(12, 12, 9)}M5.6 5.6l12.8 12.8`,
  eye: `M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z${circle(12, 12, 3)}`,
  more: `${circle(5, 12, 1)}${circle(12, 12, 1)}${circle(19, 12, 1)}`,
};

/** Icono SVG decorativo (trazo). El texto accesible debe darlo el elemento contenedor. */
@Component({
  selector: 'app-icon',
  host: { class: 'inline-block size-5 shrink-0', 'aria-hidden': 'true' },
  template: `
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.7"
      stroke-linecap="round"
      stroke-linejoin="round"
      class="size-full"
    >
      <path [attr.d]="path()" />
    </svg>
  `,
})
export class Icon {
  readonly name = input.required<string>();
  protected readonly path = computed(() => ICONS[this.name()] ?? ICONS['info']);
}
