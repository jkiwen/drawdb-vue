import { computed } from "vue";
import { scopeWithDiagram } from "@drawdb/core";
import type { Diagram, ImportAuditEntry, PhysicalSpec } from "@drawdb/core";
import type { LocalizedIssue } from "../../composables/use-issues.ts";
import { useIssues } from "../../composables/use-issues.ts";
import { useDiagramStore } from "../../stores/diagram.ts";
import type { FocusIssueTarget } from "../../stores/selection-actions.ts";
import { useUIStore } from "../../stores/ui.ts";
import type { DialectDiagnostic, DialectSeverity } from "./dialect-lint.ts";
import { lintDialect } from "./dialect-lint.ts";
import { useTypeScopeStore } from "../../stores/type-scope.ts";

/** The channel an alert of the bottom panel comes from. */
export type AlertSource = "diagram" | "dialect" | "imports";

/**
 * One entry of the alerts tab of the bottom panel.
 *
 * The tab merges three channels of the design: the two diagnostic channels
 * of section 8.1 — the DiagramIssue list of the core validator and the
 * DialectDiagnostic list of the dialect lint — and the import archive of
 * section 6.2, the error/warning entries the applied imports recorded on
 * the diagram. The diagnostic channels are recomputed from the diagram on
 * every edit and never stored; the archive travels with the document. The
 * alert carries the ids of the object it is about, so a click can select
 * and scroll to it.
 *
 * A dialect diagnostic may carry a suggested physical specification; an
 * alert with `fixable` shows a button that applies it through the command
 * path of the diagram store (ruling 6.5: the fix is an explicit user
 * choice, so the field type source becomes explicit).
 */
export interface AlertItem {
  id: string;
  source: AlertSource;
  severity: "error" | "warning" | "info";
  code: string;
  label: string;
  /** The object the alert is about; null when there is nothing to focus. */
  target: FocusIssueTarget | null;
  /** Whether the alert carries a suggested fix the user can apply. */
  fixable: boolean;
  /** The suggested physical type of a fixable dialect alert. */
  suggestion?: PhysicalSpec;
}

/** The number of alerts the panel keeps; older entries are dropped. */
export const MAX_ALERTS = 1000;

/** The display order of the severities: errors first. */
const SEVERITY_RANK: Record<AlertItem["severity"], number> = {
  error: 0,
  warning: 1,
  info: 2,
};

/** The anchor of an issue, to key the alert and to name the test ids. */
function anchor(issue: LocalizedIssue): string {
  return (
    issue.tableId ??
    issue.relationshipId ??
    issue.viewId ??
    issue.typeId ??
    issue.enumName ??
    issue.code
  );
}

/** Builds the focus target of an issue; null when it carries no object. */
function issueTarget(issue: LocalizedIssue): FocusIssueTarget | null {
  const target: FocusIssueTarget = {
    tableId: issue.tableId,
    fieldId: issue.fieldId,
    relationshipId: issue.relationshipId,
    viewId: issue.viewId,
  };
  return target.tableId || target.relationshipId || target.viewId
    ? target
    : null;
}

/** Builds the focus target of a dialect diagnostic from its scope. */
function dialectTarget(
  diagnostic: DialectDiagnostic,
): FocusIssueTarget | null {
  const scope = diagnostic.scope;
  if (scope.tableId) {
    return {
      tableId: String(scope.tableId),
      fieldId: scope.fieldId ? String(scope.fieldId) : undefined,
    };
  }
  if (scope.relationshipId !== undefined) {
    return { relationshipId: String(scope.relationshipId) };
  }
  return null;
}

/**
 * Resolves the subject of an import audit entry to a focus target, so a
 * click on the archive jumps back to the table (design 6.2).
 *
 * Audit entries name their subject (`Table[users]/Column[id]`) but never
 * carry ids, so the archive channel resolves the name at display time; a
 * subject the diagram no longer holds — a renamed or deleted table — gets
 * no target rather than a guess, and the tab renders it disabled.
 */
function importTarget(
  entry: ImportAuditEntry,
  diagram: Diagram,
): FocusIssueTarget | null {
  const subject = entry.subject;
  if (subject?.kind === "table" && subject.name !== undefined) {
    const table = diagram.tables.find((item) => item.name === subject.name);
    return table === undefined ? null : { tableId: String(table.id) };
  }
  if (subject?.kind === "field") {
    const name = subject.name;
    if (name === undefined) return null;
    const dot = name.indexOf(".");
    if (dot < 0) return null;
    const table = diagram.tables.find((item) => item.name === name.slice(0, dot));
    const field = table?.fields.find((item) => item.name === name.slice(dot + 1));
    return table === undefined || field === undefined
      ? null
      : { tableId: String(table.id), fieldId: String(field.id) };
  }
  return null;
}

