import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createPinia } from "pinia";
import { mount } from "@vue/test-utils";
import type { Table } from "@drawdb/core";
import PrintPreviewDialog from "./PrintPreviewDialog.vue";
import { A4, PRINT_MARGIN } from "./print-layout.ts";

/** A table the preview can lay out. */
function table(id: string, fields: string[]): Table {
  return {
    id,
    name: id,
    x: 0,
    y: 0,
    fields: fields.map((field, at) => ({
      id: `${id}_${at}`,
      name: field,
      fieldType: { type: "INTEGER" },
      fieldTypeSource: "mapped",
    })),
    logical: { id: `l_${id}`, name: id, attributes: [] },
  } as unknown as Table;
}

function mountDialog(tables: Table[]) {
  return mount(PrintPreviewDialog, {
    props: { open: true, tables },
    global: { plugins: [createPinia()], stubs: { teleport: true } },
  });
}

describe("print preview", () => {
  it("draws a box for every table of the first page", () => {
    const wrapper = mountDialog([table("users", ["id"]), table("posts", ["id"])]);
    assert.equal(wrapper.findAll('[data-testid^="print-box-"]').length, 2);
    assert.equal(wrapper.find('[data-testid="print-sheet"]').exists(), true);
  });

  it("counts the pages the sheet needs", () => {
    const many = Array.from({ length: 90 }, (_unused, at) => table(`t${at}`, ["id", "email"]));
    const wrapper = mountDialog(many);
    const counter = wrapper.get('[data-testid="print-page"]').text();
    assert.match(counter, /^1 \/ [2-9]\d*$/);
  });

  it("walks the pages with the arrows", async () => {
    const many = Array.from({ length: 90 }, (_unused, at) => table(`t${at}`, ["id", "email"]));
    const wrapper = mountDialog(many);
    const first = wrapper.get('[data-testid="print-page"]').text();
    await wrapper.get('[data-testid="print-next"]').trigger("click");
    const second = wrapper.get('[data-testid="print-page"]').text();
    assert.notEqual(second, first);
    assert.match(second, /^2 \/ /);
    await wrapper.get('[data-testid="print-previous"]').trigger("click");
    assert.equal(wrapper.get('[data-testid="print-page"]').text(), first);
  });

  it("shows the empty state without a table", () => {
    const wrapper = mountDialog([]);
    assert.equal(wrapper.find('[data-testid="print-empty"]').exists(), true);
    assert.equal(wrapper.find('[data-testid="print-sheet"]').exists(), false);
    assert.equal(wrapper.get('[data-testid="print-page"]').text(), "0 / 0");
  });

  it("closes through the host, and hands the sheet to the browser", async () => {
    const wrapper = mountDialog([table("users", ["id"])]);
    const printed: number[] = [];
    const original = window.print;
    window.print = () => {
      printed.push(1);
    };
    try {
      await wrapper.get('[data-testid="print-run"]').trigger("click");
      await wrapper.get('[data-testid="print-close"]').trigger("click");
    } finally {
      window.print = original;
    }
    assert.equal(printed.length, 1);
    assert.equal(wrapper.emitted("update:open")?.[0]?.[0], false);
  });

  it("stays out of the document while it is closed", () => {
    const wrapper = mount(PrintPreviewDialog, {
      props: { open: false, tables: [table("users", ["id"])] },
      global: { plugins: [createPinia()], stubs: { teleport: true } },
    });
    assert.equal(wrapper.find('[data-testid="print-preview"]').exists(), false);
  });

  it("stamps the watermark on every page and removes it when cleared", async () => {
    const many = Array.from({ length: 90 }, (_unused, at) => table(`t${at}`, ["id", "email"]));
    const wrapper = mountDialog(many);
    assert.equal(wrapper.find('[data-testid="print-watermark"]').exists(), false);
    const input = wrapper.get('[data-testid="print-watermark-input"]');
    await input.setValue("Confidential");
    const first = wrapper.get('[data-testid="print-watermark"]');
    assert.equal(first.text().includes("Confidential"), true);
    assert.ok(wrapper.findAll('[data-testid="print-watermark"]').length > 1);
    await input.setValue("   ");
    assert.equal(wrapper.find('[data-testid="print-watermark"]').exists(), false);
  });

  it("switches to the canvas 1:1 layout and remembers the choice", async () => {
    const wide = { ...table("wide", ["id", "email"]), x: 830, y: 120 };
    const wrapper = mountDialog([table("users", ["id"]), wide]);
    const select = wrapper.get('[data-testid="print-layout"]');
    assert.equal((select.element as HTMLSelectElement).value, "flow");
    await select.setValue("canvas");
    const boxes = wrapper.findAll('[data-testid^="print-box-"]');
    assert.equal(boxes.length, 2);
    const canvasBoxes = boxes.filter((box) => box.attributes("data-layout") === "canvas");
    assert.equal(canvasBoxes.length, 2);
    const stored = JSON.parse(localStorage.getItem("drawdb:settings") ?? "{}") as {
      printLayout?: string;
    };
    assert.equal(stored.printLayout, "canvas");
  });

  it("offers a PDF entry beside Print and shows the Save as PDF hint", async () => {
    const wrapper = mountDialog([table("users", ["id"])]);
    const printed: number[] = [];
    const original = window.print;
    window.print = () => {
      printed.push(1);
    };
    try {
      assert.match(wrapper.get('[data-testid="print-pdf-hint"]').text(), /Save as PDF/);
      await wrapper.get('[data-testid="print-export-pdf"]').trigger("click");
    } finally {
      window.print = original;
    }
    assert.equal(printed.length, 1);
  });

  it("shows both clipped slices of a canvas table that crosses a page boundary", async () => {
    const innerWidth = A4.width - PRINT_MARGIN * 2;
    const crossing = { ...table("crossing", ["id", "email"]), x: 700, y: 100, width: 200 };
    const wrapper = mountDialog([crossing]);
    await wrapper.get('[data-testid="print-layout"]').setValue("canvas");
    const copies = wrapper.findAll('[data-testid="print-box-crossing"]');
    assert.equal(copies.length, 2);
    assert.deepEqual(
      copies.map((copy) => copy.attributes("style")),
      [
        `left: 700px; top: 100px; width: 200px; height: 122px;`,
        `left: ${700 - innerWidth}px; top: 100px; width: 200px; height: 122px;`,
      ],
    );
    for (const copy of copies) {
      assert.equal(copy.element.parentElement?.getAttribute("style"), `inset: ${PRINT_MARGIN}px;`);
    }
  });

  it("draws only the header of collapsed tables in flow and on both canvas slices", async () => {
    localStorage.removeItem("drawdb:settings");
    const collapsed = { ...table("collapsed", ["id", "email"]), collapsed: true, x: 700, y: 100 };
    const wrapper = mountDialog([collapsed]);
    const flow = wrapper.get('[data-testid="print-box-collapsed"]');
    assert.equal(flow.text(), "collapsed");
    assert.equal(flow.findAll("p").length, 0);
    assert.equal((flow.element as HTMLElement).style.height, "34px");

    await wrapper.get('[data-testid="print-layout"]').setValue("canvas");
    const copies = wrapper.findAll('[data-testid="print-box-collapsed"]');
    assert.equal(copies.length, 2);
    for (const copy of copies) {
      assert.equal(copy.text(), "collapsed");
      assert.equal(copy.findAll("p").length, 0);
      assert.equal((copy.element as HTMLElement).style.height, "50px");
      assert.equal((copy.element as HTMLElement).style.width, "220px");
    }
  });
});
