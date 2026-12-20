import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import { createPinia, setActivePinia } from "pinia";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import { exportSQL, importErwinXml } from "@drawdb/core";
import { naive } from "../../../../../scripts/naive-ui-mock.mjs";
import ErwinCompareDialog from "./ErwinCompareDialog.vue";
import EditorDialogs from "../EditorDialogs.vue";
import { useDialogStore } from "../../stores/dialogs.ts";
import { useDiagramStore } from "../../stores/diagram.ts";
import { setLocale } from "../../i18n/index.ts";

const here = dirname(fileURLToPath(import.meta.url));
const baseline = readFileSync(
  join(here, "../../../../../fixtures/erwin/erwin7-baseline.xml"),
  "utf8",
);
const description = [
  "| COLUMN | TYPE | NULLABLE | DEFAULT | COMMENT |",
  "| --- | --- | --- | --- | --- |",
  "| customer_id (PK) | INT | N | | Surrogate key |",
  "| email_address | VARCHAR(160) | N | | |",
].join("\n");

function setup() {
  const pinia = createPinia();
  setActivePinia(pinia);
  setLocale("en");
  useDiagramStore(pinia).diagram.database = "postgres";
  return pinia;
}

function mountDialog(open = true) {
  const pinia = setup();
  return mount(ErwinCompareDialog, {
    props: { open },
    global: { plugins: [pinia, naive] },
  });
}

async function fillAndCompare(wrapper: ReturnType<typeof mountDialog>): Promise<void> {
  await wrapper.find('[data-testid="erwin-compare-xml"]').setValue(baseline);
  await wrapper.find('[data-testid="erwin-compare-database"]').setValue(description);
  await wrapper.find('[data-testid="erwin-compare-table"]').setValue("customers");
  await wrapper.find('[data-testid="erwin-compare-run"]').trigger("click");
  await nextTick();
}