/**
 * Deduplicates, caps and orders the merged alerts (plan Task 6 item 6).
 *
 * The incoming list is the newest-first generation order of the two
 * channels; the first entry of a `(code, tableId, fieldId)` group wins, so
 * a repeated diagnostic never piles up. The cap keeps the newest entries
 * and drops the oldest. The display order is errors, warnings, info, and
 * then the code, so the tab always reads the same way.
 */
export function mergeAlerts(items: AlertItem[]): AlertItem[] {
  const seen = new Set<string>();
  const unique: AlertItem[] = [];
  for (const item of items) {
    if (unique.length >= MAX_ALERTS) break;
    const key = `${item.code}|${item.target?.tableId ?? ""}|${item.target?.fieldId ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }
  return unique.sort(
    (a, b) =>
      SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] ||
      a.code.localeCompare(b.code),
  );
}

/**
 * The alerts of the bottom panel, merged from the two diagnostic channels
 * and the import archive.
 *
 * The diagnostic list is derived from the diagram, so it changes with every
 * edit; the dialect lint runs with the minimal empty type scope (plan Task 6
 * item 2: compute on the fly, never store). The archive is read from the
 * import sessions the diagram carries, so it survives a reload.
 */
export function useAlerts(): {
  alerts: import("vue").ComputedRef<AlertItem[]>;
  errorCount: import("vue").ComputedRef<number>;
  warningCount: import("vue").ComputedRef<number>;
  infoCount: import("vue").ComputedRef<number>;
  focus: (alert: AlertItem) => void;
  applyFix: (alert: AlertItem) => void;
} {
  const ui = useUIStore();
  const diagram = useDiagramStore();
  const { issues } = useIssues();

  const dialectDiagnostics = computed<DialectDiagnostic[]>(() => {
    void diagram.revision;
    // The diagram carries the custom logical types of an import (erwin), so
    // the lint reads them as the diagram layer of the scope.
    return lintDialect(
      diagram.diagram,
      scopeWithDiagram(useTypeScopeStore().getSnapshot(), diagram.diagram),
    );
  });

  /**
   * The archive channel: the error/warning entries the applied imports
   * recorded on the diagram (design 6.2). Sessions are flattened newest
   * first so a repeated import of the same file deduplicates to its latest
   * run; `info` entries stay in the audit view and never become alerts.
   */
  const importAlerts = computed<AlertItem[]>(() => {
    void diagram.revision;
    const sessions = diagram.diagram.imports ?? [];
    const items: AlertItem[] = [];
    for (let index = sessions.length - 1; index >= 0; index -= 1) {
      const session = sessions[index];
      session.entries.forEach((entry, entryIndex) => {
        if (entry.level === "info") return;
        items.push({
          id: `imports-${session.id}-${entryIndex}`,
          source: "imports",
          severity: entry.level,
          code: entry.code,
          label: entry.message,
          target: importTarget(entry, diagram.diagram),
          fixable: false,
        });
      });
    }
    return items;
  });

  const alerts = computed<AlertItem[]>(() => {
    const items: AlertItem[] = issues.value.map((issue) => ({
      id: `diagram-${issue.code}-${anchor(issue)}`,
      source: "diagram",
      severity: issue.severity,
      code: issue.code,
      label: issue.label,
      target: issueTarget(issue),
      fixable: false,
    }));
    for (const diagnostic of dialectDiagnostics.value) {
      const severity: DialectSeverity = diagnostic.severity;
      items.push({
        id: `dialect-${diagnostic.code}-${JSON.stringify(diagnostic.scope)}`,
        source: "dialect",
        severity,
        code: diagnostic.code,
        label: diagnostic.message,
        target: dialectTarget(diagnostic),
        fixable: diagnostic.fixable,
        suggestion: diagnostic.suggestion,
      });
    }
    for (const item of importAlerts.value) {
      items.push(item);
    }
    return mergeAlerts(items);
  });

  const errorCount = computed(
    () => alerts.value.filter((alert) => alert.severity === "error").length,
  );
  const warningCount = computed(
    () => alerts.value.filter((alert) => alert.severity === "warning").length,
  );
  const infoCount = computed(
    () => alerts.value.filter((alert) => alert.severity === "info").length,
  );

  /** Selects and scrolls to the object the alert is about. */
  function focus(alert: AlertItem): void {
    if (alert.target) {
      ui.focusIssue(alert.target);
    }
  }

  /**
   * Applies the suggested physical type of a fixable alert (ruling 6.5).
   *
   * The writes go through the ordinary `updateField` command of the
   * diagram store, so the fix is undoable and never mutates the diagram in
   * place; it is not applied when the alert carries no suggestion or no
   * field to write to.
   */
  function applyFix(alert: AlertItem): void {
    const target = alert.target;
    if (!alert.fixable || !alert.suggestion || !target?.tableId || !target.fieldId) {
      return;
    }
    diagram.updateField(target.tableId, target.fieldId, {
      fieldType: alert.suggestion,
      fieldTypeSource: "explicit",
    });
  }

  return {
    alerts,
    errorCount,
    warningCount,
    infoCount,
    focus,
    applyFix,
  };
}
