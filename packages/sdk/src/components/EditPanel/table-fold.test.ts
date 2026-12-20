import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { nextTick } from "vue";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createEmptyDiagram, createTable } from "@drawdb/core";
import EditPanel from "./EditPanel.vue";
import { useDiagramStore } from "../../stores/diagram.ts";
import { useUIStore } from "../../stores/ui.ts";

function mountTableEditor(withOrders = false): { wrapper: ReturnType<typeof mount>; ui: ReturnType<typeof useUIStore> } {
  const pinia = createPinia();
  setActivePinia(pinia);
  const diagram = useDiagramStore();
  const sample = createEmptyDiagram();
  const users = createTable({ id: "t_users", name: "users", logicalName: "User", x: 0, y: 0 });
  users.fields = [
    { id: "f_id", name: "id", fieldType: { type: "INT" }, fieldTypeSource: "mapped" },
    {
      id: "f_name",
      name: "name",
      fieldType: { type: "VARCHAR", length: 100 },
      fieldTypeSource: "mapped",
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
    },
  ];
  sample.tables = [users];
  if (withOrders) {
    const orders = createTable({ id: "t_orders", name: "orders", logicalName: "Order", x: 400, y: 0 });
    orders.fields = [{ id: "f_no", name: "number", fieldType: { type: "INT" }, fieldTypeSource: "mapped" }];
    orders.logical.attributes = [{ id: "a_no", name: "Number", logicalType: { family: "integer" }, fieldId: "f_no" }];
    sample.tables.push(orders);
  }
  diagram.setDiagram(sample);
  const ui = useUIStore();
  const wrapper = mount(EditPanel, { global: { plugins: [pinia] } });
  return { wrapper, ui };
}

async function openTable(_wrapper: ReturnType<typeof mount>, ui: ReturnType<typeof useUIStore>): Promise<void> {
  ui.selectTable("t_users");
  await nextTick();
}

describe("EditPanel table-wide physical column fold (R15)", () => {
  it("shows paired logical and physical columns expanded by default", async () => {
    const { wrapper, ui } = mountTableEditor();
    await openTable(wrapper, ui);
    const toggle = wrapper.find('[data-testid="toggle-physical-columns"]');
    assert.equal(toggle.attributes("aria-expanded"), "true");
    assert.equal(toggle.text(), "Hide physical columns");
    assert.equal(wrapper.findAll('[data-testid="logical-name-input"]').length, 2);
    assert.equal(wrapper.findAll('[data-testid="physical-name-input"]').length, 2);
    assert.equal(wrapper.findAll('[data-testid="field-summary"]').length, 2);
    assert.equal(wrapper.findAll('[data-testid="source-badge"]').length, 2);
  });

  it("folds every physical column of the table with one toggle while keeping logical fields editable", async () => {
    const { wrapper, ui } = mountTableEditor();
    await openTable(wrapper, ui);
    await wrapper.find('[data-testid="toggle-physical-columns"]').trigger("click");
    const toggle = wrapper.find('[data-testid="toggle-physical-columns"]');
    assert.equal(toggle.attributes("aria-expanded"), "false");
    assert.equal(toggle.text(), "Show physical columns");
    assert.equal(wrapper.findAll('[data-testid="physical-name-input"]').length, 0);
    assert.equal(wrapper.findAll('[data-testid="physical-type"]').length, 0);
    assert.equal(wrapper.findAll('[data-testid="source-badge"]').length, 0);
    const logical = wrapper.findAll('[data-testid="logical-name-input"]');
    const summary = wrapper.findAll('[data-testid="field-summary"]');
    assert.equal(logical.length, 2);
    assert.equal(summary.length, 2);
    assert.equal((logical[1]!.element as HTMLInputElement).value, "Full name");
    assert.ok(summary[0]!.text().includes("Identifier"));
    await logical[1]!.setValue("Customer name");
    await logical[1]!.trigger("change");
    await nextTick();
    assert.equal(useDiagramStore().diagram.tables[0]!.logical.attributes[1]!.name, "Customer name");
  });

  it("restores the physical columns after unfolding and keeps the detail panel available", async () => {
    const { wrapper, ui } = mountTableEditor();
    await openTable(wrapper, ui);
    const toggle = wrapper.find('[data-testid="toggle-physical-columns"]');
    await toggle.trigger("click");
    await toggle.trigger("click");
    assert.equal(toggle.attributes("aria-expanded"), "true");
    assert.equal(toggle.text(), "Hide physical columns");
    assert.equal(wrapper.findAll('[data-testid="physical-name-input"]').length, 2);
    assert.equal(wrapper.findAll('[data-testid="source-badge"]').length, 2);
    await wrapper.find('[data-testid="field-summary"]').trigger("click");
    await nextTick();
    const detail = wrapper.find('[data-testid="field-detail-panel"]');
    assert.ok(detail.exists());
    assert.equal(detail.attributes("data-field-id"), "f_id");
    await toggle.trigger("click");
    assert.ok(wrapper.find('[data-testid="field-detail-panel"]').exists());
  });

  it("starts expanded again when another table is edited", async () => {
    const { wrapper, ui } = mountTableEditor(true);
    await openTable(wrapper, ui);
    await wrapper.find('[data-testid="toggle-physical-columns"]').trigger("click");
    assert.equal(wrapper.findAll('[data-testid="physical-name-input"]').length, 0);
    ui.selectTable("t_orders");
    await nextTick();
    assert.equal(wrapper.find('[data-testid="toggle-physical-columns"]').attributes("aria-expanded"), "true");
    assert.equal(wrapper.findAll('[data-testid="physical-name-input"]').length, 1);
  });

  it("does not offer physical inputs in the logical view", async () => {
    const { wrapper, ui } = mountTableEditor();
    useDiagramStore().updateViewState({ viewLayer: "logical" });
    await openTable(wrapper, ui);
    assert.equal(wrapper.findAll('[data-testid="physical-name-input"]').length, 0);
    assert.equal(wrapper.findAll('[data-testid="physical-name-readonly"]').length, 2);
    assert.equal(wrapper.findAll('[data-testid="logical-name-input"]').length, 2);
    assert.equal(wrapper.find('[data-testid="toggle-physical-columns"]').attributes("aria-expanded"), "true");
  });
});
