import type { Metadata } from "./metadata.ts";
import type { MaterializationPolicy } from "../types/materialization.ts";

export type EnumId = string | number;

export interface Enum extends MaterializationPolicy {
  id?: EnumId;
  name: string;
  values: string[];
  metadata?: Metadata;
}
