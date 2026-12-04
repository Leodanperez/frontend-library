import { Option, Role } from '../../core/models';

/** Fila genérica de un listado; cada pantalla la acota con su tipo concreto al definir la config. */
export interface CrudRow {
  id: number;
  active?: boolean;
}

export type CrudFieldType = 'text' | 'textarea' | 'number' | 'date' | 'email' | 'url' | 'select';

export interface CrudField {
  key: string;
  label: string;
  type: CrudFieldType;
  required?: boolean;
  maxLength?: number;
  min?: number;
  max?: number;
  hint?: string;
  /** Ocupa las dos columnas del formulario. */
  wide?: boolean;
  /** Para `select`: de dónde salen las opciones. */
  options?: () => Promise<Option[]>;
}

export interface CrudColumn {
  header: string;
  cell: (row: CrudRow) => string;
}

export interface CrudFilter {
  key: string;
  label: string;
  options: () => Promise<Option[]>;
}

export type RawValues = Record<string, string | number | null>;

export interface CrudConfig {
  title: string;
  subtitle: string;
  /** Nombre en singular para botones y títulos: "categoría". */
  singular: string;
  /** Género gramatical de singular, para textos como «Nueva categoría» / «Nuevo autor». */
  feminine: boolean;
  /** Ruta REST relativa a la API. */
  path: string;
  icon: string;
  searchPlaceholder: string;
  columns: CrudColumn[];
  fields: CrudField[];
  /** Roles que pueden crear, editar y activar/desactivar. */
  writeRoles: Role[];
  /** Roles que pueden eliminar. */
  deleteRoles: Role[];
  /** Tiene activar/desactivar y filtro por estado. */
  toggleable: boolean;
  filters?: CrudFilter[];
  nameOf: (row: CrudRow) => string;
  /** Valores iniciales del formulario (`null` = registro nuevo). */
  toForm: (row: CrudRow | null) => RawValues;
  /** Cuerpo que se envía a la API. */
  toPayload: (raw: RawValues) => unknown;
  deleteWarning?: string;
}

/** Fija el tipo de fila de una config concreta y la devuelve en su forma genérica. */
export function defineCrud<T extends CrudRow>(
  config: Omit<CrudConfig, 'columns' | 'nameOf' | 'toForm'> & {
    columns: { header: string; cell: (row: T) => string }[];
    nameOf: (row: T) => string;
    toForm: (row: T | null) => RawValues;
  },
): CrudConfig {
  return config as unknown as CrudConfig;
}

export const text = (raw: RawValues, key: string): string => String(raw[key] ?? '').trim();
export const textOrNull = (raw: RawValues, key: string): string | null => text(raw, key) || null;
export const numberOrNull = (raw: RawValues, key: string): number | null => {
  const v = raw[key];
  return v === null || v === undefined || v === '' ? null : Number(v);
};
