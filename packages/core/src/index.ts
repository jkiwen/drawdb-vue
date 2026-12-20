export * from "./models/index.ts";
export * from "./commands/index.ts";
export * from "./export/index.ts";
export * from "./dsl/index.ts";
export * from "./sql/import/index.ts";
export * from "./storage/index.ts";
export * from "./metadata/index.ts";
export * from "./plugins/index.ts";
export * from "./dbml/index.ts";
export * from "./validation/index.ts";
export * from "./layout/index.ts";
export * from "./serialize/index.ts";
export {
  DATABASE_TYPE_METADATA,
  DATABASE_TYPE_NAMES,
  FALLBACK_TYPE,
  TYPE_AFFINITY,
  TYPE_COLORS,
  canonicalTypeName,
  classifyDefaultKind,
  classifyTypeFamily,
  isKnownTypeName,
  typeColor,
  typeTakesSize,
} from "./types/registry.ts";
export type { TypeFamily } from "./types/registry.ts";
export * from "./types/family.ts";
export * from "./types/materialization.ts";
export { BUILTIN_FAMILIES, BUILTIN_FAMILY_IDS } from "./types/builtin-families.ts";
export {
  emptyTypeScope,
  findDomainInScope,
  isKnownFamily,
  reconcilePhysicalTypes,
  registerDomain,
  resolveType,
  updateFamilyMapping,
  upsertScopeLayer,
  validatePhysicalType,
} from "./types/resolve.ts";
export type {
  FamilyOverride,
  ResolutionResult,
  TypeScopeLayer,
  TypeScopeLevel,
  TypeScopeSnapshot,
} from "./types/resolve.ts";
export * from "./utils/arrange-tables.ts";
export * from "./utils/clone.ts";
export * from "./utils/id.ts";

// The erwin compatibility layer (P7, spec section 16).
export type { InvalidMarker } from "./models/invalid-marker.ts";
export type {
  ErwinAttribute,
  ErwinDocument,
  ErwinDomain,
  ErwinEntity,
  ErwinKeyGroup,
  ErwinKeyKind,
  ErwinRelationship,
  ErwinSkip,
  ErwinSkipReason,
  ErwinTypeRef,
} from "./erwin/erwin-model.ts";
export { readDataType, readErwinDocument, readErwinVersion } from "./erwin/erwin-model.ts";
export type { ErwinImportOptions, ErwinImportReport, ErwinImportResult } from "./erwin/erwin-import.ts";
export { familyOfType, importErwinXml } from "./erwin/erwin-import.ts";
export type { XmlNode } from "./erwin/xml.ts";
export { parseXml, scanElements } from "./erwin/xml.ts";
// The schema snapshot and its drift report (2026-12-01): one shape for the
// model and the database, so the MCP side stays plain data.
export type {
  SchemaColumn,
  SchemaColumnRow,
  SchemaSnapshot,
  SchemaKey,
  SchemaTable,
  TypeSpec,
} from "./erwin/schema.ts";
export {
  mergeSnapshots,
  parseTypeSpec,
  snapshotFromColumnRows,
  snapshotFromDescribeText,
  snapshotOfDiagram,
  snapshotOfErwinDocument,
} from "./erwin/schema.ts";
export type {
  SchemaComparison,
  SchemaComparisonOptions,
  SchemaDrift,
  SchemaDriftKind,
  SchemaDriftSeverity,
} from "./erwin/compare.ts";
export { canonicalType, compareSchemaSnapshots, formatSchemaComparison } from "./erwin/compare.ts";
export type {
  BuildImportSourceOptions,
  ImportCounts,
  ImportFormat,
  ImportIssue,
  ImportIssueLevel,
  ImportSkip,
  ImportSource,
} from "./import/types.ts";
export { buildImportSource, countDiagram, formatOfFileName } from "./import/source.ts";
export type { DomainMergeNote, DomainMergeResult } from "./import/domains.ts";
export { mergeDiagramDomains } from "./import/domains.ts";
export { diagramScopeOf, scopeWithDiagram } from "./types/diagram-scope.ts";
export type {
  ConflictAction,
  ConflictDecision,
  ImportConflict,
  ImportConflictKind,
  ImportPlan,
  ImportPlanDecisions,
  ImportStatus,
  ImportTargetKind,
  ImportTargetSummary,
} from "./import/plan.ts";
export { importConflicts, planImport, summarizeTarget } from "./import/plan.ts";
export type { DomainConflict, DomainDecision, DomainSide } from "./import/domains.ts";
export type {
  CreateImportSessionInput,
  ImportSessionDiff,
} from "./import/audit.ts";
export { appendImportSession, createImportSession, diffSessions, subjectOf } from "./import/audit.ts";
export type { ImportAuditEntry, ImportSession } from "./models/import-session.ts";
export type { ApplyImportResult } from "./import/apply.ts";
export { applyImport } from "./import/apply.ts";
export { cloneDiagram, cloneValue } from "./import/clone.ts";
export type { ValidateImportOptions } from "./import/validate.ts";
export { blockingIssues, repairMode, validateImport } from "./import/validate.ts";
