import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { createPinia } from "pinia";
import { mount, type VueWrapper } from "@vue/test-utils";
import { createMemoryHistory } from "vue-router";
import { MemoryStorageAdapter, createEmptyDiagram } from "@drawdb/core";
import {
  DrawDBEditor,
  SETTINGS_STORAGE_KEY,
  setLocale,
  t,
  useSettingsStore,
} from "@drawdb/vue-sdk";
import { naive } from "../../../scripts/naive-ui-mock.mjs";
import App from "./App.vue";
import { createAppRouter } from "./router/index.ts";
import { setStorage } from "./services/storage.ts";

async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
  await new Promise((resolve) => setTimeout(resolve, 0));
}

async function mountApp(
  path = "/",
  prepare?: (storage: MemoryStorageAdapter) => Promise<void>,
): Promise<VueWrapper> {
  const storage = new MemoryStorageAdapter();
  await prepare?.(storage);
  setStorage(storage);
  const router = createAppRouter(createMemoryHistory());
  await router.push(path);
  await router.isReady();
  const wrapper = mount(App, {
    global: { plugins: [createPinia(), router, naive], components: { DrawDBEditor } },
  });
  await wrapper.vm.$nextTick();
  await settle();
  return wrapper;
}

let active: VueWrapper | undefined;

beforeEach(() => {
  localStorage.clear();
  setLocale("en");
});

afterEach(() => {
  active?.unmount();
  active = undefined;
  localStorage.clear();
  setLocale("en");
});

describe("application-wide preferences", () => {
  it("opens the preferences from home and closes them with Escape or the backdrop", async () => {
    active = await mountApp();
    const open = () => active!.get('[data-testid="open-preferences"]').trigger("click");
    await open();
    assert.equal(active.find('[data-testid="preferences"]').exists(), true);
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await active.vm.$nextTick();
    assert.equal(active.find('[data-testid="preferences"]').exists(), false);

    await open();
    await active.get('[data-testid="close-preferences"]').trigger("click");
    assert.equal(active.find('[data-testid="preferences"]').exists(), false);

    await open();
    await active.get('[data-testid="preferences-backdrop"]').trigger("click");
    assert.equal(active.find('[data-testid="preferences"]').exists(), false);
  });

  it("applies theme and typography immediately and restores them on the next launch", async () => {
    active = await mountApp();
    const root = document.documentElement;
    assert.equal(root.dataset.theme, "light");
    assert.equal(root.style.getPropertyValue("--text-body"), "14px");

    await active.get('[data-testid="open-preferences"]').trigger("click");
    await active.get('[data-testid="pref-theme"]').setValue("dark");
    await active.get('[data-testid="pref-font-size"]').setValue("18");
    await active.vm.$nextTick();
    await settle();

    assert.equal(root.dataset.theme, "dark");
    assert.equal(root.classList.contains("theme-dark"), true);
    assert.equal(root.style.colorScheme, "dark");
    assert.equal(root.style.getPropertyValue("--text-body"), "18px");
    assert.equal(root.style.getPropertyValue("--text-title"), "22px");
    assert.equal(root.style.getPropertyValue("--ddb-text-title"), "17px");
    assert.equal(active.get(".app").attributes("data-theme"), "dark");
    const persisted = JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY)!);
    assert.equal(persisted.theme, "dark");
    assert.equal(persisted.fontSize, 18);

    active.unmount();
    active = undefined;
    await settle();
    assert.equal(root.dataset.theme, undefined);
    assert.equal(root.classList.contains("theme-dark"), false);
    assert.equal(root.style.getPropertyValue("--text-body"), "");

    active = await mountApp();
    assert.equal(root.dataset.theme, "dark");
    assert.equal(root.style.getPropertyValue("--text-body"), "18px");
    await active.get('[data-testid="open-preferences"]').trigger("click");
    assert.equal(
      (active.get('[data-testid="pref-theme"]').element as HTMLSelectElement).value,
      "dark",
    );
    assert.equal(
      (active.get('[data-testid="pref-font-size"]').element as HTMLSelectElement).value,
      "18",
    );
  });

  it("applies the language across the shell immediately and restores it on the next launch", async () => {
    active = await mountApp();
    assert.equal(active.get('[data-testid="new-diagram"]').text(), "New diagram");
    await active.get('[data-testid="open-preferences"]').trigger("click");
    await active.get('[data-testid="pref-language"]').setValue("zh-CN");
    await active.vm.$nextTick();
    await settle();

    const persisted = JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY)!);
    assert.equal(persisted.language, "zh-CN");
    assert.match(active.get("h1").text(), /[\u4e00-\u9fff]/);
    assert.match(active.get('[data-testid="new-diagram"]').text(), /[\u4e00-\u9fff]/);
    assert.match(active.get('[data-testid="nav-templates"]').text(), /[\u4e00-\u9fff]/);
    assert.match(active.get('[data-testid="preferences"] h2').text(), /[\u4e00-\u9fff]/);

    active.unmount();
    active = undefined;
    await settle();
    active = await mountApp();
    assert.match(active.get("h1").text(), /[\u4e00-\u9fff]/);
    assert.match(active.get('[data-testid="new-diagram"]').text(), /[\u4e00-\u9fff]/);
  });

  it("applies the default database and auto-save preferences to the editor", async () => {
    localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ defaultDatabase: "postgres", autoSave: false, autoSaveIntervalMs: 7500 }),
    );
    active = await mountApp("/editor/pref-new");
    await settle();
    let editor = active.findComponent(DrawDBEditor);
    assert.equal(editor.exists(), true);
    assert.equal(editor.props("autoSave"), false);
    assert.equal(editor.props("autoSaveInterval"), 7500);
    assert.equal((editor.props("initialValue") as { database: string }).database, "postgres");

    useSettingsStore().update({ autoSave: true, autoSaveIntervalMs: 1000 });
    await active.vm.$nextTick();
    editor = active.findComponent(DrawDBEditor);
    assert.equal(editor.props("autoSave"), true);
    assert.equal(editor.props("autoSaveInterval"), 1000);
  });

  it("shows the untitled diagram fallback in the active language", async () => {
    active = await mountApp("/", async (storage) => {
      await storage.save(createEmptyDiagram({ id: "untitled-diagram", title: "" }));
    });
    const link = () => active!.get('[data-testid="diagram-link"]');
    assert.equal(link().text(), "Untitled diagram");
    assert.equal(t("untitled_diagram"), "Untitled diagram");

    await active.get('[data-testid="open-preferences"]').trigger("click");
    await active.get('[data-testid="pref-language"]').setValue("zh-CN");
    await active.vm.$nextTick();
    await settle();
    assert.equal(link().text(), "未命名图表");
    assert.equal(link().text(), t("untitled_diagram"));
    assert.notEqual(link().text(), "Untitled");

    await active.get('[data-testid="pref-language"]').setValue("de");
    await active.vm.$nextTick();
    await settle();
    assert.equal(link().text(), "Diagramm ohne Titel");
  });
});
