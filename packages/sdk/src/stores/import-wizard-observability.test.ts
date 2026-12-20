import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { createPinia, setActivePinia } from "pinia";
import { useDiagramStore } from "./diagram.ts";
import { useHistoryStore } from "./history.ts";
import { useImportWizardStore } from "./import-wizard.ts";
import { useLogStore } from "./log.ts";
import { useTraceStore } from "./trace.ts";

const SQL = "CREATE TABLE users (id INT NOT NULL, email VARCHAR(64), PRIMARY KEY (id));";

function setup() {
  const pinia = createPinia();
  setActivePinia(pinia);
  return {
    wizard: useImportWizardStore(),
    diagram: useDiagramStore(),
    history: useHistoryStore(),
    log: useLogStore(),
    trace: useTraceStore(),
  };
}

function readSql(wizard: ReturnType<typeof useImportWizardStore>, sql = SQL): void {
  wizard.begin("sql");
  wizard.text = sql;
  for (let step = 0; step < 4; step += 1) wizard.advance();
  assert.equal(wizard.step, "apply");
}

describe("import wizard observability", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it("records a successful applied import in the log and the trace counters", () => {
    const { wizard, diagram, history, log, trace } = setup();
    readSql(wizard);
    assert.equal(wizard.apply(), true);
    assert.equal(diagram.diagram.tables.length, 1);
    assert.equal(trace.counters["import.sql"]?.count, 1);
    assert.ok((trace.counters["import.sql"]?.lastMs ?? -1) >= 0);
    assert.equal(trace.counters["command.execute"]?.count, 1);
    const imported = log.entries.filter((entry) => entry.kind === "import");
    assert.equal(imported.length, 1);
    assert.equal(imported[0]!.name, "sql");
    assert.equal(imported[0]!.status, "success");
    assert.ok(typeof imported[0]!.durationMs === "number" && imported[0]!.durationMs >= 0);
    assert.equal(imported[0]!.detail, undefined);
    const command = log.entries.find((entry) => entry.kind === "command");
    assert.equal(command?.name, "Import sql");
    assert.equal(wizard.error, "");
    history.undo();
    assert.ok(log.entries.some((entry) => entry.kind === "import" && entry.status === "success"));
  });

  it("records an unapplied import as an error with its detail and no history step", () => {
    const { wizard, diagram, history, log, trace } = setup();
    diagram.addTable({
      id: "t_users",
      name: "users",
      x: 0,
      y: 0,
      fields: [],
      logical: { id: "l_users", name: "users", attributes: [] },
    } as never);
    history.clear();
    log.clear();
    trace.reset();
    const before = JSON.stringify(diagram.diagram.tables);
    wizard.begin("sql");
    wizard.text = SQL;
    for (let step = 0; step < 4; step += 1) wizard.advance();
    assert.equal(wizard.step, "conflict");
    assert.equal(wizard.apply(), false);
    assert.equal(JSON.stringify(diagram.diagram.tables), before);
    assert.equal(history.canUndo, false);
    assert.ok(wizard.error.length > 0);
    assert.equal(trace.counters["import.sql"]?.count, 1);
    assert.equal(trace.counters["command.execute"], undefined);
    const entry = log.entries.at(-1)!;
    assert.equal(entry.kind, "import");
    assert.equal(entry.name, "sql");
    assert.equal(entry.status, "error");
    assert.ok(entry.detail && entry.detail.length > 0);
    assert.ok(typeof entry.durationMs === "number" && entry.durationMs >= 0);
    assert.equal(log.entries.filter((item) => item.kind === "command").length, 0);
  });

  it("traces every applied wizard run separately and keeps earlier entries", () => {
    const { wizard, history, log, trace } = setup();
    readSql(wizard);
    assert.equal(wizard.apply(), true);
    readSql(wizard, "CREATE TABLE products (id INT NOT NULL, PRIMARY KEY (id));");
    assert.equal(wizard.apply(), true);
    assert.equal(trace.counters["import.sql"]?.count, 2);
    assert.equal(trace.counters["command.execute"]?.count, 2);
    assert.equal(log.entries.filter((entry) => entry.kind === "import" && entry.status === "success").length, 2);
    assert.equal(log.entries.filter((entry) => entry.kind === "command" && entry.name === "Import sql").length, 2);
    history.undo();
    history.undo();
    assert.equal(log.entries.filter((entry) => entry.kind === "import").length, 2);
  });

  it("names the trace metric after the imported format instead of always SQL", () => {
    const { wizard, diagram, log, trace } = setup();
    wizard.begin("dbml");
    wizard.text = ["Table products {", "  id integer [pk]", "}"].join(String.fromCharCode(10));
    for (let step = 0; step < 6 && wizard.step !== "apply"; step += 1) wizard.advance();
    assert.equal(wizard.step, "apply");
    assert.equal(wizard.apply(), true);
    assert.deepEqual(diagram.diagram.tables.map((table) => table.name), ["products"]);
    assert.equal(trace.counters["import.dbml"]?.count, 1);
    assert.equal(trace.counters["import.sql"], undefined);
    const entry = log.entries.find((item) => item.kind === "import");
    assert.equal(entry?.name, "dbml");
    assert.equal(entry?.status, "success");
    const command = log.entries.find((item) => item.kind === "command");
    assert.equal(command?.name, "Import dbml");
  });
});
