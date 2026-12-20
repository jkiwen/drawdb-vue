<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { t } from "../../i18n/index.ts";
import { useViewStateStore } from "../../stores/view-state.ts";
import OutlineIcon from "./OutlineIcon.vue";
import OutlineTree from "./OutlineTree.vue";
import { categoryIconOf } from "./outline-icons.ts";
import {
  CATEGORY_LABEL_KEYS,
  categoriesOf,
  type OutlineCategoryKey,
} from "./outline-nodes.ts";
import type {
  OutlineAreaAssignment,
  OutlineFocusTarget,
} from "../../composables/use-outline-integration.ts";
import classes from "./outline-rail.module.css";

/**
 * The quick-view rail of a collapsed outline (design ruling Q4).
 *
 * The rail keeps one icon per category of the current layer. Clicking an icon
 * opens a flyout with that category's tree; clicking the canvas, pressing
 * Escape, picking another icon or closing the flyout dismisses it. The tree
 * inside the flyout shares the outline's store wiring, so a selection still
 * highlights on the canvas and a drop still asks the host to move the table.
 */
const emit = defineEmits<{
  focus: [payload: OutlineFocusTarget];
  "assign-to-area": [payload: OutlineAreaAssignment];
}>();

const viewState = useViewStateStore();
const rootRef = ref<HTMLElement | null>(null);
const active = ref<OutlineCategoryKey | null>(null);

const categories = computed(() => categoriesOf(viewState.viewLayer));
const activeLabel = computed(() =>
  active.value ? t(CATEGORY_LABEL_KEYS[active.value]) : "",
);

watch(
  () => viewState.viewLayer,
  () => {
    active.value = null;
  },
);

function toggle(category: OutlineCategoryKey): void {
  active.value = active.value === category ? null : category;
}

function close(): void {
  active.value = null;
}

function forwardFocus(payload: OutlineFocusTarget): void {
  emit("focus", payload);
  close();
}

function forwardAssignment(payload: OutlineAreaAssignment): void {
  emit("assign-to-area", payload);
  close();
}

/** A press anywhere outside the rail and its flyout — the canvas included — closes it. */
function onPointerDown(event: Event): void {
  if (!active.value) return;
  const target = event.target;
  if (target instanceof Node && rootRef.value?.contains(target)) return;
  close();
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === "Escape" && active.value) close();
}

onMounted(() => {
  document.addEventListener("pointerdown", onPointerDown, true);
  document.addEventListener("keydown", onKeydown);
});

onBeforeUnmount(() => {
  document.removeEventListener("pointerdown", onPointerDown, true);
  document.removeEventListener("keydown", onKeydown);
});
</script>

<template>
  <div ref="rootRef" :class="classes.railRoot" data-testid="outline-rail">
    <nav :class="classes.rail" :aria-label="t('sidebar')">
      <button
        v-for="category in categories"
        :key="category"
        type="button"
        :class="[classes.railButton, active === category && classes.railButtonActive]"
        :aria-label="t(CATEGORY_LABEL_KEYS[category])"
        :title="t(CATEGORY_LABEL_KEYS[category])"
        :aria-expanded="active === category"
        :aria-controls="active === category ? 'ddb-outline-rail-flyout' : undefined"
        :data-testid="`outline-rail-${category}`"
        @click="toggle(category)"
      >
        <OutlineIcon :name="categoryIconOf(category)" :class="classes.railIcon" />
      </button>
    </nav>
    <div
      v-if="active"
      id="ddb-outline-rail-flyout"
      :class="classes.flyout"
      role="dialog"
      :aria-label="activeLabel"
      data-testid="outline-rail-flyout"
    >
      <div :class="classes.flyoutHeader">
        <span :class="classes.flyoutTitle">{{ activeLabel }}</span>
        <button
          type="button"
          :class="classes.close"
          :aria-label="t('close')"
          :title="t('close')"
          data-testid="outline-rail-close"
          @click="close"
        >
          ×
        </button>
      </div>
      <div :class="classes.flyoutBody">
        <OutlineTree
          :category="active"
          @focus="forwardFocus"
          @assign-to-area="forwardAssignment"
        />
      </div>
    </div>
  </div>
</template>
