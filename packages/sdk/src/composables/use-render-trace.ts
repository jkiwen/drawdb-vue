import { onBeforeUpdate, onMounted, onUpdated } from "vue";
import { nowMs, useTraceStore } from "../stores/trace.ts";

/**
 * Records how long a component takes to mount and to patch.
 *
 * Used by the canvas: the initial measurement runs from setup until the
 * component is mounted, later measurements cover each reactive update from
 * `onBeforeUpdate` until `onUpdated`. This is the real rendering work the
 * Trace tab reports under `name`, not an estimate.
 */
export function useRenderTrace(name: string): void {
  const trace = useTraceStore();
  const startedAt = nowMs();
  let updateStartedAt: number | undefined;

  onMounted(() => {
    trace.record(name, nowMs() - startedAt);
  });

  onBeforeUpdate(() => {
    updateStartedAt = nowMs();
  });

  onUpdated(() => {
    if (updateStartedAt !== undefined) {
      trace.record(name, nowMs() - updateStartedAt);
      updateStartedAt = undefined;
    }
  });
}
