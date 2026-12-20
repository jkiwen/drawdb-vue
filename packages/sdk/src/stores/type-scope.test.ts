import assert from "node:assert/strict";
import test from "node:test";

import { createPinia, setActivePinia } from "pinia";

import { BUILTIN_FAMILIES, createEmptyDiagram, diagramScopeOf, resolveType } from "@drawdb/core";

import { useDiagramStore } from "./diagram.ts";
import { useHistoryStore } from "./history.ts";
import { TYPE_SCOPE_STORAGE_KEY, useTypeScopeStore } from "./type-scope.ts";

function fresh(): void {
  setActivePinia(createPinia());
}

function clearStorage(): void {
  localStorage.removeItem(TYPE_SCOPE_STORAGE_KEY);
}

test("starts from the builtin families and no domains", () => {
  fresh();
  clearStorage();
  const scope = useTypeScopeStore();

  assert.deepEqual(scope.families.length, BUILTIN_FAMILIES.length);
  assert.deepEqual(scope.domains, []);
  assert.deepEqual(scope.getSnapshot().application.domains ?? {}, {});
  assert.deepEqual(scope.getSnapshot().diagram, {}, "P6 never writes the diagram layer");
});

test("keeps a registered domain across reloads of the application", () => {
  fresh();
  clearStorage();
  const scope = useTypeScopeStore();

  const result = scope.registerDomain({ id: "d_code", name: "code", family: "string" });

  assert.deepEqual(result, { ok: true });
  assert.equal(scope.getSnapshot().application.domains?.code?.name, "code");
  assert.deepEqual(
    scope.domains.map((domain) => domain.name),
    ["code"],
  );

  // A second store on the same storage sees the domain: that is what a reload does.
  fresh();
  const again = useTypeScopeStore();

  assert.equal(again.getSnapshot().application.domains?.code?.family, "string");
  clearStorage();
});

test("refuses a domain whose name is already taken", () => {
  fresh();
  clearStorage();
  const scope = useTypeScopeStore();

  assert.deepEqual(scope.registerDomain({ id: "d_one", name: "code", family: "string" }), {
    ok: true,
  });
  const second = scope.registerDomain({ id: "d_two", name: "Code", family: "string" });

  assert.equal(second.ok, false);
  if (second.ok) {
    return;
  }
  assert.equal(second.diagnostic.code, "NAME_CONFLICT");
  // The refusal leaves the scope alone.
  assert.equal(scope.getSnapshot().application.domains?.Code, undefined);
  assert.equal(scope.domains.length, 1);
  clearStorage();
});

test("lets a mapping override change what a field suggests", () => {
  fresh();
  clearStorage();
  const scope = useTypeScopeStore();

  scope.updateMapping("string", "mysql", { type: "TINYTEXT" });

  const attribute = { id: "a1", name: "code", logicalType: { family: "string" as const } };
  const mysql = resolveType(attribute, "mysql", scope.getSnapshot());
  const postgres = resolveType(attribute, "postgres", scope.getSnapshot());

  assert.equal(mysql.suggested?.type, "TINYTEXT");
  assert.equal(postgres.suggested?.type, "VARCHAR", "another dialect keeps the builtin mapping");
  clearStorage();
});

test("resetToBuiltins drops both of the editable layers", () => {
  fresh();
  clearStorage();
  const scope = useTypeScopeStore();

  scope.registerDomain({ id: "d_code", name: "code", family: "string" });
  scope.updateMapping("integer", "mysql", { type: "BIGINT" });
  scope.resetToBuiltins();

  const snapshot = scope.getSnapshot();
  assert.deepEqual(snapshot.application, {});
  assert.deepEqual(snapshot.workspace, {});
  clearStorage();
});

test("renames and removes a domain of the application", () => {
  fresh();
  clearStorage();
  const scope = useTypeScopeStore();

  scope.registerDomain({ id: "d_code", name: "code", family: "string" });
  assert.deepEqual(scope.renameDomain("code", "short_code"), { ok: true });
  assert.equal(scope.getSnapshot().application.domains?.short_code?.name, "short_code");
  assert.equal(scope.getSnapshot().application.domains?.code, undefined);

  scope.removeDomain("short_code");
  assert.equal(scope.getSnapshot().application.domains?.short_code, undefined);
  assert.deepEqual(scope.domains, []);
  clearStorage();
});

test("keeps diagram mapping overrides on the document, not in local storage", () => {
  fresh();
  clearStorage();
  const scope = useTypeScopeStore();
  const diagramStore = useDiagramStore();
  const history = useHistoryStore();

  assert.deepEqual(scope.updateMapping("string", "mysql", { type: "DIAGRAM_TEXT" }, "diagram"), {
    ok: true,
  });
  assert.equal(
    diagramStore.diagram.typeOverrides?.families?.string?.mappings?.mysql?.type,
    "DIAGRAM_TEXT",
  );
  assert.equal(scope.families.find((family) => family.id === "string")?.mappings.mysql?.type, "DIAGRAM_TEXT");
  assert.equal(scope.getSnapshot().application.families, undefined);
  assert.equal(scope.getSnapshot().workspace.families, undefined);
  assert.equal((localStorage.getItem(TYPE_SCOPE_STORAGE_KEY) ?? "").includes("DIAGRAM_TEXT"), false);

  assert.equal(history.undo(), true);
  assert.deepEqual(diagramScopeOf(diagramStore.diagram), {});
  assert.deepEqual(scope.getSnapshot().diagram, {});
  assert.equal(history.redo(), true);
  assert.equal(diagramStore.diagram.typeOverrides?.families?.string?.mappings?.mysql?.type, "DIAGRAM_TEXT");
  assert.equal(scope.families.find((family) => family.id === "string")?.mappings.mysql?.type, "DIAGRAM_TEXT");

  diagramStore.setDiagram(createEmptyDiagram());
  assert.deepEqual(diagramScopeOf(diagramStore.diagram), {});
  assert.deepEqual(scope.getSnapshot().diagram, {});
  assert.equal(scope.hasMappingOverride("string", "mysql", "diagram"), false);
  clearStorage();
});

