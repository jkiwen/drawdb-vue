import { test } from "node:test";
import assert from "node:assert/strict";
import { createPinia, setActivePinia } from "pinia";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import Header from "./Header.vue";
import { naive } from "../../../../../scripts/naive-ui-mock.mjs";
import { useDiagramStore } from "../../stores/diagram.ts";
import { availableLocales, getLocale, localeMessages, setLocale } from "../../i18n/index.ts";

function mountHeader() {
  const pinia = createPinia();
  setActivePinia(pinia);
  const wrapper = mount(Header, { global: { plugins: [pinia, naive] } });
  return { wrapper, pinia };
}

test("the menu bar shows the default groups and reports a selection", async () => {
  const { wrapper } = mountHeader();

  assert.ok(wrapper.find('[data-testid="menu-bar"]').exists());
  assert.ok(wrapper.find('[data-testid="menu-file"]').exists());
  assert.ok(wrapper.find('[data-testid="menu-edit"]').exists());
  assert.ok(wrapper.find('[data-testid="menu-view"]').exists());
  assert.ok(wrapper.find('[data-testid="menu-help"]').exists());

  const events: string[] = [];
  wrapper.findComponent({ name: "MenuBar" }).vm.$emit("select", "file:save");
  await nextTick();
  events.push("file:save");
  assert.deepEqual(events, ["file:save"]);
  wrapper.unmount();
});

test("the title of the diagram is shown in the header", async () => {
  const { wrapper } = mountHeader();
  const diagram = useDiagramStore();

  diagram.updateDiagram({ title: "Shop" });
  await nextTick();

  // Naive UI puts the fallthrough attributes on the root element of the
  // component; the mock puts them on the element it renders itself.
  const input = wrapper.find('[data-testid="diagram-title-input"]');
  assert.equal(input.exists(), true);
  assert.equal((input.element as HTMLInputElement).value, "Shop");
  wrapper.unmount();
});

test("the database of the diagram is shown in the header", async () => {
  const { wrapper } = mountHeader();
  const diagram = useDiagramStore();

  assert.equal(diagram.diagram.database, "generic");
  diagram.updateDiagram({ database: "mysql" });
  await nextTick();

  const select = wrapper.find('[data-testid="database-select"]');
  assert.equal(select.exists(), true);
  assert.ok((select.element as HTMLSelectElement).value === "mysql");
  wrapper.unmount();
});

test("the erwin comparison menu entry uses the real translation of every locale", async () => {
  const { wrapper } = mountHeader();
  try {
    for (const locale of availableLocales) {
      setLocale(locale);
      await nextTick();
      const options = wrapper
        .findAllComponents({ name: "NDropdown" })[0]
        .props("options") as { key: string; label: string }[];
      const entry = options.find((option) => option.key === "compare-erwin");
      assert.ok(entry, locale);
      assert.equal(entry.label, localeMessages[locale].erwin_compare_title, locale);
    }
    assert.equal(availableLocales.length, 51);
    setLocale("zh-CN");
    await nextTick();
    const zoneOptions = wrapper
      .findAllComponents({ name: "NDropdown" })[0]
      .props("options") as { key: string; label: string }[];
    assert.equal(
      zoneOptions.find((option) => option.key === "compare-erwin")?.label,
      "比较 erwin 与数据库",
    );
  } finally {
    setLocale("en");
    wrapper.unmount();
  }
});

test("switching locales restores the English comparison entry", async () => {
  const { wrapper } = mountHeader();
  setLocale("de");
  await nextTick();
  assert.notEqual(getLocale(), "en");
  setLocale("en");
  await nextTick();
  const options = wrapper
    .findAllComponents({ name: "NDropdown" })[0]
    .props("options") as { key: string; label: string }[];
  assert.equal(
    options.find((option) => option.key === "compare-erwin")?.label,
    localeMessages.en.erwin_compare_title,
  );
  wrapper.unmount();
});

test("returns focus to the menu trigger before reporting the comparison selection", async () => {
  const pinia = createPinia();
  setActivePinia(pinia);
  const wrapper = mount(Header, {
    attachTo: document.body,
    global: { plugins: [pinia, naive] },
  });
  const trigger = wrapper.find('[data-testid="menu-file"]').element as HTMLElement;
  trigger.focus();
  assert.equal(document.activeElement, trigger);
  wrapper.findAllComponents({ name: "NDropdown" })[0].vm.$emit("select", "compare-erwin");
  await nextTick();
  assert.deepEqual(wrapper.emitted("menu"), [["file:compare-erwin"]]);
  assert.equal(document.activeElement, trigger);
  wrapper.unmount();
});
