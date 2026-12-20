<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from "vue";
import { t } from "../../i18n/index.ts";
import { useDiagramStore } from "../../stores/diagram.ts";
import {
  compareErwinAndDatabase,
  ErwinCompareError,
  type DatabaseSnapshotInput,
  type ErwinComparisonResult,
  type ErwinCompareErrorCode,
} from "./erwin-compare.ts";
import styles from "./erwin-compare.module.css";

defineOptions({ name: "DrawDBErwinCompareDialog" });

const props = withDefaults(defineProps<{ open?: boolean }>(), { open: false });
const emit = defineEmits<{ "update:open": [value: boolean] }>();

const diagram = useDiagramStore();
const xml = ref("");
const databaseText = ref("");
const mode = ref<DatabaseSnapshotInput>("describe");
const tableName = ref("");
const result = ref<ErwinComparisonResult | null>(null);
const message = ref("");
const panel = ref<HTMLElement | null>(null);
let returnFocus: HTMLElement | null = null;
let runId = 0;

const ERROR_KEYS: Record<ErwinCompareErrorCode, string> = {
  empty: "erwin_compare_empty",
  model: "erwin_compare_model_error",
  database: "erwin_compare_database_error",
  table_required: "erwin_compare_table_required",
};

function restoreFocus(): void {
  const target = returnFocus;
  returnFocus = null;
  if (target?.isConnected) target.focus({ preventScroll: true });
}

watch(
  () => props.open,
  async (open) => {
    if (open) {
      message.value = "";
      const active = document.activeElement;
      returnFocus = active instanceof HTMLElement ? active : null;
      await nextTick();
      if (props.open) (panel.value ?? null)?.focus({ preventScroll: true });
    } else {
      restoreFocus();
    }
  },
  { immediate: true, flush: "post" },
);

onBeforeUnmount(restoreFocus);

// A report only describes the inputs it was produced from.
for (const input of [xml, databaseText, mode, tableName]) {
  watch(input, () => {
    runId += 1;
    result.value = null;
    message.value = "";
  });
}

function close(): void {
  emit("update:open", false);
}

function clear(): void {
  xml.value = "";
  databaseText.value = "";
  tableName.value = "";
  mode.value = "describe";
  result.value = null;
  message.value = "";
}

function compare(): void {
  const current = ++runId;
  result.value = null;
  message.value = "";
  try {
    const next = compareErwinAndDatabase({
      xml: xml.value,
      databaseText: databaseText.value,
      mode: mode.value,
      tableName: tableName.value,
      dialect: diagram.diagram.database,
    });
    if (current === runId) result.value = next;
  } catch (error) {
    if (current !== runId) return;
    message.value = error instanceof ErwinCompareError
      ? t(ERROR_KEYS[error.code])
      : t("erwin_compare_database_error");
  }
}

async function chooseFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  try {
    xml.value = await file.text();
  } catch {
    message.value = t("erwin_compare_model_error");
  } finally {
    input.value = "";
  }
}
</script>

<template>
  <div
    v-if="props.open"
    :class="styles.overlay"
    data-testid="erwin-compare-dialog"
    @keydown.escape="close"
  >
    <section
      ref="panel"
      :class="styles.panel"
      role="dialog"
      aria-modal="true"
      :aria-label="t('erwin_compare_title')"
      tabindex="-1"
    >
      <header :class="styles.header">
        <div>
          <h2 :class="styles.title">{{ t("erwin_compare_title") }}</h2>
          <p :class="styles.note">{{ t("erwin_compare_scope_note") }}</p>
        </div>
        <button type="button" :class="styles.link" data-testid="erwin-compare-close" @click="close">
          {{ t("close") }}
        </button>
      </header>

      <div :class="styles.body">
        <label :class="styles.label" for="erwin-compare-model">{{ t("erwin_compare_model_label") }}</label>
        <p :class="styles.hint">{{ t("erwin_compare_model_hint") }}</p>
        <textarea
          id="erwin-compare-model"
          v-model="xml"
          :class="styles.input"
          data-testid="erwin-compare-xml"
          spellcheck="false"
          rows="5"
        />
        <label :class="styles.file">
          <span>{{ t("erwin_compare_choose_file") }}</span>
          <input type="file" accept=".xml,text/xml,application/xml" data-testid="erwin-compare-file" @change="chooseFile" />
        </label>

        <fieldset :class="styles.modes">
          <legend :class="styles.label">{{ t("erwin_compare_database_label") }}</legend>
          <div :class="styles.tabs">
            <button
              type="button"
              :class="[styles.tab, mode === 'describe' && styles.tabOn]"
              :aria-pressed="mode === 'describe'"
              data-testid="erwin-compare-mode-describe"
              @click="mode = 'describe'"
            >
              {{ t("erwin_compare_mode_describe") }}
            </button>
            <button
              type="button"
              :class="[styles.tab, mode === 'ddl' && styles.tabOn]"
              :aria-pressed="mode === 'ddl'"
              data-testid="erwin-compare-mode-ddl"
              @click="mode = 'ddl'"
            >
              {{ t("erwin_compare_mode_ddl") }}
            </button>
          </div>
        </fieldset>
        <p :class="styles.hint">{{ t(mode === "ddl" ? "erwin_compare_ddl_hint" : "erwin_compare_describe_hint") }}</p>
        <label v-if="mode === 'describe'" :class="styles.label" for="erwin-compare-table">
          {{ t("erwin_compare_table_label") }}
        </label>
        <input
          v-if="mode === 'describe'"
          id="erwin-compare-table"
          v-model="tableName"
          :class="styles.input"
          data-testid="erwin-compare-table"
          type="text"
          :placeholder="t('erwin_compare_table_placeholder')"
        />
        <textarea
          v-model="databaseText"
          :class="styles.input"
          data-testid="erwin-compare-database"
          :aria-label="t('erwin_compare_database_label')"
          spellcheck="false"
          rows="8"
        />

        <div :class="styles.actions">
          <button type="button" :class="styles.button" data-testid="erwin-compare-clear" @click="clear">
            {{ t("clear") }}
          </button>
          <button type="button" :class="[styles.button, styles.primary]" data-testid="erwin-compare-run" @click="compare">
            {{ t("erwin_compare_run") }}
          </button>
        </div>
        <p v-if="message" :class="styles.error" role="alert" data-testid="erwin-compare-error">{{ message }}</p>

        <section v-if="result" :class="styles.result" data-testid="erwin-compare-result" aria-live="polite">
          <h3 :class="styles.resultTitle">{{ t("erwin_compare_result_title") }}</h3>
          <p v-if="result.comparison.summary.clean" :class="styles.clean" data-testid="erwin-compare-clean">
            {{ t("erwin_compare_clean") }}
          </p>
          <p v-if="result.report.skipped.length > 0" :class="styles.skipped" data-testid="erwin-compare-skipped">
            {{ t("erwin_compare_skipped", { count: result.report.skipped.length }) }}
          </p>
          <pre :class="styles.report" data-testid="erwin-compare-report">{{ result.formatted }}</pre>
        </section>
      </div>
    </section>
  </div>
</template>