test("inherits outer layers and lets each inner layer override and clear one dialect", () => {
  fresh();
  clearStorage();
  const scope = useTypeScopeStore();
  const builtinPostgres = scope.families.find((family) => family.id === "string")?.mappings.postgres?.type;
  const attribute = { id: "a1", name: "code", logicalType: { family: "string" as const } };

  scope.updateMapping("string", "mysql", { type: "APP_TEXT" }, "application");
  scope.updateMapping("string", "postgres", { type: "WS_TEXT" }, "workspace");
  scope.updateMapping("string", "mysql", { type: "DIAGRAM_TEXT" }, "diagram");
  assert.equal(resolveType(attribute, "mysql", scope.getSnapshot()).suggested?.type, "DIAGRAM_TEXT");
  assert.equal(resolveType(attribute, "postgres", scope.getSnapshot()).suggested?.type, "WS_TEXT");
  assert.equal(scope.hasMappingOverride("string", "mysql", "application"), true);
  assert.equal(scope.hasMappingOverride("string", "postgres", "application"), false);
  assert.equal(scope.hasMappingOverride("string", "postgres", "workspace"), true);
  assert.equal(scope.hasMappingOverride("string", "mysql", "diagram"), true);

  assert.deepEqual(scope.removeMappingOverride("string", "mysql", "diagram"), { ok: true });
  assert.equal(resolveType(attribute, "mysql", scope.getSnapshot()).suggested?.type, "APP_TEXT");
  assert.equal(resolveType(attribute, "postgres", scope.getSnapshot()).suggested?.type, "WS_TEXT");

  scope.resetLayer("workspace");
  assert.equal(resolveType(attribute, "postgres", scope.getSnapshot()).suggested?.type, builtinPostgres);
  assert.equal(resolveType(attribute, "mysql", scope.getSnapshot()).suggested?.type, "APP_TEXT");
  assert.equal(scope.getSnapshot().workspace.families, undefined);
  clearStorage();
});

test("persists workspace overrides across reload and resets layers independently", () => {
  fresh();
  clearStorage();
  const scope = useTypeScopeStore();

  scope.updateMapping("integer", "mysql", { type: "WS_INT" }, "workspace");
  scope.updateMapping("string", "mysql", { type: "DIAGRAM_TEXT" }, "diagram");
  fresh();
  const again = useTypeScopeStore();
  assert.equal(again.layer("workspace").families?.integer?.mappings?.mysql?.type, "WS_INT");
  assert.equal(again.layer("application").families, undefined);
  assert.deepEqual(again.layer("diagram"), {});
  assert.equal(again.families.find((family) => family.id === "integer")?.mappings.mysql?.type, "WS_INT");

  again.resetLayer("diagram");
  assert.equal(again.layer("workspace").families?.integer?.mappings?.mysql?.type, "WS_INT");
  again.resetLayer("workspace");
  assert.equal(again.layer("workspace").families, undefined);
  clearStorage();
});

test("registers diagram domains on the document and undoes them through history", () => {
  fresh();
  clearStorage();
  const scope = useTypeScopeStore();
  const diagramStore = useDiagramStore();
  const history = useHistoryStore();

  assert.deepEqual(
    scope.registerDomain({ id: "d_doc", name: "DocCode", family: "string" }, "diagram"),
    { ok: true },
  );
  assert.deepEqual(diagramStore.diagram.domains?.map((domain) => domain.name), ["DocCode"]);
  assert.equal(scope.domains[0]?.name, "DocCode");
  assert.equal(scope.domainOrigin("DocCode", "diagram"), "diagram");
  assert.equal(scope.domainOrigin("DocCode", "workspace"), undefined);
  assert.equal((localStorage.getItem(TYPE_SCOPE_STORAGE_KEY) ?? "").includes("DocCode"), false);

  assert.equal(history.undo(), true);
  assert.deepEqual(scope.domains, []);
  assert.equal("domains" in diagramStore.diagram, false);
  assert.equal(history.redo(), true);
  assert.deepEqual((scope.domains as Array<{ name: string }>).map((domain) => domain.name), ["DocCode"]);

  assert.deepEqual(scope.removeDomain("DocCode", "diagram"), { ok: true });
  assert.deepEqual(scope.domains, []);
  assert.deepEqual(diagramStore.diagram.domains, []);
  assert.equal(scope.domainOrigin("DocCode", "diagram"), undefined);
  clearStorage();
});
