import { defineStore } from "pinia";
import { computed, reactive, ref } from "vue";

/**
 * Runtime performance counters of the editor (design section 8: Trace).
 *
 * Every measurement is real work timed by the code that performs it:
 * canvas renders, history operations and the save/import/export commands.
 * The store keeps aggregated counters per metric plus a bounded sample log
 * for diagnostics. Nothing here is simulated or environment-dependent.
 */

/** The number of raw samples kept for diagnostics. */
export const TRACE_SAMPLE_LIMIT = 1000;

/** The metric names recorded by the editor. */
export type TraceMetric =
  | "canvas.render"
  | "command.execute"
  | "command.undo"
  | "command.redo"
  | "save"
  | "import.sql"
  | "import.dbml"
  | "import.json"
  | "import.erwin"
  | "export.sql"
  | "export.dbml"
  | "export.json";

export interface TraceSample {
  name: string;
  durationMs: number;
  timestamp: number;
}

export interface TraceCounter {
  name: string;
  count: number;
  lastMs: number;
  totalMs: number;
  avgMs: number;
  maxMs: number;
}

/** A monotonic-enough clock: `performance.now()` when the runtime has it. */
export function nowMs(): number {
  return typeof performance !== "undefined" &&
    typeof performance.now === "function"
    ? performance.now()
    : Date.now();
}

function sanitize(durationMs: number): number {
  return Number.isFinite(durationMs) && durationMs > 0 ? durationMs : 0;
}

export const useTraceStore = defineStore("trace", () => {
  const samples = ref<TraceSample[]>([]);
  const counters = reactive<Record<string, TraceCounter>>({});

  /** Adds one completed measurement to the counters and the sample log. */
  function record(name: string, durationMs: number): void {
    const ms = sanitize(durationMs);
    const counter = counters[name] ?? {
      name,
      count: 0,
      lastMs: 0,
      totalMs: 0,
      avgMs: 0,
      maxMs: 0,
    };
    counter.count += 1;
    counter.lastMs = ms;
    counter.totalMs += ms;
    counter.avgMs = counter.totalMs / counter.count;
    counter.maxMs = Math.max(counter.maxMs, ms);
    counters[name] = counter;
    samples.value.push({ name, durationMs: ms, timestamp: Date.now() });
    if (samples.value.length > TRACE_SAMPLE_LIMIT) {
      samples.value.splice(0, samples.value.length - TRACE_SAMPLE_LIMIT);
    }
  }

  /** Runs `run`, times it, records the duration and returns its result. */
  function measure<T>(name: string, run: () => T): T {
    const start = nowMs();
    try {
      return run();
    } finally {
      record(name, nowMs() - start);
    }
  }

  /** Awaitable variant of `measure` for asynchronous operations. */
  async function measureAsync<T>(name: string, run: () => Promise<T>): Promise<T> {
    const start = nowMs();
    try {
      return await run();
    } finally {
      record(name, nowMs() - start);
    }
  }

  function reset(): void {
    samples.value = [];
    for (const key of Object.keys(counters)) {
      delete counters[key];
    }
  }

  /** The counters as a stable, name-sorted list for the trace table. */
  const rows = computed<TraceCounter[]>(() =>
    Object.values(counters)
      .map((counter) => ({ ...counter }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  );

  return { samples, counters, rows, record, measure, measureAsync, reset };
});

export type TraceStore = ReturnType<typeof useTraceStore>;
