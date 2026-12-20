import type { LogEventKind, LogStore } from "../stores/log.ts";
import { nowMs } from "../stores/trace.ts";
import type { TraceMetric, TraceStore } from "../stores/trace.ts";

/** The kinds of runtime events recorded for editor operations. */
export type EditorOperationKind = Exclude<LogEventKind, "command">;

export interface EditorOperationRecorder {
  /** Runs a synchronous editor operation, traces it and logs its outcome. */
  run<T>(
    kind: EditorOperationKind,
    name: string,
    metric: TraceMetric,
    work: () => T,
  ): T;
  /** Runs an asynchronous editor operation, traces it and logs its outcome. */
  runAsync<T>(
    kind: EditorOperationKind,
    name: string,
    metric: TraceMetric,
    work: () => Promise<T>,
  ): Promise<T>;
}

function toError(cause: unknown): Error {
  return cause instanceof Error ? cause : new Error(String(cause));
}

/**
 * Connects an editor operation to the runtime log and the trace counters.
 *
 * The duration belongs to the operation itself and is only recorded once the
 * operation settles, whether it succeeded or threw. The thrown error keeps
 * propagating so the caller stays in charge of presenting the failure.
 */
export function createEditorOperationRecorder(
  log: LogStore,
  trace: TraceStore,
): EditorOperationRecorder {
  function succeeded(
    kind: EditorOperationKind,
    name: string,
    started: number,
  ): void {
    log.record({
      kind,
      name,
      status: "success",
      durationMs: Math.max(0, nowMs() - started),
    });
  }

  function failed(
    kind: EditorOperationKind,
    name: string,
    started: number,
    cause: unknown,
  ): void {
    log.record({
      kind,
      name,
      status: "error",
      durationMs: Math.max(0, nowMs() - started),
      detail: toError(cause).message,
    });
  }

  return {
    run(kind, name, metric, work) {
      const started = nowMs();
      try {
        const result = trace.measure(metric, work);
        succeeded(kind, name, started);
        return result;
      } catch (cause) {
        failed(kind, name, started, cause);
        throw cause;
      }
    },
    async runAsync(kind, name, metric, work) {
      const started = nowMs();
      try {
        const result = await trace.measureAsync(metric, work);
        succeeded(kind, name, started);
        return result;
      } catch (cause) {
        failed(kind, name, started, cause);
        throw cause;
      }
    },
  };
}
