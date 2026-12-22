import assert from "node:assert/strict";
import { describe, it, beforeEach, afterEach } from "node:test";
import { createPinia, setActivePinia } from "pinia";
import type { Pinia } from "pinia";
import { enableAutoUnmount, mount } from "@vue/test-utils";
import { nextTick } from "vue";
import DrawDBEditor from "./DrawDBEditor.vue";
import EditorLayout from "./EditorLayout.vue";
import { useDiagramStore } from "../stores/diagram.ts";
import { useUIStore } from "../stores/ui.ts";
import { useSaveStore } from "../stores/save.ts";
import { useViewStateStore } from "../stores/view-state.ts";
import { useSettingsStore } from "../stores/settings.ts";
import { useImportWizardStore } from "../stores/import-wizard.ts";
import { MemoryStorageAdapter } from "@drawdb/core";
import type { Diagram } from "@drawdb/core";
import { getLocale } from "../i18n/index.ts";
import { naive } from "../../../../scripts/naive-ui-mock.mjs";

// The editor owns timers and plugins, so every wrapper is unmounted again.
enableAutoUnmount(afterEach);

/**
 * The parts of the editor the host application can call.
 *
 * The single file components are declared generically for the type check, so
 * the exposed methods are described here.
 */
interface EditorInstance {
  save(): Promise<void>;
  exportSql(): string;
  exportDbml(): string;
  importSql(sql: string, database?: string): Diagram;
  runCommand(key: string): boolean;
}

function diagramFixture(): Diagram {
  return {
    id: "d1",
    title: "shop",
    database: "mysql",
    tables: [
      {
        id: "t1",
        name: "users",
        x: 0,
        y: 0,
        logical: {
          id: "l_t1",
          name: "users",
          attributes: [
            { id: "a_f1", name: "id", logicalType: { family: "integer" }, fieldId: "f1" },
          ],
        },
        fields: [
          { id: "f1", name: "id", fieldType: { type: "INTEGER" }, fieldTypeSource: "explicit" },
        ],
        primaryKey: { id: "pk_users", name: "PK_users", logicalName: "PK_users", columns: [{ fieldId: "f1" }] },
      },
    ],
    relationships: [],
    notes: [],
    subjectAreas: [],
    types: [],
    enums: [],
    views: [],
    metadata: {},
  };
}

