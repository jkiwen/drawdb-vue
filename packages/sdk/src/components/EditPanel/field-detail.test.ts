import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { nextTick } from "vue";
import { mount, type VueWrapper } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createEmptyDiagram, createTable } from "@drawdb/core";
import type { Diagram, LogicalAttribute, Table } from "@drawdb/core";
import EditPanel from "./EditPanel.vue";
import { setLocale, t } from "../../i18n/index.ts";
import { useDiagramStore } from "../../stores/diagram.ts";
import { useTypeScopeStore } from "../../stores/type-scope.ts";
import { useUIStore } from "../../stores/ui.ts";

function sampleDiagram(): Diagram {
  const diagram = createEmptyDiagram();
  const users = createTable({ id: "t_users", name: "users", logicalName: "User", x: 0, y: 0 });
  users.fields = [
    { id: "f_id", name: "id", fieldType: { type: "INT" }, fieldTypeSource: "mapped" },
    {
      id: "f_name",
      name: "name",
      fieldType: { type: "VARCHAR", length: 100 },
      fieldTypeSource: "mapped",
      notNull: true,
    },
  ];
  users.logical.attributes = [
    { id: "a_id", name: "Identifier", logicalType: { family: "integer" }, fieldId: "f_id" },
    {
      id: "a_name",
      name: "Full name",
      logicalType: { family: "string" },
      params: { length: 100 },
      fieldId: "f_name",
      keyRole: "alternate",
      required: true,
    },
  ];
  diagram.tables = [users];
  return diagram;
}

function mountPanel(): {
  wrapper: VueWrapper;
  diagram: ReturnType<typeof useDiagramStore>;
  ui: ReturnType<typeof useUIStore>;
} {
  const pinia = createPinia();
  setActivePinia(pinia);
  const diagram = useDiagramStore();
  diagram.setDiagram(sampleDiagram());
  const ui = useUIStore();
  const wrapper = mount(EditPanel, { global: { plugins: [pinia] } });
  return { wrapper, diagram, ui };
}

function table(diagram: ReturnType<typeof useDiagramStore>, id = "t_users"): Table {
  const found = diagram.diagram.tables.find((item) => item.id === id);
  assert.ok(found);
  return found;
}

function attribute(diagram: ReturnType<typeof useDiagramStore>, id: string): LogicalAttribute {
  const found = table(diagram).logical.attributes.find((item) => item.id === id);
  assert.ok(found);
  return found;
}

async function selectField(_wrapper: VueWrapper, ui: ReturnType<typeof useUIStore>, fieldId: string): Promise<void> {
  ui.selectField("t_users", fieldId);
  await nextTick();
  await nextTick();
}

