import { defineStore } from "pinia";
import { ref } from "vue";

/**
 * Runtime event log of the editor (design section 8.1: Log).
 *
 * The log is an append-only, bounded list of what happened while the editor
 * ran: undoable commands, saves, imports and exports. Unlike the history
 * tab it is not a mirror of the undo stack: undoing a command does not
 * remove its entry, and clearing the log never touches the history.
 */

/** The number of entries the log keeps (design section 8.3). */
export const LOG_MAX_ENTRIES = 1000;

export type LogEventKind = "command" | "save" | "import" | "export";
export type LogEventStatus = "success" | "error";

export interface LogEventInput {
  kind: LogEventKind;
  /** The operation name: a command description or a format key. */
  name: string;
  status?: LogEventStatus;
  durationMs?: number;
  detail?: string;
}

export interface LogEntry {
  id: number;
  kind: LogEventKind;
  name: string;
  status: LogEventStatus;
  timestamp: number;
  durationMs?: number;
  detail?: string;
}

export const useLogStore = defineStore("log", () => {
  const entries = ref<LogEntry[]>([]);
  let nextId = 1;

  /** Appends one event, dropping the oldest entries beyond the cap. */
  function record(input: LogEventInput): LogEntry {
    const entry: LogEntry = {
      id: nextId++,
      kind: input.kind,
      name: input.name,
      status: input.status ?? "success",
      timestamp: Date.now(),
    };
    if (input.durationMs !== undefined) entry.durationMs = input.durationMs;
    if (input.detail !== undefined) entry.detail = input.detail;
    entries.value.push(entry);
    if (entries.value.length > LOG_MAX_ENTRIES) {
      entries.value.splice(0, entries.value.length - LOG_MAX_ENTRIES);
    }
    return entry;
  }

  /** Records an undoable command that was applied to the diagram. */
  function recordCommand(description?: string): LogEntry {
    return record({ kind: "command", name: description ?? "" });
  }

  /** Empties the log; the editor history is untouched. */
  function clear(): void {
    entries.value = [];
  }

  return { entries, record, recordCommand, clear };
});

export type LogStore = ReturnType<typeof useLogStore>;
