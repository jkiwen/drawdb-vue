<script setup lang="ts">
/**
 * The layout group (design 6.3): Grid, Flow and Auto (Flow) applied to the
 * tables of the scope. The selection wins over the whole canvas (ruling Q1)
 * and locked tables never move (ruling Q6), so the group greys when the
 * scope has no movable table left.
 *
 * Grid and Flow are the pure layouts of the core; Auto is the dagre pass the
 * header button has always used, which keeps the relationships straight.
 *
 * Laying out a large diagram is destructive to the hand-tuned positions, so
 * a layout that would move more than `LARGE_LAYOUT_THRESHOLD` tables asks
 * for an explicit confirmation first (plan Task 4, the "确认" dialog).
 */
import { computed, ref } from "vue";
import { t } from "../../i18n/index.ts";
import { useDiagramStore } from "../../stores/diagram.ts";
import { useUIStore } from "../../stores/ui.ts";
import ToolbarButton from "./ToolbarButton.vue";
import classes from "./toolbar.module.css";

const diagram = useDiagramStore();
const ui = useUIStore();

/** The tables the layout would move: the selection, or every unlocked one. */
const targets = computed(() => diagram.targetTables(ui.selectedTableIds));

const LAYOUTS = [
  { kind: "grid", icon: "layout-grid", titleKey: "layout_grid", testid: "toolbar-layout-grid" },
  { kind: "flow", icon: "layout-flow", titleKey: "layout_flow", testid: "toolbar-layout-flow" },
] as const;

type LayoutKind = (typeof LAYOUTS)[number]["kind"] | "auto";

/** Lay out more tables than this only after an explicit confirmation. */
const LARGE_LAYOUT_THRESHOLD = 50;

const movable = computed(() => targets.value.length > 0);

/** The layout waiting for the confirmation of a large scope, if any. */
const pending = ref<LayoutKind | null>(null);

function request(kind: LayoutKind): void {
  if (targets.value.length > LARGE_LAYOUT_THRESHOLD) {
    pending.value = kind;
    return;
  }
  apply(kind);
}

function apply(kind: LayoutKind): void {
  pending.value = null;
  if (kind === "auto") {
    diagram.autoArrange();
    return;
  }
  diagram.layoutTables(kind, ui.selectedTableIds);
}

function dismiss(): void {
  pending.value = null;
}
</script>

<template>
  <div :class="classes.group" role="group" :aria-label="t('layout_group')" data-testid="toolbar-layout">
    <ToolbarButton
      v-for="layout of LAYOUTS"
      :key="layout.kind"
      :icon="layout.icon"
      :title="t(layout.titleKey)"
      :testid="layout.testid"
      :disabled="!movable"
      @click="request(layout.kind)"
    />
    <ToolbarButton
      icon="layout-auto"
      :title="t('layout_auto')"
      testid="toolbar-layout-auto"
      :disabled="!movable"
      @click="request('auto')"
    />
    <div
      v-if="pending"
      :class="classes.overlay"
      data-testid="layout-confirm"
      role="dialog"
      aria-modal="true"
      :aria-label="t('layout_confirm_title')"
      @keydown.esc="dismiss"
    >
      <div :class="classes.dialog">
        <h2 :class="classes.dialogTitle">{{ t("layout_confirm_title") }}</h2>
        <p :class="classes.dialogMessage">
          {{ t("layout_confirm_message", { count: targets.length }) }}
        </p>
        <div :class="classes.dialogActions">
          <button
            type="button"
            :class="classes.dialogButton"
            data-testid="layout-confirm-cancel"
            @click="dismiss"
          >
            {{ t("cancel") }}
          </button>
          <button
            type="button"
            :class="[classes.dialogButton, classes.dialogPrimary]"
            data-testid="layout-confirm-apply"
            @click="apply(pending)"
          >
            {{ t("confirm") }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
