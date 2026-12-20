import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { mount } from "@vue/test-utils";
import type { VueWrapper } from "@vue/test-utils";
import { nextTick } from "vue";
import { createPinia, setActivePinia } from "pinia";
import type { Pinia } from "pinia";
import { MemoryStorageAdapter } from "@drawdb/core";
import type { Diagram } from "@drawdb/core";
import DrawDBEditor from "./DrawDBEditor.vue";
import { useDiagramStore } from "../stores/diagram.ts";
import { useHistoryStore } from "../stores/history.ts";
import { useLogStore } from "../stores/log.ts";
import { useSaveStore } from "../stores/save.ts";
import { useTraceStore } from "../stores/trace.ts";
import { naive } from "../../../../scripts/naive-ui-mock.mjs";

const mounted: VueWrapper[] = [];
afterEach(() => {
  while (mounted.length > 0) mounted.pop()!.unmount();
});

interface EditorInstance {
  save(): Promise<void>;
  exportSql(): string;
  exportDbml(): string;
  exportJson(): string;
  importSql(sql: string, database?: string): Diagram;
}

function diagramFixture(): Diagram {
  const table = (id: string, name: string, x: number) => ({
    id,
    name,
    x,
    y: 0,
    logical: {
      id: `l_${id}`,
      name,
      attributes: [{ id: `a_${id}`, name: "id", logicalType: { family: "integer" as const }, fieldId: `f_${id}` }],
    },
    fields: [{ id: `f_${id}`, name: "id", fieldType: { type: "INTEGER" }, fieldTypeSource: "explicit" as const }],
    primaryKey: { id: `pk_${id}`, name: `PK_${name}`, logicalName: `PK_${name}`, columns: [{ fieldId: `f_${id}` }] },
  });
  return {
    id: "d1",
    title: "shop",
    database: "mysql",
    tables: [table("t1", "users", 0), table("t2", "orders", 300)],
    relationships: [],
    notes: [],
    subjectAreas: [],
    types: [],
    enums: [],
    views: [],
    metadata: {},
  };
}

