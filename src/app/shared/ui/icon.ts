import { Component, computed, input } from '@angular/core';
import {
  LucideBanknote,
  LucideBan,
  LucideBell,
  LucideBookmark,
  LucideBookOpen,
  LucideBuilding2,
  LucideCalendar,
  LucideChartColumn,
  LucideCheck,
  LucideChevronLeft,
  LucideChevronRight,
  LucideClock,
  LucideDownload,
  LucideDynamicIcon,
  LucideEllipsis,
  LucideEye,
  LucideGraduationCap,
  LucideHouse,
  LucideIconInput,
  LucideInfo,
  LucideKeyRound,
  LucideLayers,
  LucideLogOut,
  LucideMapPin,
  LucideMenu,
  LucidePencil,
  LucidePenLine,
  LucidePlus,
  LucideRefreshCw,
  LucideSearch,
  LucideShieldCheck,
  LucideSlidersHorizontal,
  LucideTag,
  LucideTrash2,
  LucideTriangleAlert,
  LucideUserRound,
  LucideUsers,
  LucideX,
  LucideArrowLeftRight,
} from '@lucide/angular';

/** Nombres cortos usados en la app (nav, tablas, estados) y su icono Lucide. */
const ICONS: Record<string, LucideIconInput> = {
  home: LucideHouse,
  book: LucideBookOpen,
  layers: LucideLayers,
  users: LucideUsers,
  user: LucideUserRound,
  pen: LucidePenLine,
  building: LucideBuilding2,
  tag: LucideTag,
  pin: LucideMapPin,
  swap: LucideArrowLeftRight,
  clock: LucideClock,
  cash: LucideBanknote,
  bookmark: LucideBookmark,
  bell: LucideBell,
  chart: LucideChartColumn,
  shield: LucideShieldCheck,
  cap: LucideGraduationCap,
  sliders: LucideSlidersHorizontal,
  calendar: LucideCalendar,
  logout: LucideLogOut,
  menu: LucideMenu,
  x: LucideX,
  plus: LucidePlus,
  search: LucideSearch,
  edit: LucidePencil,
  trash: LucideTrash2,
  check: LucideCheck,
  download: LucideDownload,
  left: LucideChevronLeft,
  right: LucideChevronRight,
  key: LucideKeyRound,
  refresh: LucideRefreshCw,
  warning: LucideTriangleAlert,
  info: LucideInfo,
  ban: LucideBan,
  eye: LucideEye,
  more: LucideEllipsis,
};

/**
 * Icono Lucide decorativo. Acepta un nombre corto (`name="book"`) o un icono Lucide
 * (`[name]="LucideInbox"`). El texto accesible debe darlo el elemento contenedor.
 */
@Component({
  imports: [LucideDynamicIcon],
  selector: 'app-icon',
  host: {
    class: 'inline-flex size-5 shrink-0 items-center justify-center',
    'aria-hidden': 'true',
    '[style.width.px]': 'size()',
    '[style.height.px]': 'size()',
  },
  template: `<svg [lucideIcon]="icon()" class="size-full" [strokeWidth]="strokeWidth()"></svg>`,
})
export class Icon {
  readonly name = input.required<string | LucideIconInput>();
  /** Tamaño en px; si se omite, el icono ocupa el tamaño del host (`size-5` por defecto). */
  readonly size = input<number | null>(null);
  readonly strokeWidth = input(1.75);
  protected readonly icon = computed(() => {
    const n = this.name();
    return typeof n === 'string' ? (ICONS[n] ?? LucideInfo) : n;
  });
}