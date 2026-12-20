<script setup lang="ts">
import { computed } from "vue";
import { t } from "../../i18n/index.ts";
import type { LogEntry } from "../../stores/log.ts";
import { useLogStore } from "../../stores/log.ts";
import classes from "./log-tab.module.css";

/**
 * The log tab of the bottom panel (design section 8.1).
 *
 * The tab lists runtime events recorded by the editor itself, newest first:
 * applied commands, saves, imports and exports with their outcome and
 * duration. It is not a mirror of the undo stack, so undoing a command does
 * not erase its line. The log is capped at 1000 entries; "Clear" empties the
 * log only and never touches the diagram or the undo history.
 */
defineOptions({ name: "DrawDBBottomPanelLogTab" });

const log = useLogStore();

/** The entries, newest first. The store already caps the retained list. */
const entries = computed<LogEntry[]>(() => log.entries.slice().reverse());

/** Millisecond durations with a readable, compact precision. */
function formatMs(value: number): string {
  if (value >= 100) return `${Math.round(value)} ms`;
  if (value >= 10) return `${(Math.round(value * 10) / 10).toFixed(1)} ms`;
  return `${(Math.round(value * 100) / 100).toFixed(2)} ms`;
}

/** The localized name of an event: command description or format action. */
function eventLabel(entry: LogEntry): string {
  if (entry.kind === "command") {
    return entry.name || t("history_command_fallback");
  }
  if (entry.kind === "save") return t("save");
  const format = entry.name.toUpperCase();
  return `${t(entry.kind)} ${format}`.trim();
}

/** One readable line: what happened, its outcome, detail and duration. */
function describe(entry: LogEntry): string {
  const parts = [eventLabel(entry)];
  if (entry.status === "error") {
    parts.push(`— ${t("bottom_log_failed")}`);
    if (entry.detail) parts.push(entry.detail);
  }
  if (entry.durationMs !== undefined) {
    parts.push(`· ${formatMs(entry.durationMs)}`);
  }
  return parts.join(" ");
}
</script>

<template>
  <div :class="classes.tabBody" data-testid="log-tab">
    <div :class="classes.toolbar">
      <button
        type="button"
        :class="classes.action"
        :disabled="entries.length === 0"
        data-testid="log-clear"
        @click="log.clear()"
      >
        {{ t("clear") }}
      </button>
    </div>
    <ul v-if="entries.length > 0" :class="classes.list" data-testid="log-list">
      <li
        v-for="entry in entries"
        :key="entry.id"
        :class="[classes.entry, entry.status === 'error' && classes.entryError]"
        :data-kind="entry.kind"
        :data-status="entry.status"
        data-testid="log-entry"
      >
        {{ describe(entry) }}
      </li>
    </ul>
    <p v-else :class="classes.empty" data-testid="log-empty">
      {{ t("bottom_log_empty") }}
    </p>
  </div>
</template>