describe("EditPanel field selection and the detail panel", () => {
  beforeEach(() => {
    localStorage.clear();
    setLocale("en");
  });

  it("does not render a detail panel until a field is selected", async () => {
    const { wrapper, ui } = mountPanel();
    ui.selectTable("t_users");
    await nextTick();
    assert.ok(!wrapper.find('[data-testid="field-detail-panel"]').exists());
  });

  it("opens the matching detail panel when a field row is selected, and swaps it on selection change", async () => {
    const { wrapper, diagram, ui } = mountPanel();
    ui.selectTable("t_users");
    await nextTick();
    const rows = wrapper.findAll('[data-testid="field-row"]');
    assert.equal(rows.length, 2);
    await rows[0]!.find('[data-testid="field-summary"]').trigger("click");
    await nextTick();
    const detail = wrapper.find('[data-testid="field-detail-panel"]');
    assert.ok(detail.exists());
    assert.equal(detail.attributes("data-field-id"), "f_id");
    assert.equal((wrapper.find('[data-testid="field-detail-logical-name"]').element as HTMLInputElement).value, "Identifier");
    assert.equal(ui.selectedFields.length, 1);
    await selectField(wrapper, ui, "f_name");
    assert.equal(wrapper.find('[data-testid="field-detail-panel"]').attributes("data-field-id"), "f_name");
    assert.equal((wrapper.find('[data-testid="field-detail-logical-name"]').element as HTMLInputElement).value, "Full name");
    assert.equal((wrapper.find('[data-testid="field-detail-physical-name"]').element as HTMLInputElement).value, "name");
    assert.equal(table(diagram).fields[0]!.name, "id");
  });

  it("edits the logical name, description, key role, required flag and values without touching physical columns", async () => {
    const { wrapper, diagram, ui } = mountPanel();
    ui.selectTable("t_users");
    await selectField(wrapper, ui, "f_name");
    const physicalBefore = JSON.stringify(table(diagram).fields[1]);
    await wrapper.find('[data-testid="field-detail-logical-name"]').setValue("Customer name");
    await wrapper.find('[data-testid="field-detail-logical-name"]').trigger("change");
    await wrapper.find('[data-testid="field-detail-logical-description"]').setValue("Legal name");
    await wrapper.find('[data-testid="field-detail-logical-description"]').trigger("change");
    await wrapper.find('[data-testid="field-detail-key-role"]').setValue("primary");
    await wrapper.find('[data-testid="field-detail-required"]').setValue(false);
    await wrapper.find('[data-testid="field-detail-values"]').setValue("open, closed, open，pending");
    await wrapper.find('[data-testid="field-detail-values"]').trigger("change");
    await nextTick();
    const edited = attribute(diagram, "a_name");
    assert.equal(edited.name, "Customer name");
    assert.equal(edited.description, "Legal name");
    assert.equal(edited.keyRole, "primary");
    assert.equal(edited.required, undefined);
    assert.deepEqual(edited.values, ["open", "closed", "pending"]);
    assert.equal(JSON.stringify(table(diagram).fields[1]), physicalBefore);
  });

  it("edits physical flags, default, check and comment without touching the logical attribute", async () => {
    const { wrapper, diagram, ui } = mountPanel();
    ui.selectTable("t_users");
    await selectField(wrapper, ui, "f_name");
    const logicalBefore = JSON.stringify(attribute(diagram, "a_name"));
    await wrapper.find('[data-testid="field-detail-not-null"]').setValue(false);
    await wrapper.find('[data-testid="field-detail-unique"]').setValue(true);
    await wrapper.find('[data-testid="field-detail-default"]').setValue("'anonymous'");
    await wrapper.find('[data-testid="field-detail-default"]').trigger("change");
    await wrapper.find('[data-testid="field-detail-check"]').setValue("length(name) > 0");
    await wrapper.find('[data-testid="field-detail-check"]').trigger("change");
    await wrapper.find('[data-testid="field-detail-physical-comment"]').setValue("display name");
    await wrapper.find('[data-testid="field-detail-physical-comment"]').trigger("change");
    await nextTick();
    const field = table(diagram).fields[1]!;
    assert.equal(field.notNull, undefined);
    assert.equal(field.unique, true);
    assert.equal(field.default, "'anonymous'");
    assert.equal(field.check, "length(name) > 0");
    assert.equal(field.comment, "display name");
    assert.equal(JSON.stringify(attribute(diagram, "a_name")), logicalBefore);
  });

  it("changes the logical type family and validates integer parameters", async () => {
    const { wrapper, diagram, ui } = mountPanel();
    ui.selectTable("t_users");
    await selectField(wrapper, ui, "f_name");
    const physicalBefore = JSON.stringify(table(diagram).fields[1]);
    await wrapper.find('[data-testid="field-detail-logical-type"]').setValue("decimal");
    await nextTick();
    assert.deepEqual(attribute(diagram, "a_name").logicalType, { family: "decimal" });
    assert.equal(attribute(diagram, "a_name").params, undefined);
    const precision = wrapper.find('[data-testid="field-detail-param-precision"]');
    const scale = wrapper.find('[data-testid="field-detail-param-scale"]');
    assert.ok(precision.exists());
    assert.ok(scale.exists());
    await precision.setValue("-1");
    await precision.trigger("change");
    await precision.setValue("1.5");
    await precision.trigger("change");
    assert.equal(attribute(diagram, "a_name").params, undefined);
    await precision.setValue("12");
    await precision.trigger("change");
    await scale.setValue("1.5");
    await scale.trigger("change");
    await nextTick();
    assert.deepEqual(attribute(diagram, "a_name").params, { precision: 12 });
    await scale.setValue("3");
    await scale.trigger("change");
    await nextTick();
    assert.deepEqual(attribute(diagram, "a_name").params, { precision: 12, scale: 3 });
    assert.equal(JSON.stringify(table(diagram).fields[1]), physicalBefore);
  });

  it("selects a registered logical domain and exposes its family parameters", async () => {
    const { wrapper, diagram, ui } = mountPanel();
    const typeScope = useTypeScopeStore();
    const outcome = typeScope.registerDomain({ id: "dom_money", name: "Money", family: "decimal", params: { precision: 19 } });
    assert.equal(outcome.ok, true);
    ui.selectTable("t_users");
    await selectField(wrapper, ui, "f_name");
    const select = wrapper.find('[data-testid="field-detail-logical-type"]');
    assert.ok(select.find('option[value="domain:dom_money"]').exists());
    await select.setValue("domain:dom_money");
    await nextTick();
    assert.deepEqual(attribute(diagram, "a_name").logicalType, { domainId: "dom_money" });
    assert.equal((wrapper.find('[data-testid="field-detail-param-precision"]').element as HTMLInputElement).placeholder, "19");
    assert.deepEqual(attribute(diagram, "a_name").params, undefined);
    await select.setValue("string");
    await nextTick();
    assert.deepEqual(attribute(diagram, "a_name").logicalType, { family: "string" });
    typeScope.resetToBuiltins();
  });

  it("restores a parameter draft to the committed value and explains a rejected edit", async () => {
    const { wrapper, diagram, ui } = mountPanel();
    ui.selectTable("t_users");
    await selectField(wrapper, ui, "f_name");
    await wrapper.find('[data-testid="field-detail-logical-type"]').setValue("decimal");
    await nextTick();
    const precision = wrapper.find('[data-testid="field-detail-param-precision"]');
    const input = () => precision.element as HTMLInputElement;
    const error = () => wrapper.find('[data-testid="field-detail-param-error-precision"]');
    assert.ok(!error().exists());
    await precision.setValue("12");
    await nextTick();
    assert.deepEqual(attribute(diagram, "a_name").params, { precision: 12 });
    assert.equal(input().value, "12");
    assert.ok(!error().exists());
    for (const invalid of ["-1", "1.5"]) {
      input().value = invalid;
      await precision.trigger("input");
      await nextTick();
      assert.equal(input().value, invalid, "the local draft is visible while editing");
      assert.ok(!error().exists(), "typing alone does not show a warning before commit");
      await precision.trigger("change");
      await nextTick();
      assert.deepEqual(attribute(diagram, "a_name").params, { precision: 12 }, `${invalid} is not committed`);
      assert.equal(input().value, "12", `${invalid} is reset to the committed value`);
      assert.ok(error().exists(), "the rejected draft is explained instead of silently dropped");
      assert.equal(error().attributes("role"), "alert");
      assert.equal(error().text(), t("edit_panel_param_invalid"));
      assert.equal(error().text(), "Enter a non-negative whole number within the allowed limits.");
      assert.equal(precision.attributes("aria-invalid"), "true");
      assert.equal(precision.attributes("aria-describedby"), "field-detail-param-error-precision");
    }
    await precision.setValue("14");
    await nextTick();
    assert.ok(!error().exists(), "a valid committed edit clears the stale warning");
    assert.deepEqual(attribute(diagram, "a_name").params, { precision: 14 });
    assert.equal(input().value, "14");
    assert.ok(!error().exists());
    assert.equal(precision.attributes("aria-invalid"), undefined);
    assert.equal(precision.attributes("aria-describedby"), undefined);
  });

  it("drops stale parameter drafts and errors when the type or selected field changes", async () => {
    const { wrapper, diagram, ui } = mountPanel();
    ui.selectTable("t_users");
    await selectField(wrapper, ui, "f_name");
    const type = wrapper.find('[data-testid="field-detail-logical-type"]');
    await type.setValue("decimal");
    await nextTick();
    let precision = wrapper.find('[data-testid="field-detail-param-precision"]');
    await precision.setValue("12");
    await nextTick();
    await precision.setValue("-1");
    await nextTick();
    assert.ok(wrapper.find('[data-testid="field-detail-param-error-precision"]').exists());
    (precision.element as HTMLInputElement).value = "3";
    await precision.trigger("input");
    await nextTick();
    assert.deepEqual(attribute(diagram, "a_name").params, { precision: 12 }, "typing does not commit");
    await type.setValue("string");
    await nextTick();
    assert.deepEqual(attribute(diagram, "a_name").logicalType, { family: "string" });
    assert.equal(attribute(diagram, "a_name").params, undefined, "an uncommitted draft does not survive a type change");
    assert.ok(!wrapper.find('[data-testid="field-detail-param-error-precision"]').exists());
    await type.setValue("decimal");
    await nextTick();
    precision = wrapper.find('[data-testid="field-detail-param-precision"]');
    assert.equal((precision.element as HTMLInputElement).value, "", "the new family starts without a stale draft");
    assert.ok(!wrapper.find('[data-testid="field-detail-param-error-precision"]').exists());
    await precision.setValue("-3");
    await nextTick();
    assert.equal((precision.element as HTMLInputElement).value, "", "an invalid first value resets to empty");
    assert.ok(wrapper.find('[data-testid="field-detail-param-error-precision"]').exists());
    await selectField(wrapper, ui, "f_id");
    await nextTick();
    await selectField(wrapper, ui, "f_name");
    await nextTick();
    precision = wrapper.find('[data-testid="field-detail-param-precision"]');
    assert.equal((precision.element as HTMLInputElement).value, "", "switching fields clears the draft");
    assert.ok(!wrapper.find('[data-testid="field-detail-param-error-precision"]').exists());
  });
});