describe("the erwin comparison dialog", () => {
  it("is opened by the dialog store and closes through the editor or its own button", async () => {
    const pinia = setup();
    const dialogs = useDialogStore(pinia);
    assert.equal(dialogs.erwinCompareOpen, false);
    dialogs.open("erwinCompare");
    assert.equal(dialogs.erwinCompareOpen, true);
    const wrapper = mount(EditorDialogs, {
      props: { erwinCompareOpen: dialogs.erwinCompareOpen },
      global: { plugins: [pinia, naive] },
    });
    await nextTick();
    assert.ok(wrapper.find('[data-testid="erwin-compare-dialog"]').exists());
    await wrapper.find('[data-testid="erwin-compare-close"]').trigger("click");
    assert.deepEqual(wrapper.emitted("update:erwinCompareOpen"), [[false]]);
    await wrapper.setProps({ erwinCompareOpen: false });
    await nextTick();
    assert.equal(wrapper.find('[data-testid="erwin-compare-dialog"]').exists(), false);
    dialogs.close("erwinCompare");
    dialogs.open("erwinCompare");
    dialogs.closeAll();
    assert.equal(dialogs.erwinCompareOpen, false);
  });

  it("requires both inputs and reports a DBX table description read-only", async () => {
    const wrapper = mountDialog();
    await wrapper.find('[data-testid="erwin-compare-run"]').trigger("click");
    assert.equal(
      wrapper.find('[data-testid="erwin-compare-error"]').text(),
      "Provide both an erwin XML model and a database snapshot.",
    );
    assert.equal(wrapper.find('[data-testid="erwin-compare-result"]').exists(), false);
    await fillAndCompare(wrapper);
    assert.equal(wrapper.find('[data-testid="erwin-compare-error"]').exists(), false);
    const report = wrapper.find('[data-testid="erwin-compare-report"]').text();
    assert.match(report, /table\.missing_in_database/);
    assert.match(report, /sales_orders/);
    assert.equal(wrapper.find('[data-testid="erwin-compare-clean"]').exists(), false);
    assert.equal((wrapper.find('[data-testid="erwin-compare-xml"]').element as HTMLTextAreaElement).value, baseline);
  });

  it("switches to DDL and recognizes the normalized SQL types without stale results", async () => {
    const wrapper = mountDialog();
    await fillAndCompare(wrapper);
    assert.ok(wrapper.find('[data-testid="erwin-compare-result"]').exists());
    assert.ok(wrapper.find('[data-testid="erwin-compare-table"]').exists());
    await wrapper.find('[data-testid="erwin-compare-xml"]').setValue(`${baseline} `);
    assert.equal(wrapper.find('[data-testid="erwin-compare-result"]').exists(), false);
    await wrapper.find('[data-testid="erwin-compare-mode-ddl"]').trigger("click");
    assert.equal(wrapper.find('[data-testid="erwin-compare-table"]').exists(), false);
    const ddl = exportSQL({ ...importErwinXml(baseline).diagram, database: "postgres" });
    await wrapper.find('[data-testid="erwin-compare-database"]').setValue(ddl);
    await wrapper.find('[data-testid="erwin-compare-run"]').trigger("click");
    assert.equal(wrapper.find('[data-testid="erwin-compare-error"]').exists(), false);
    const report = wrapper.find('[data-testid="erwin-compare-report"]').text();
    assert.match(report, /no drift/);
    assert.doesNotMatch(report, /foreign_key\.missing/);
    assert.doesNotMatch(report, /type_mismatch/);
  });

  it("moves focus into the dialog on open, closes on Escape without a click, and restores focus", async () => {
    const pinia = setup();
    const opener = document.createElement("button");
    opener.textContent = "Open comparison";
    document.body.append(opener);
    opener.focus();
    const wrapper = mount(ErwinCompareDialog, {
      props: { open: false },
      attachTo: document.body,
      global: { plugins: [pinia, naive] },
    });
    await wrapper.setProps({ open: true });
    await nextTick();
    await nextTick();
    const dialog = wrapper.find('[role="dialog"]');
    assert.equal(document.activeElement, dialog.element);
    await dialog.trigger("keydown", { key: "Escape" });
    assert.deepEqual(wrapper.emitted("update:open"), [[false]]);
    await wrapper.setProps({ open: false });
    await nextTick();
    assert.equal(document.activeElement, opener);
    wrapper.unmount();
    opener.remove();
  });

  it("explains invalid XML and database snapshots and clears its inputs", async () => {
    const wrapper = mountDialog();
    await wrapper.find('[data-testid="erwin-compare-xml"]').setValue("<not-erwin>");
    await wrapper.find('[data-testid="erwin-compare-database"]').setValue(description);
    await wrapper.find('[data-testid="erwin-compare-table"]').setValue("customers");
    await wrapper.find('[data-testid="erwin-compare-run"]').trigger("click");
    assert.match(
      wrapper.find('[data-testid="erwin-compare-error"]').text(),
      /erwin XML could not be read as a model/,
    );
    await wrapper.find('[data-testid="erwin-compare-xml"]').setValue(baseline);
    await wrapper.find('[data-testid="erwin-compare-table"]').setValue(" ");
    await wrapper.find('[data-testid="erwin-compare-run"]').trigger("click");
    assert.match(wrapper.find('[data-testid="erwin-compare-error"]').text(), /Enter the name/);
    await wrapper.find('[data-testid="erwin-compare-table"]').setValue("customers");
    await wrapper.find('[data-testid="erwin-compare-database"]').setValue("not a description");
    await wrapper.find('[data-testid="erwin-compare-run"]').trigger("click");
    assert.match(wrapper.find('[data-testid="erwin-compare-error"]').text(), /snapshot could not be read/);
    await wrapper.find('[data-testid="erwin-compare-clear"]').trigger("click");
    assert.equal((wrapper.find('[data-testid="erwin-compare-xml"]').element as HTMLTextAreaElement).value, "");
    assert.equal((wrapper.find('[data-testid="erwin-compare-database"]').element as HTMLTextAreaElement).value, "");
    assert.equal(wrapper.find('[data-testid="erwin-compare-error"]').exists(), false);
    assert.equal(wrapper.find('[data-testid="erwin-compare-xml"]').element.tagName, "TEXTAREA");
  });
});
