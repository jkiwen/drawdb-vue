import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { createPinia, setActivePinia } from "pinia";
import type { Pinia } from "pinia";
import { mount } from "@vue/test-utils";
import type { VueWrapper } from "@vue/test-utils";
import { nextTick } from "vue";
import { useLogStore } from "../../stores/log.ts";
import { useTraceStore } from "../../stores/trace.ts";
import TraceTab from "./TraceTab.vue";

const mounted: VueWrapper[] = [];
afterEach(() => {
  while (mounted.length > 0) mounted.pop()!.unmount();
});

describe("TraceTab real counters", () => {
  let pinia: Pinia;

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
  });

  function mountTrace(): VueWrapper {
    const wrapper = mount(TraceTab, { global: { plugins: [pinia] } });
    mounted.push(wrapper);
    return wrapper;
  }

  it("shows an empty state until the editor has measured real work", () => {
    const wrapper = mountTrace();
    assert.ok(wrapper.find('[data-testid="trace-empty"]').exists());
    assert.ok(!wrapper.find('[data-testid="trace-table"]').exists());
    assert.equal(wrapper.find('[data-testid="trace-clear"]').attributes("disabled"), "");
  });

  it("renders aggregated count, last, average and max per metric with readable labels", () => {
    const trace = useTraceStore();
    trace.record("canvas.render", 10);
    trace.record("canvas.render", 30);
    trace.record("command.execute", 4);
    trace.record("command.undo", 1);
    trace.record("command.redo", 2);
    trace.record("save", 8);
    trace.record("import.sql", 3);
    trace.record("import.dbml", 6);
    trace.record("import.json", 7);
    trace.record("import.erwin", 9);
    trace.record("export.sql", 5);
    trace.record("export.dbml", 11);
    trace.record("export.json", 12);
    trace.record("custom.metric", 13);
    const wrapper = mountTrace();
    assert.ok(wrapper.find('[data-testid="trace-table"]').exists());
    assert.ok(!wrapper.find('[data-testid="trace-empty"]').exists());
    const row = (metric: string) => wrapper.find(`[data-testid="trace-row"][data-metric="${metric}"]`);
    assert.equal(row("canvas.render").find('[data-testid="trace-count"]').text(), "2");
    assert.equal(row("canvas.render").find('[data-testid="trace-last"]').text(), "30.0 ms");
    assert.equal(row("canvas.render").find('[data-testid="trace-avg"]').text(), "20.0 ms");
    assert.equal(row("canvas.render").find('[data-testid="trace-max"]').text(), "30.0 ms");
    assert.equal(row("command.execute").find("th").text(), "Command execution");
    assert.equal(row("command.execute").find('[data-testid="trace-count"]').text(), "1");
    const labels: Record<string, string> = {
      "import.sql": "Import SQL",
      "import.dbml": "Import DBML",
      "import.json": "Import JSON",
      "import.erwin": "Import erwin XML",
      "export.sql": "Export SQL",
      "export.dbml": "Export DBML",
      "export.json": "Export JSON",
      "command.undo": "Undo",
      "command.redo": "Redo",
      "save": "Save",
      "custom.metric": "custom.metric",
    };
    for (const [metric, label] of Object.entries(labels)) {
      assert.equal(row(metric).find("th").text(), label, metric);
    }
    assert.equal(wrapper.findAll('[data-testid="trace-row"]').length, 13);
  });

  it("clears only the measured counters and leaves the runtime log intact", async () => {
    const trace = useTraceStore();
    const log = useLogStore();
    trace.measure("save", () => 42);
    log.record({ kind: "save", name: "save", status: "success", durationMs: 1 });
    const wrapper = mountTrace();
    assert.equal(trace.counters["save"]?.count, 1);
    assert.equal(trace.samples.length, 1);
    await wrapper.find('[data-testid="trace-clear"]').trigger("click");
    await nextTick();
    assert.equal(trace.counters["save"], undefined);
    assert.equal(trace.samples.length, 0);
    assert.ok(wrapper.find('[data-testid="trace-empty"]').exists());
    assert.equal(log.entries.length, 1);
    assert.equal(wrapper.find('[data-testid="trace-clear"]').attributes("disabled"), "");
  });
});
