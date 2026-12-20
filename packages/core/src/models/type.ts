import type { Metadata } from "./metadata.ts";
import type { MaterializationPolicy } from "../types/materialization.ts";

export type CustomTypeId = string | number;

export interface TypeField {
  id?: CustomTypeId;
  name: string;
  /**
   * The field's type: a canonical dialect type, or the declared name of an
   * enum/composite this field refers to. PostgreSQL import resolves the
   * latter after reading the whole script so forward references survive.
   */
  type: string;
  /**
   * Type arguments, using the same representation as `PhysicalSpec`.
   * `VARCHAR(50)` carries `length: 50`; `NUMERIC(10,2)` carries
   * `precision: 10, scale: 2`. Exporters must not drop these on a composite.
   */
  length?: number;
  precision?: number;
  scale?: number;
  values?: string[];
  metadata?: Metadata;
}

export interface CustomType extends MaterializationPolicy {
  id?: CustomTypeId;
  name: string;
  fields: TypeField[];
  comment?: string;
  metadata?: Metadata;
}
