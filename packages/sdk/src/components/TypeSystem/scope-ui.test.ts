import assert from "node:assert/strict";
import test from "node:test";

import { mount, type VueWrapper } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";

import { diagramScopeOf } from "@drawdb/core";

import TypeSystemDialog from "./TypeSystemDialog.vue";
import { setLocale } from "../../i18n/index.ts";
import { useDiagramStore } from "../../stores/diagram.ts";
import { TYPE_SCOPE_STORAGE_KEY, useTypeScopeStore } from "../../stores/type-scope.ts";

function mountDialog() {
  localStorage.removeItem(TYPE_SCOPE_STORAGE_KEY);
  setLocale("en");
  const pinia = createPinia();
  setActivePinia(pinia);
  const wrapper = mount(TypeSystemDialog, {
    props: { open: true },
    global: { plugins: [pinia] },
  });
  return { wrapper, scope: useTypeScopeStore(), diagram: useDiagramStore() };
}

function byTestId(wrapper: VueWrapper, id: string) {
  return wrapper.get(`[data-testid="${id}"]`);
}

function text(wrapper: VueWrapper, id: string): string {
  return byTestId(wrapper, id).text();
}

function inputValue(wrapper: VueWrapper, id: string): string {
  return (byTestId(wrapper, id).element as HTMLInputElement).value;
}

async function edit(wrapper: VueWrapper, id: string, value: string): Promise<void> {
  const input = byTestId(wrapper, id);
  await input.setValue(value);
  await input.trigger("change");
}

async function chooseScope(wrapper: VueWrapper, level: "application" | "workspace" | "diagram"): Promise<void> {
  await byTestId(wrapper, `type-system-scope-${level}`).trigger("click");
}

async function createDomain(wrapper: VueWrapper, name: string): Promise<void> {
  await byTestId(wrapper, "type-system-domain-create").trigger("click");
  const input = byTestId(wrapper, "type-system-domain-name");
  await input.setValue(name);
  await byTestId(wrapper, "type-system-domain-confirm").trigger("click");
}

test("shows the three scopes, defaults to application and labels builtin sources", () => {
  const { wrapper } = mountDialog();

  for (const level of ["application", "workspace", "diagram"] as const) {
    const button = byTestId(wrapper, `type-system-scope-${level}`);
    assert.equal(button.attributes("aria-pressed"), level === "application" ? "true" : "false");
  }
  assert.equal(text(wrapper, "type-system-scope-hint"), "Inner scopes inherit from outer scopes.");
  assert.equal(text(wrapper, "type-system-origin-string-mysql"), "Built-in");
  assert.equal(wrapper.find('[data-testid="type-system-clear-string-mysql"]').exists(), false);

  wrapper.unmount();
});

test("shows only the selected scope and its ancestors, with source and clear controls", async () => {
  const { wrapper, scope } = mountDialog();

  await edit(wrapper, "type-system-type-string-mysql", "APP_TEXT");
  assert.equal(scope.getSnapshot().application.families?.string?.mappings?.mysql?.type, "APP_TEXT");
  assert.equal(text(wrapper, "type-system-origin-string-mysql"), "Application");
  assert.equal(wrapper.find('[data-testid="type-system-clear-string-mysql"]').exists(), true);

  await chooseScope(wrapper, "workspace");
  assert.equal(byTestId(wrapper, "type-system-scope-workspace").attributes("aria-pressed"), "true");
  assert.equal(inputValue(wrapper, "type-system-type-string-mysql"), "APP_TEXT");
  assert.equal(text(wrapper, "type-system-origin-string-mysql"), "Application");
  assert.equal(wrapper.find('[data-testid="type-system-clear-string-mysql"]').exists(), false);

  await edit(wrapper, "type-system-type-string-mysql", "WS_TEXT");
  assert.equal(scope.getSnapshot().application.families?.string?.mappings?.mysql?.type, "APP_TEXT");
  assert.equal(scope.getSnapshot().workspace.families?.string?.mappings?.mysql?.type, "WS_TEXT");
  assert.equal(text(wrapper, "type-system-origin-string-mysql"), "Workspace");
  assert.equal(wrapper.find('[data-testid="type-system-clear-string-mysql"]').exists(), true);

  await chooseScope(wrapper, "application");
  assert.equal(inputValue(wrapper, "type-system-type-string-mysql"), "APP_TEXT");
  assert.equal(text(wrapper, "type-system-origin-string-mysql"), "Application");

  await chooseScope(wrapper, "workspace");
  await byTestId(wrapper, "type-system-clear-string-mysql").trigger("click");
  assert.equal(inputValue(wrapper, "type-system-type-string-mysql"), "APP_TEXT");
  assert.equal(text(wrapper, "type-system-origin-string-mysql"), "Application");
  assert.equal(wrapper.find('[data-testid="type-system-clear-string-mysql"]').exists(), false);
  assert.equal(scope.getSnapshot().workspace.families?.string, undefined);

  wrapper.unmount();
});

