import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { createPinia, setActivePinia } from "pinia";
import type { Pinia } from "pinia";
import { mount, type VueWrapper } from "@vue/test-utils";
import { nextTick } from "vue";
import { createEmptyDiagram, createTable } from "@drawdb/core";
import type { Diagram } from "@drawdb/core";
import OutlineRail from "./OutlineRail.vue";
import OutlineTree from "./OutlineTree.vue";
import { useDiagramStore } from "../../stores/diagram.ts";
import { useUIStore } from "../../stores/ui.ts";
import { t } from "../../i18n/index.ts";

/** The collapsed outline rail and its category quick-view flyout (Q4). */
function sampleDiagram(): Diagram {
  const diagram = createEmptyDiagram();
  const users = createTable({ id: "t_users", name: "users", logicalName: "User", x: 10, y: 10 });
  users.fields = [
    { id: "f_id", name: "id", fieldType: { type: "INT" }, fieldTypeSource: "explicit" },
  ];
  diagram.tables = [users, createTable({ id: "t_orders", name: "orders", x: 400, y: 10 })];
  diagram.views = [{ id: "v1", name: "active_users", x: 0, y: 0 }];
  return diagram;
}

describe("OutlineRail", () => {
  let pinia: Pinia;
  const wrappers: VueWrapper[] = [];

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    useDiagramStore().setDiagram(sampleDiagram());
  });

  afterEach(() => {
    while (wrappers.length) wrappers.pop()!.unmount();
  });

  function mountRail(): VueWrapper {
    const wrapper = mount(OutlineRail, {
      attachTo: document.body,
      global: { plugins: [pinia] },
    });
    wrappers.push(wrapper);
    return wrapper;
  }

  async function open(wrapper: VueWrapper, category: string): Promise<void> {
    await wrapper.find(`[data-testid="outline-rail-${category}"]`).trigger("click");
  }

  it("shows one translated category icon per physical-layer category", () => {
    const wrapper = mountRail();
    const categories = ["tables", "relationships", "areas", "notes", "views", "enums", "types"];
    for (const category of categories) {
      const button = wrapper.find(`[data-testid="outline-rail-${category}"]`);
      assert.ok(button.exists(), `${category} icon missing`);
      assert.equal(button.attributes("aria-label"), t(`outline_category_${category}`));
      assert.equal(button.find("svg").exists(), true);
    }
    assert.ok(!wrapper.find('[data-testid="outline-rail-flyout"]').exists());
  });

  it("opens a flyout containing only the picked category tree", async () => {
    const wrapper = mountRail();
    await open(wrapper, "tables");
    const flyout = wrapper.find('[data-testid="outline-rail-flyout"]');
    assert.ok(flyout.exists());
    assert.equal(
      wrapper.find('[data-testid="outline-rail-tables"]').attributes("aria-expanded"),
      "true",
    );
    assert.ok(flyout.find('[data-testid="outline-row-table:t_users"]').exists());
    assert.equal(flyout.find('[data-testid="outline-badge-cat:tables"]').text(), "2");
    assert.ok(!flyout.find('[data-testid="outline-badge-cat:views"]').exists());
  });

  it("switches to another category and closes on a second click of the active icon", async () => {
    const wrapper = mountRail();
    await open(wrapper, "tables");
    await open(wrapper, "views");
    let flyout = wrapper.find('[data-testid="outline-rail-flyout"]');
    assert.ok(flyout.find('[data-testid="outline-row-view:v1"]').exists());
    assert.ok(!flyout.find('[data-testid="outline-row-table:t_users"]').exists());
    await open(wrapper, "views");
    assert.ok(!wrapper.find('[data-testid="outline-rail-flyout"]').exists());
    assert.equal(
      wrapper.find('[data-testid="outline-rail-views"]').attributes("aria-expanded"),
      "false",
    );
  });

  it("closes when the canvas is pressed but stays open for presses inside the rail", async () => {
    const wrapper = mountRail();
    await open(wrapper, "tables");
    const flyout = wrapper.find('[data-testid="outline-rail-flyout"]');
    flyout.element.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
    await nextTick();
    assert.ok(wrapper.find('[data-testid="outline-rail-flyout"]').exists());
    document.body.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
    await nextTick();
    assert.ok(!wrapper.find('[data-testid="outline-rail-flyout"]').exists());
  });

  it("closes on Escape and on its close button", async () => {
    const wrapper = mountRail();
    await open(wrapper, "tables");
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await nextTick();
    assert.ok(!wrapper.find('[data-testid="outline-rail-flyout"]').exists());
    await open(wrapper, "notes");
    await wrapper.find('[data-testid="outline-rail-close"]').trigger("click");
    assert.ok(!wrapper.find('[data-testid="outline-rail-flyout"]').exists());
  });

  it("forwards focus from the flyout tree and dismisses the flyout", async () => {
    const wrapper = mountRail();
    await open(wrapper, "tables");
    await wrapper
      .find('[data-testid="outline-rail-flyout"] [data-testid="outline-row-table:t_users"]')
      .trigger("click");
    assert.deepEqual(wrapper.emitted("focus"), [[{ kind: "table", id: "t_users" }]]);
    assert.deepEqual(useUIStore().selectedTableIds, ["t_users"]);
    assert.ok(!wrapper.find('[data-testid="outline-rail-flyout"]').exists());
  });

  it("follows the view layer, hiding physical-only categories and closing stale flyouts", async () => {
    const wrapper = mountRail();
    await open(wrapper, "views");
    assert.ok(wrapper.find('[data-testid="outline-rail-flyout"]').exists());
    useDiagramStore().updateViewState({ viewLayer: "logical" });
    await nextTick();
    assert.ok(!wrapper.find('[data-testid="outline-rail-flyout"]').exists());
    assert.ok(!wrapper.find('[data-testid="outline-rail-views"]').exists());
    assert.ok(!wrapper.find('[data-testid="outline-rail-enums"]').exists());
    assert.ok(wrapper.find('[data-testid="outline-rail-tables"]').exists());
  });

  it("forwards a flyout drag assignment to the host and closes the flyout (Q4)", async () => {
    const wrapper = mountRail();
    await open(wrapper, "tables");
    const payload = { tableId: "t_users", areaId: "area_sales" };
    wrapper.findComponent(OutlineTree).vm.$emit("assign-to-area", payload);
    await nextTick();
    assert.deepEqual(wrapper.emitted("assign-to-area"), [[payload]]);
    assert.ok(!wrapper.find('[data-testid="outline-rail-flyout"]').exists());
  });
});
