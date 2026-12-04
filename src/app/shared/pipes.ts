import { Pipe, PipeTransform } from '@angular/core';

/** Importes en soles: `12.5` → `S/ 12.50`. */
@Pipe({ name: 'money' })
export class MoneyPipe implements PipeTransform {
  private readonly formatter = new Intl.NumberFormat('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  transform(value: number | null | undefined): string {
    return value === null || value === undefined ? '—' : `S/ ${this.formatter.format(value)}`;
  }
}

/** Traduce un código con un diccionario; si no existe devuelve el código. */
@Pipe({ name: 'label' })
export class LabelPipe implements PipeTransform {
  transform(code: string | null | undefined, dict: Record<string, string>): string {
    return code ? (dict[code] ?? code) : '—';
  }
}
