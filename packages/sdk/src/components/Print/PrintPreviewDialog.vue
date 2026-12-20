<script setup lang="ts">
/**
 * The print preview (ruling Q8): the sheets the browser prints, page by page.
 *
 * Reading order remains the default. The canvas layout keeps the diagrams'
 * positions and 1:1 sizes. A watermark can be stamped on every page, and the
 * PDF entry opens the browser's print-to-PDF path without another dependency.
 * The dialog is teleported to the body so the print stylesheet can hide every
 * other part of the application and leave only the sheets.
 */
import { computed, ref, watch } from "vue";
import type { Table } from "@drawdb/core";
import { t } from "../../i18n/index.ts";
import { useSettingsStore } from "../../stores/settings.ts";
import { A4, PRINT_MARGIN, printPages } from "./print-layout.ts";
import classes from "./print.module.css";

const props = withDefaults(
  defineProps<{
    open: boolean;
    tables: Table[];
  }>(),
  { tables: () => [] },
);

const emit = defineEmits<{ "update:open": [value: boolean] }>();
const settingsStore = useSettingsStore();
const pages = computed(() =>
  printPages(props.tables, { layout: settingsStore.settings.printLayout }),
);
const watermark = computed(() => settingsStore.settings.printWatermark.trim());
const WATERMARK_MARKS = Array.from({ length: 24 }, (_unused, at) => at);
const page = ref(0);

/** Closes the dialog, which the host mirrors through its own open state. */
function close(): void {
  emit("update:open", false);
}

/** Steps through the pages, wrapping at either end. */
function step(delta: number): void {
  const total = pages.value.length;
  if (total === 0) return;
  page.value = (page.value + delta + total) % total;
}

/** Persists the sheet layout chosen in the preview. */
function setLayout(event: Event): void {
  const value = (event.target as HTMLSelectElement).value;
  if (value === "flow" || value === "canvas") {
    settingsStore.update({ printLayout: value });
  }
}

/** Persists the watermark typed in the preview, bounded to a readable length. */
function setWatermark(event: Event): void {
  settingsStore.update({ printWatermark: (event.target as HTMLInputElement).value.slice(0, 120) });
}

/** Hands every sheet to the browser; the dialog stays open behind the print dialog. */
function print(): void {
  if (typeof window !== "undefined" && typeof window.print === "function") {
    window.print();
  }
}

/** PDF export goes through the same browser dialog, with Save as PDF as target. */
function exportPdf(): void {
  print();
}

watch(
  () => [props.open, pages.value.length],
  () => {
    page.value = 0;
  },
);
</script>

<template>
  <Teleport to="body">
    <div v-if="open" :class="classes.backdrop" data-testid="print-preview" data-ddb-print-root>
      <section :class="classes.sheet" role="dialog" :aria-label="t('file_print_preview')">
        <header :class="classes.header">
          <h2 :class="classes.title">{{ t("file_print_preview") }}</h2>
          <div :class="classes.actions">
            <button type="button" :class="classes.button" data-testid="print-previous" @click="step(-1)">
              ‹
            </button>
            <span :class="classes.counter" data-testid="print-page">
              {{ pages.length === 0 ? 0 : page + 1 }} / {{ pages.length }}
            </span>
            <button type="button" :class="classes.button" data-testid="print-next" @click="step(1)">
              ›
            </button>
            <button type="button" :class="[classes.button, classes.primary]" data-testid="print-run" @click="print">
              {{ t("file_print") }}
            </button>
            <button type="button" :class="classes.button" data-testid="print-close" @click="close">
              {{ t("close") }}
            </button>
          </div>
        </header>

        <div :class="classes.controls">
          <label :class="classes.option">
            <span>{{ t("layout_group") }}</span>
            <select
              :class="classes.select"
              data-testid="print-layout"
              :value="settingsStore.settings.printLayout"
              @change="setLayout"
            >
              <option value="flow">{{ t("print_layout_flow") }}</option>
              <option value="canvas">{{ t("print_layout_canvas") }}</option>
            </select>
          </label>
          <label :class="classes.option">
            <span>{{ t("print_watermark") }}</span>
            <input
              :class="classes.input"
              type="text"
              maxlength="120"
              data-testid="print-watermark-input"
              :value="settingsStore.settings.printWatermark"
              :placeholder="t('print_watermark')"
              @input="setWatermark"
            />
          </label>
          <button
            type="button"
            :class="[classes.button, classes.primary]"
            data-testid="print-export-pdf"
            @click="exportPdf"
          >
            {{ t("print_export_pdf") }}
          </button>
        </div>
        <p :class="classes.hint" data-testid="print-pdf-hint">{{ t("print_pdf_hint") }}</p>

        <p v-if="pages.length === 0" :class="classes.empty" data-testid="print-empty">
          {{ t("edit_panel_empty_none") }}
        </p>

        <div v-else :class="classes.pages">
          <div
            v-for="sheet of pages"
            :key="sheet.index"
            :class="[classes.page, sheet.index !== page && classes.pageInactive]"
            :style="{
              width: `${A4.width}px`,
              height: `${A4.height}px`,
              padding: `${PRINT_MARGIN}px`,
            }"
            :data-page="sheet.index + 1"
            :data-testid="sheet.index === page ? 'print-sheet' : 'print-sheet-offscreen'"
          >
            <div :class="classes.printArea" :style="{ inset: `${PRINT_MARGIN}px` }">
              <article
                v-for="box of sheet.boxes"
                :key="String(box.table.id)"
                :class="[classes.box, box.layout === 'canvas' && classes.canvasBox]"
                :data-layout="box.layout ?? 'flow'"
                :style="{
                  left: `${box.x - PRINT_MARGIN}px`,
                  top: `${box.y - PRINT_MARGIN}px`,
                  width: `${box.width}px`,
                  height: `${box.height}px`,
                }"
                :data-testid="`print-box-${box.table.id}`"
              >
                <h3 :class="[classes.boxTitle, box.layout === 'canvas' && classes.canvasTitle]">
                  {{ box.table.name }}
                </h3>
                <p
                  v-for="(line, at) of box.lines"
                  :key="at"
                  :class="[classes.boxLine, box.layout === 'canvas' && classes.canvasLine]"
                >
                  {{ line }}
                </p>
              </article>
            </div>
            <div v-if="watermark" :class="classes.watermark" data-testid="print-watermark" aria-hidden="true">
              <span v-for="mark in WATERMARK_MARKS" :key="mark" :class="classes.watermarkMark">
                {{ watermark }}
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>
  </Teleport>
</template>