describe("DrawDBEditor", () => {
  let pinia: Pinia;

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
  });

  /**
   * Mounts the editor.
   *
   * The pinia is installed as a plugin of the application, so that the
   * components of the tree find it through the injection.
   */
  function mountEditor(props: Record<string, unknown> = {}) {
    return mount(DrawDBEditor, {
      props,
      global: { plugins: [pinia, naive] },
    });
  }

  it("opens the import wizard from the file menu", async () => {
    const wrapper = mountEditor();
    const layout = wrapper.findComponent(EditorLayout);
    layout.vm.$emit("menu", "file:import-erwin");
    await nextTick();
    assert.ok(wrapper.find('[data-testid="import-wizard"]').exists());
    assert.ok(wrapper.find('[data-testid="import-step-source"]').exists());
    // The wizard starts on the format the menu entry names.
    const wizard = useImportWizardStore();
    assert.equal(wizard.format, "erwin");
  });

  it("keeps the wizard closed when the host takes the import over", async () => {
    const calls: string[] = [];
    const wrapper = mountEditor({
      onImport: (format: string) => {
        calls.push(format);
        return true;
      },
    });
    wrapper.findComponent(EditorLayout).vm.$emit("menu", "file:import-sql");
    await nextTick();
    assert.deepEqual(calls, ["sql"]);
    assert.equal(useImportWizardStore().open, false);
    assert.equal(wrapper.find('[data-testid="import-wizard"]').exists(), false);
  });

  it("opens the wizard with the text of a dropped file", async () => {
    const wrapper = mountEditor();
    const file = new File(["CREATE TABLE orders (id INT NOT NULL, PRIMARY KEY (id));"], "orders.sql");
    await wrapper.find('[data-testid="drawdb-editor"]').trigger("drop", {
      dataTransfer: { files: [file] },
    });
    // The file is read asynchronously, so the wizard catches up a tick later.
    await new Promise((resolve) => setTimeout(resolve, 20));
    await nextTick();
    const wizard = useImportWizardStore();
    assert.equal(wizard.open, true);
    assert.equal(wizard.format, "sql");
    assert.equal(wizard.fileName, "orders.sql");
    assert.equal(wizard.step, "report");
    assert.equal(wizard.plan?.adds.tables, 1);
  });

  it("ignores a dropped file the editor cannot read", async () => {
    const wrapper = mountEditor();
    const file = new File(["hello"], "notes.txt");
    await wrapper.find('[data-testid="drawdb-editor"]').trigger("drop", {
      dataTransfer: { files: [file] },
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.equal(useImportWizardStore().open, false);
  });

  it("renders the canvas and the outline tree", () => {
    const wrapper = mountEditor();
    assert.ok(wrapper.find('[data-testid="canvas"]').exists());
    assert.ok(wrapper.find('[data-testid="outline-tree"]').exists());
  });

  it("renders the header", () => {
    const wrapper = mountEditor();
    assert.ok(wrapper.find('[data-testid="header"]').exists());
  });

  it("follows the locale of the host application", async () => {
    const wrapper = mountEditor({ locale: "zh-CN" });
    assert.equal(getLocale(), "zh-CN");
    await wrapper.setProps({ locale: "en" });
    assert.equal(getLocale(), "en");
  });

  it("marks the editor with the direction of the locale", async () => {
    const wrapper = mountEditor({ locale: "en" });
    const root = wrapper.find('[data-testid="drawdb-editor"]');
    assert.equal(root.attributes("dir"), "ltr");

    await wrapper.setProps({ locale: "ar" });
    assert.equal(root.attributes("dir"), "rtl");
    await wrapper.setProps({ locale: "fa" });
    assert.equal(root.attributes("dir"), "rtl");
    await wrapper.setProps({ locale: "he" });
    assert.equal(root.attributes("dir"), "rtl");
    await wrapper.setProps({ locale: "ur" });
    assert.equal(root.attributes("dir"), "rtl");
    await wrapper.setProps({ locale: "ug" });
    assert.equal(root.attributes("dir"), "rtl");

    // The left-to-right languages are marked as well, so a page that was
    // turned around by an earlier locale comes back.
    await wrapper.setProps({ locale: "en" });
    assert.equal(root.attributes("dir"), "ltr");
    assert.equal(getLocale(), "en");
  });

  it("applies the initial value in the uncontrolled mode", () => {
    mountEditor({ initialValue: diagramFixture() });
    assert.equal(useDiagramStore().diagram.title, "shop");
    assert.equal(useDiagramStore().tables.length, 1);
  });

  it("applies the model value in the controlled mode", () => {
    mountEditor({ modelValue: diagramFixture() });
    assert.equal(useDiagramStore().tables.length, 1);
  });

  it("emits update:modelValue and change when the diagram changes", async () => {
    const wrapper = mountEditor({ modelValue: diagramFixture() });
    useDiagramStore().updateTable("t1", { name: "customers" });
    await nextTick();
    const events = wrapper.emitted("update:modelValue");
    assert.ok(events && events.length > 0);
    const diagram = events[events.length - 1][0] as Diagram;
    assert.equal(diagram.tables[0].name, "customers");
    assert.ok(wrapper.emitted("change"));
  });

  it("keeps the history when the parent sends the emitted diagram back", async () => {
    const wrapper = mountEditor({ modelValue: diagramFixture() });
    useDiagramStore().updateTable("t1", { name: "customers" });
    await nextTick();
    const emitted = wrapper.emitted("update:modelValue")![0][0] as Diagram;
    await wrapper.setProps({ modelValue: emitted });
    assert.equal(useDiagramStore().tables[0].name, "customers");
  });

  it("hides the outline tree in the readonly mode", () => {
    const wrapper = mountEditor({ readonly: true });
    assert.ok(!wrapper.find('[data-testid="outline-tree"]').exists());
  });

  it("saves the diagram with the storage adapter and emits save", async () => {
    const adapter = new MemoryStorageAdapter();
    const wrapper = mountEditor({ storage: adapter });
    await (wrapper.vm as unknown as EditorInstance).save();
    assert.equal(useSaveStore().state, "saved");
    assert.ok(wrapper.emitted("save"));
    const stored = await adapter.list();
    assert.equal(stored.length, 1);
  });

  it("auto saves when the interval elapses", async () => {
    const adapter = new MemoryStorageAdapter();
    mountEditor({
      storage: adapter,
      autoSave: true,
      autoSaveInterval: 500,
      initialValue: diagramFixture(),
    });
    await new Promise((resolve) => setTimeout(resolve, 560));
    const stored = await adapter.list();
    assert.equal(stored.length, 1);
  });

  it("does not start high-frequency saves for an interval below the minimum", async () => {
    const adapter = new MemoryStorageAdapter();
    mountEditor({
      storage: adapter,
      autoSave: true,
      autoSaveInterval: 10,
      initialValue: diagramFixture(),
    });
    await new Promise((resolve) => setTimeout(resolve, 80));
    assert.equal((await adapter.list()).length, 0);
  });

  it("activates the plugins and gives them the stores", async () => {
    let context: any;
    const plugin = {
      id: "demo",
      name: "Demo",
      version: "1.0.0",
      activate(ctx: any) {
        context = ctx;
      },
    };
    mountEditor({ plugins: [plugin] });
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.ok(context);
    assert.ok(context.diagramStore);
    assert.ok(context.ui);
    assert.ok(context.history);
  });

  it("runs a command that a plugin registered", async () => {
    let ran = false;
    const plugin = {
      id: "demo",
      name: "Demo",
      version: "1.0.0",
      activate(context: any) {
        context.registerCommand("demo:run", () => {
          ran = true;
        });
      },
    };
    const wrapper = mountEditor({ plugins: [plugin] });
    await new Promise((resolve) => setTimeout(resolve, 0));
    (wrapper.vm as unknown as EditorInstance).runCommand("demo:run");
    assert.equal(ran, true);
  });

  it("exports the SQL of the diagram", () => {
    const wrapper = mountEditor({ initialValue: diagramFixture() });
    const sql = (wrapper.vm as unknown as EditorInstance).exportSql();
    assert.ok(sql.includes("CREATE TABLE"));
    assert.ok(sql.includes("users"));
  });

  it("imports SQL into the diagram", () => {
    const wrapper = mountEditor();
    (wrapper.vm as unknown as EditorInstance).importSql(
      "CREATE TABLE products (id INTEGER PRIMARY KEY, name VARCHAR(20));",
      "mysql",
    );
    assert.equal(useDiagramStore().tables.length, 1);
    assert.equal(useDiagramStore().tables[0].name, "products");
  });

  it("changes the database of the diagram", async () => {
    const wrapper = mountEditor({ initialValue: diagramFixture() });
    await wrapper.setProps({ database: "postgres" });
    assert.equal(useDiagramStore().diagram.database, "postgres");
  });

  it("collapses the side panel instead of unmounting it (Q21)", async () => {
    const wrapper = mountEditor();
    assert.equal(useUIStore().sidebarOpen, true);

    useUIStore().toggleSidebar(false);
    await nextTick();

    const panel = wrapper.find('[data-side="left"]');
    assert.ok(panel.exists(), "the panel stays in the layout");
    assert.equal(
      panel.find('[data-testid="panel-content"]').attributes("aria-hidden"),
      "true",
    );
    assert.ok(
      panel.find('[data-testid="outline-rail"]').exists(),
      "the collapsed outline keeps its quick-view rail",
    );
    assert.equal(useSettingsStore().settings.panelLeftCollapsed, true);
    assert.equal(
      wrapper.find('[data-testid="outline-tree"]').exists(),
      true,
      "the outline keeps its state while the panel is collapsed",
    );

    // The preference is persisted, so the test restores it for the specs that
    // share this process.
    useUIStore().toggleSidebar(true);
    assert.equal(useSettingsStore().settings.panelLeftCollapsed, false);
  });

  it("follows the viewMode prop", async () => {
    const wrapper = mountEditor({ viewMode: "logical" });
    assert.equal(useViewStateStore().viewLayer, "logical");
    await wrapper.setProps({ viewMode: "physical" });
    assert.equal(useViewStateStore().viewLayer, "physical");
  });
});
