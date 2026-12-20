<script setup lang="ts">
import { computed } from "vue";
import { t } from "../../i18n/index.ts";
import { useTraceStore } from "../../stores/trace.ts";
import classes from "./trace-tab.module.css";

/**
 * The trace tab of the bottom panel (design section 8, developer mode).
 *
 * It reports the live performance counters recorded by the editor itself:
 * canvas mount/patch durations, how long commands took to apply, undo and
 * redo, and saves, imports and exports. There is no mock data here; the
 * table is empty until real work has been measured. Clearing resets only
 * these counters, never the diagram or the log.
 */
defineOptions({ name: "DrawDBBottomPanelTraceTab" });

const trace = useTraceStore();
const rows = computed(() => trace.rows);

/** Human-readable labels for the metrics; unknown metrics stay verbatim. */
function metricLabel(name: string): string {
  switch (name) {
    case "canvas.render":
      return t("bottom_trace_canvas_render");
    case "command.execute":
      return t("bottom_trace_command_execute");
    case "command.undo":
      return t("undo");
    case "command.redo":
      return t("redo");
    case "save":
      return t("save");
    case "import.sql":
      return `${t("import")} SQL`;
    case "import.dbml":
      return `${t("import")} DBML`;
    case "import.json":
      return `${t("import")} JSON`;
    case "import.erwin":
      return `${t("import")} ${t("wizard_format_erwin")}`;
    case "export.sql":
      return `${t("export")} SQL`;
    case "export.dbml":
      return `${t("export")} DBML`;
    case "export.json":
      return `${t("export")} JSON`;
    default:
      return name;
  }
}

/** Milliseconds with enough precision to see sub-millisecond work. */
function formatMs(value: number): string {
  if (value >= 100) return `${Math.round(value)} ms`;
  if (value >= 10) return `${(Math.round(value * 10) / 10).toFixed(1)} ms`;
  return `${(Math.round(value * 100) / 100).toFixed(2)} ms`;
}
</script>

<template>
  <div :class="classes.tabBody" data-testid="trace-tab">
    <div :class="classes.toolbar">
      <button
        type="button"
        :class="classes.action"
        :disabled="rows.length === 0"
        data-testid="trace-clear"
        @click="trace.reset()"
      >
        {{ t("clear") }}
      </button>
    </div>
    <table
      v-if="rows.length > 0"
      :class="classes.table"
      data-testid="trace-table"
    >
      <thead>
        <tr>
          <th scope="col" :class="classes.metricCell">
            {{ t("bottom_trace_col_metric") }}
          </th>
          <th scope="col" :class="classes.numberCell">
            {{ t("bottom_trace_col_count") }}
          </th>
          <th scope="col" :class="classes.numberCell">
            {{ t("bottom_trace_col_last") }}
          </th>
          <th scope="col" :class="classes.numberCell">
            {{ t("bottom_trace_col_avg") }}
          </th>
          <th scope="col" :class="classes.numberCell">
            {{ t("bottom_trace_col_max") }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="row in rows"
          :key="row.name"
          :data-metric="row.name"
          data-testid="trace-row"
        >
          <th scope="row" :class="classes.metricCell">
            {{ metricLabel(row.name) }}
          </th>
          <td :class="classes.numberCell" data-testid="trace-count">
            {{ row.count }}
          </td>
          <td :class="classes.numberCell" data-testid="trace-last">
            {{ formatMs(row.lastMs) }}
          </td>
          <td :class="classes.numberCell" data-testid="trace-avg">
            {{ formatMs(row.avgMs) }}
          </td>
          <td :class="classes.numberCell" data-testid="trace-max">
            {{ formatMs(row.maxMs) }}
          </td>
        </tr>
      </tbody>
    </table>
    <p v-else :class="classes.empty" data-testid="trace-empty">
      {{ t("bottom_trace_empty") }}
    </p>
  </div>
</template>