test("edits diagram mappings on the document and isolates them from outer scopes", async () => {
  const { wrapper, scope, diagram } = mountDialog();

  await chooseScope(wrapper, "diagram");
  const builtinPostgres = inputValue(wrapper, "type-system-type-string-postgres");
  await edit(wrapper, "type-system-type-string-postgres", "DIAGRAM_PG");

  assert.equal(
    diagram.diagram.typeOverrides?.families?.string?.mappings?.postgres?.type,
    "DIAGRAM_PG",
  );
  assert.equal(scope.getSnapshot().application.families, undefined);
  assert.equal(scope.getSnapshot().workspace.families, undefined);
  assert.equal(text(wrapper, "type-system-origin-string-postgres"), "Diagram");
  assert.equal(localStorage.getItem(TYPE_SCOPE_STORAGE_KEY)?.includes("DIAGRAM_PG") ?? false, false);

  await chooseScope(wrapper, "application");
  assert.equal(inputValue(wrapper, "type-system-type-string-postgres"), builtinPostgres);
  assert.equal(text(wrapper, "type-system-origin-string-postgres"), "Built-in");
  assert.equal(wrapper.find('[data-testid="type-system-clear-string-postgres"]').exists(), false);

  await chooseScope(wrapper, "workspace");
  assert.equal(inputValue(wrapper, "type-system-type-string-postgres"), builtinPostgres);
  assert.equal(text(wrapper, "type-system-origin-string-postgres"), "Built-in");

  await chooseScope(wrapper, "diagram");
  assert.equal(inputValue(wrapper, "type-system-type-string-postgres"), "DIAGRAM_PG");
  await byTestId(wrapper, "type-system-clear-string-postgres").trigger("click");
  assert.equal(inputValue(wrapper, "type-system-type-string-postgres"), builtinPostgres);
  assert.equal(text(wrapper, "type-system-origin-string-postgres"), "Built-in");
  assert.deepEqual(diagramScopeOf(diagram.diagram), {});

  wrapper.unmount();
});

test("clears only the selected layer and keeps deeper overrides in effect", async () => {
  const { wrapper, scope } = mountDialog();

  await edit(wrapper, "type-system-type-string-mysql", "APP_TEXT");
  await chooseScope(wrapper, "workspace");
  await edit(wrapper, "type-system-type-string-mysql", "WS_TEXT");
  await chooseScope(wrapper, "diagram");
  await edit(wrapper, "type-system-type-string-postgres", "DIAGRAM_PG");

  await chooseScope(wrapper, "workspace");
  await byTestId(wrapper, "type-system-reset-scope-workspace").trigger("click");
  assert.equal(scope.getSnapshot().workspace.families, undefined);
  assert.equal(scope.getSnapshot().application.families?.string?.mappings?.mysql?.type, "APP_TEXT");
  const effective = scope.families.find((family) => family.id === "string")?.mappings;
  assert.equal(effective?.mysql?.type, "APP_TEXT");
  assert.equal(effective?.postgres?.type, "DIAGRAM_PG");

  wrapper.unmount();
});

test("registers, displays and removes domains per scope in the domains tab", async () => {
  const { wrapper, scope, diagram } = mountDialog();

  await byTestId(wrapper, "type-system-tab-domains").trigger("click");
  assert.equal(wrapper.find('[data-testid="type-system-domain-empty"]').exists(), true);
  await createDomain(wrapper, "AppCode");
  assert.equal(text(wrapper, "type-system-domain-origin-AppCode"), "Application");
  assert.equal(wrapper.find('[data-testid="type-system-domain-remove-AppCode"]').exists(), true);
  assert.deepEqual(scope.getSnapshot().application.domains?.AppCode?.name, "AppCode");

  await chooseScope(wrapper, "workspace");
  assert.equal(text(wrapper, "type-system-domain-origin-AppCode"), "Application");
  assert.equal(wrapper.find('[data-testid="type-system-domain-remove-AppCode"]').exists(), false);
  await createDomain(wrapper, "WsCode");
  assert.equal(text(wrapper, "type-system-domain-origin-WsCode"), "Workspace");
  assert.equal(wrapper.find('[data-testid="type-system-domain-remove-WsCode"]').exists(), true);
  assert.deepEqual(scope.getSnapshot().workspace.domains?.WsCode?.name, "WsCode");

  await chooseScope(wrapper, "application");
  assert.equal(wrapper.find('[data-testid="type-system-domain-origin-WsCode"]').exists(), false);

  await chooseScope(wrapper, "diagram");
  assert.deepEqual(
    wrapper.findAll('[data-testid^="type-system-domain-origin-"]').map((item) => item.text()),
    ["Application", "Workspace"],
  );
  await createDomain(wrapper, "DocCode");
  assert.deepEqual(diagram.diagram.domains?.map((domain) => domain.name), ["DocCode"]);
  assert.equal(text(wrapper, "type-system-domain-origin-DocCode"), "Diagram");
  assert.equal((localStorage.getItem(TYPE_SCOPE_STORAGE_KEY) ?? "").includes("DocCode"), false);

  await byTestId(wrapper, "type-system-domain-remove-DocCode").trigger("click");
  assert.deepEqual(scope.domains.map((domain) => domain.name), ["AppCode", "WsCode"]);
  assert.deepEqual(diagram.diagram.domains, []);

  await createDomain(wrapper, "AppCode");
  assert.ok(text(wrapper, "type-system-diagnostic").length > 0);
  assert.deepEqual(diagram.diagram.domains, []);

  wrapper.unmount();
});