describe("DrawDBEditor observability: real log and trace events", () => {
  let pinia: Pinia;
  beforeEach(() => {
    localStorage.clear();
    pinia = createPinia();
    setActivePinia(pinia);
  });

  function mountEditor(props: Record<string, unknown> = {}) {
    const wrapper = mount(DrawDBEditor, { props, global: { plugins: [pinia, naive] } });
    mounted.push(wrapper);
    return wrapper;
  }

  it("hides the trace tab unless the host opts into developer mode through chrome", () => {
    const regular = mountEditor({ initialValue: diagramFixture() });
    assert.ok(regular.find('[data-testid="bottom-panel"]').exists());
    assert.ok(!regular.find('[data-testid="tab-trace"]').exists());
    const developer = mountEditor({ initialValue: diagramFixture(), chrome: { devMode: true } });
    assert.ok(developer.find('[data-testid="tab-trace"]').exists());
    assert.ok(!developer.find('[data-testid="placeholder-tab"]').exists());
  });

  it("records export, save and import as real operations and renders the counters", async () => {
    const adapter = new MemoryStorageAdapter();
    const wrapper = mountEditor({ initialValue: diagramFixture(), storage: adapter, chrome: { devMode: true } });
    const vm = wrapper.vm as unknown as EditorInstance;
    const log = useLogStore();
    const trace = useTraceStore();
    const count = (name: string): number => trace.counters[name]?.count ?? 0;

    const sqlBefore = count("export.sql");
    assert.ok(vm.exportSql().includes("CREATE TABLE"));
    assert.equal(count("export.sql"), sqlBefore + 1);
    const sqlEvent = log.entries.at(-1)!;
    assert.equal(sqlEvent.kind, "export");
    assert.equal(sqlEvent.name, "sql");
    assert.equal(sqlEvent.status, "success");
    assert.ok(typeof sqlEvent.durationMs === "number" && sqlEvent.durationMs >= 0);
    const dbmlBefore = count("export.dbml");
    assert.ok(vm.exportDbml().includes("Table"));
    assert.equal(count("export.dbml"), dbmlBefore + 1);
    assert.equal(log.entries.at(-1)!.kind, "export");
    assert.equal(log.entries.at(-1)!.name, "dbml");
    const jsonBefore = count("export.json");
    assert.ok(vm.exportJson().includes("shop"));
    assert.equal(count("export.json"), jsonBefore + 1);
    assert.equal(log.entries.at(-1)!.kind, "export");
    assert.equal(log.entries.at(-1)!.name, "json");

    const saveBefore = count("save");
    await vm.save();
    assert.equal(useSaveStore().state, "saved");
    assert.equal(count("save"), saveBefore + 1);
    const saveEvent = log.entries.at(-1)!;
    assert.equal(saveEvent.kind, "save");
    assert.equal(saveEvent.name, "save");
    assert.equal(saveEvent.status, "success");
    assert.ok(typeof saveEvent.durationMs === "number" && saveEvent.durationMs >= 0);
    assert.equal((await adapter.list()).length, 1);

    const importBefore = count("import.sql");
    vm.importSql("CREATE TABLE products (id INT NOT NULL, PRIMARY KEY (id));", "mysql");
    assert.equal(count("import.sql"), importBefore + 1);
    const importEvent = log.entries.at(-1)!;
    assert.equal(importEvent.kind, "import");
    assert.equal(importEvent.name, "sql");
    assert.equal(importEvent.status, "success");
    assert.ok(typeof importEvent.durationMs === "number" && importEvent.durationMs >= 0);
    assert.deepEqual(useDiagramStore().diagram.tables.map((table) => table.name), ["products"]);

    await wrapper.find('[data-testid="tab-trace"]').trigger("click");
    await nextTick();
    assert.ok(wrapper.find('[data-testid="trace-table"]').exists());
    for (const metric of ["export.sql", "export.dbml", "export.json", "save", "import.sql"]) {
      const row = wrapper.find(`[data-testid="trace-row"][data-metric="${metric}"]`);
      assert.ok(row.exists(), `trace row ${metric}`);
      const expected = metric === "export.sql" ? 1 : trace.counters[metric]!.count;
      assert.equal(row.find('[data-testid="trace-count"]').text(), String(expected));
    }
    assert.ok(wrapper.find('[data-testid="trace-row"][data-metric="canvas.render"]').exists());
    await wrapper.find('[data-testid="tab-log"]').trigger("click");
    await nextTick();
    const logged = wrapper.findAll('[data-testid="log-entry"]').map((entry) => entry.text());
    for (const text of ["Export SQL", "Export DBML", "Export JSON", "Save", "Import SQL"]) {
      assert.ok(logged.some((line) => line.includes(text)), `log contains ${text}`);
    }
  });

  it("logs failed imports and failed saves as errors without hiding their trace counts", async () => {
    const adapter = new MemoryStorageAdapter();
    adapter.save = async () => {
      throw new Error("disk full");
    };
    const wrapper = mountEditor({ initialValue: diagramFixture(), storage: adapter, chrome: { devMode: true } });
    const vm = wrapper.vm as unknown as EditorInstance;
    const log = useLogStore();
    const trace = useTraceStore();
    const count = (name: string): number => trace.counters[name]?.count ?? 0;
    const tablesBefore = JSON.stringify(useDiagramStore().diagram.tables);

    const importBefore = count("import.sql");
    assert.throws(() => vm.importSql("THIS IS NOT SQL", "mysql"));
    assert.equal(count("import.sql"), importBefore + 1);
    const failedImport = log.entries.at(-1)!;
    assert.equal(failedImport.kind, "import");
    assert.equal(failedImport.status, "error");
    assert.ok(typeof failedImport.detail === "string" && failedImport.detail.length > 0);
    assert.ok(typeof failedImport.durationMs === "number" && failedImport.durationMs >= 0);
    assert.equal(JSON.stringify(useDiagramStore().diagram.tables), tablesBefore);

    const saveBefore = count("save");
    await vm.save();
    assert.equal(count("save"), saveBefore + 1);
    const failedSave = log.entries.at(-1)!;
    assert.equal(failedSave.kind, "save");
    assert.equal(failedSave.name, "save");
    assert.equal(failedSave.status, "error");
    assert.ok(failedSave.detail?.includes("disk full"));
    assert.ok(typeof failedSave.durationMs === "number" && failedSave.durationMs >= 0);
    assert.equal(useSaveStore().state, "error");

    await wrapper.find('[data-testid="tab-log"]').trigger("click");
    await nextTick();
    const entries = wrapper.findAll('[data-testid="log-entry"]');
    assert.ok(entries.some((entry) => entry.attributes("data-kind") === "import" && entry.attributes("data-status") === "error"));
    assert.ok(entries.some((entry) => entry.attributes("data-kind") === "save" && entry.attributes("data-status") === "error"));
    assert.ok(entries.some((entry) => entry.text().includes("disk full")));
  });

  it("keeps logged commands when they are undone and clears only the log view", async () => {
    const wrapper = mountEditor({ initialValue: diagramFixture(), chrome: { devMode: true } });
    const history = useHistoryStore();
    const log = useLogStore();
    const trace = useTraceStore();
    let applied = 0;
    history.execute({
      description: "Rename table",
      execute: () => { applied += 1; },
      undo: () => { applied -= 1; },
    });
    assert.equal(trace.counters["command.execute"]?.count, 1);
    assert.ok(log.entries.some((entry) => entry.kind === "command" && entry.name === "Rename table"));
    history.undo();
    assert.equal(trace.counters["command.undo"]?.count, 1);
    assert.equal(applied, 0);
    assert.ok(log.entries.some((entry) => entry.kind === "command" && entry.name === "Rename table"));
    history.redo();
    assert.equal(trace.counters["command.redo"]?.count, 1);
    assert.equal(applied, 1);
    await wrapper.find('[data-testid="tab-trace"]').trigger("click");
    await nextTick();
    assert.equal(wrapper.find('[data-testid="trace-row"][data-metric="command.execute"] [data-testid="trace-count"]').text(), "1");
    assert.equal(wrapper.find('[data-testid="trace-row"][data-metric="command.undo"] [data-testid="trace-count"]').text(), "1");
    assert.equal(wrapper.find('[data-testid="trace-row"][data-metric="command.redo"] [data-testid="trace-count"]').text(), "1");
    await wrapper.find('[data-testid="tab-log"]').trigger("click");
    await nextTick();
    assert.ok(wrapper.text().includes("Rename table"));
    await wrapper.find('[data-testid="log-clear"]').trigger("click");
    assert.ok(wrapper.find('[data-testid="log-empty"]').exists());
    assert.equal(log.entries.length, 0);
    assert.equal(history.canUndo, true);
  });
});
