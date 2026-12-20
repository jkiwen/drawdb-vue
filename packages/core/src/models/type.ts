import type { Metadata } from "./metadata.ts";
import type { MaterializationPolicy } from "../types/materialization.ts";

export type CustomTypeId = string | number;

export interface TypeField {
  id?: CustomTypeId;
  name: string;
  type: string;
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
