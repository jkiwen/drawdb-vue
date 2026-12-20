import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { Table } from "@drawdb/core";
import { A4, PRINT_GAP, PRINT_MARGIN, boxWidth, pageCount, printFieldLines, printPages } from "./print-layout.ts";

/** A table whose fields carry the names the sheet prints. */
function table(id: string, fields: string[], name: string = id): Table {
  const built = {
    id,
    name,
    x: 0,
    y: 0,
    fields: fields.map((field, at) => ({
      id: `${id}_${at}`,
      name: field,
      fieldType: { type: "INTEGER" },
      fieldTypeSource: "mapped",
    })),
    logical: { id: `l_${id}`, name, attributes: [] },
  };
  return built as unknown as Table;
}

describe("print layout", () => {
  it("prints the name and the typed fields of a table", () => {
    const lines = printFieldLines(table("users", ["id", "email"]));
    assert.deepEqual(lines, ["id  INTEGER", "email  INTEGER"]);
  });

  it("stops the fields of a table at the limit it is given", () => {
    const lines = printFieldLines(table("wide", ["a", "b", "c", "d"]), 2);
    assert.deepEqual(lines, ["a  INTEGER", "b  INTEGER"]);
  });

  it("prints only the header of a collapsed table in reading order", () => {
    const expanded = table("users", ["id", "email"]);
    const collapsed = { ...expanded, collapsed: true };
    assert.deepEqual(printFieldLines(collapsed), []);
    const expandedBox = printPages([expanded])[0]!.boxes[0]!;
    const collapsedBox = printPages([collapsed])[0]!.boxes[0]!;
    assert.deepEqual(collapsedBox.lines, []);
    assert.equal(collapsedBox.height, 34);
    assert.equal(expandedBox.lines.length, 2);
    assert.equal(expandedBox.height, 34 + 2 * 14);
  });

  it("measures a box from its longest line, within limits", () => {
    const short = boxWidth(table("a", []), []);
    const long = boxWidth(table("a_table_with_a_rather_long_name", []), []);
    assert.ok(short >= 150);
    assert.ok(long <= 260);
    assert.ok(long > short);
  });

  it("keeps a single table on the first page, at the margin", () => {
    const pages = printPages([table("users", ["id", "email"])]);
    assert.equal(pages.length, 1);
    assert.equal(pages[0]!.boxes.length, 1);
    assert.equal(pages[0]!.boxes[0]!.x, PRINT_MARGIN);
    assert.equal(pages[0]!.boxes[0]!.y, PRINT_MARGIN);
  });

  it("wraps the boxes at the width of the page", () => {
    const wide = Array.from({ length: 6 }, (_unused, at) => table(`t${at}`, ["a_field_with_a_long_name"]));
    const pages = printPages(wide);
    const first = pages[0]!.boxes;
    assert.ok(first.length > 1, "the page holds more than one box");
    assert.ok(
      first.every((box) => box.x + box.width <= A4.width - PRINT_MARGIN),
      "no box crosses the right margin",
    );
  });

  it("starts the next page when the height is spent", () => {
    const many = Array.from({ length: 90 }, (_unused, at) => table(`t${at}`, ["id", "email"]));
    const pages = printPages(many);
    assert.ok(pages.length > 1, "the sheet needs more than one page");
    assert.equal(pageCount(many), pages.length);
    assert.equal(pages[0]!.index, 0);
    assert.equal(pages[1]!.index, 1);
    assert.ok(
      pages[0]!.boxes.every((box) => box.y + box.height <= A4.height - PRINT_MARGIN),
      "no box crosses the bottom margin",
    );
  });

  it("keeps the gaps between the boxes of a row", () => {
    const pages = printPages([table("a", []), table("b", []), table("c", [])]);
    const boxes = pages[0]!.boxes;
    assert.equal(boxes[1]!.x, boxes[0]!.x + boxes[0]!.width + PRINT_GAP);
  });

  it("prints an empty diagram as no page at all", () => {
    assert.deepEqual(printPages([]), []);
  });
});

describe("canvas 1:1 print layout", () => {
  it("keeps canvas positions and real table sizes at one pixel per canvas pixel", () => {
    const placed = { ...table("users", ["id", "email"]), x: 100, y: 80 };
    const pages = printPages([placed], { layout: "canvas" });
    assert.equal(pages.length, 1);
    const box = pages[0]!.boxes[0]!;
    assert.equal(box.layout, "canvas");
    assert.equal(box.x, PRINT_MARGIN + 100);
    assert.equal(box.y, PRINT_MARGIN + 80);
    assert.equal(box.width, 220);
    assert.equal(box.height, 50 + 2 * 36);
    assert.deepEqual(box.lines, ["id  INTEGER", "email  INTEGER"]);
  });

  it("honours the real width of a resized table and never truncates its fields", () => {
    const wide = { ...table("wide", Array.from({ length: 20 }, (_u, at) => `field_${at}`)), width: 320 };
    const box = printPages([wide], { layout: "canvas" })[0]!.boxes[0]!;
    assert.equal(box.width, 320);
    assert.equal(box.lines.length, 20);
    assert.equal(box.height, 50 + 20 * 36);
  });

  it("keeps collapsed tables header-only at canvas height on every crossing slice", () => {
    const collapsed = {
      ...table("collapsed", ["id", "email", "created_at"]),
      collapsed: true,
      x: 700,
      y: 100,
      width: 200,
    };
    const pages = printPages([collapsed], { layout: "canvas" });
    assert.equal(pages.length, 2);
    for (const box of pages.flatMap((sheet) => sheet.boxes)) {
      assert.equal(box.height, 50);
      assert.equal(box.width, 200);
      assert.deepEqual(box.lines, []);
    }
  });

  it("tiles a wide canvas onto A4-sized pages while keeping relative positions", () => {
    const left = { ...table("left", ["id"]), x: 0, y: 40 };
    const right = { ...table("right", ["id"]), x: 830, y: 120 };
    const pages = printPages([left, right], { layout: "canvas" });
    assert.equal(pages.length, 2);
    assert.deepEqual(pages.map((sheet) => sheet.index), [0, 1]);
    assert.equal(pages[0]!.boxes[0]!.x, PRINT_MARGIN);
    assert.equal(pages[0]!.boxes[0]!.y, PRINT_MARGIN + 40);
    const second = pages[1]!.boxes[0]!;
    assert.equal(second.table.id, "right");
    assert.equal(second.x, PRINT_MARGIN + 830 - (A4.width - PRINT_MARGIN * 2));
    assert.equal(second.y, PRINT_MARGIN + 120);
    assert.ok(second.x + second.width <= A4.width - PRINT_MARGIN);
  });

  it("starts a new page tile below the printable height", () => {
    const top = { ...table("top", ["id"]), x: 0, y: 0 };
    const bottom = { ...table("bottom", ["id"]), x: 0, y: A4.height };
    const pages = printPages([top, bottom], { layout: "canvas" });
    assert.equal(pages.length, 2);
    assert.equal(pages[0]!.boxes[0]!.table.id, "top");
    assert.equal(pages[0]!.boxes.length, 1);
    assert.equal(pages[1]!.boxes[0]!.y, PRINT_MARGIN + A4.height - (A4.height - PRINT_MARGIN * 2));
    assert.equal(pages[1]!.boxes[0]!.x, PRINT_MARGIN);
  });

  it("draws both sides of a table that crosses a column boundary", () => {
    const crossing = { ...table("crossing", ["id", "email"]), x: 700, y: 100, width: 200 };
    const pages = printPages([crossing], { layout: "canvas" });
    const innerWidth = A4.width - PRINT_MARGIN * 2;
    assert.equal(pages.length, 2);
    assert.deepEqual(
      pages.map((sheet) => sheet.boxes.map((box) => [box.table.id, box.x, box.y, box.width, box.height])),
      [
        [["crossing", PRINT_MARGIN + 700, PRINT_MARGIN + 100, 200, 50 + 2 * 36]],
        [["crossing", PRINT_MARGIN + 700 - innerWidth, PRINT_MARGIN + 100, 200, 50 + 2 * 36]],
      ],
    );
    const first = pages[0]!.boxes[0]!;
    const second = pages[1]!.boxes[0]!;
    assert.ok(first.x < A4.width - PRINT_MARGIN, "the first page shows the left slice");
    assert.ok(second.x + second.width > PRINT_MARGIN, "the second page shows the right slice");
    assert.deepEqual(first.lines, second.lines);
  });

  it("draws both sides of a table that crosses a row boundary", () => {
    const innerHeight = A4.height - PRINT_MARGIN * 2;
    const placed = { ...table("tall", ["id", "email"]), x: 40, y: innerHeight - 20 };
    const height = 50 + 2 * 36;
    const crossing = printPages([placed], { layout: "canvas" });
    assert.equal(crossing.length, 2);
    assert.equal(crossing[0]!.boxes[0]!.y, PRINT_MARGIN + innerHeight - 20);
    assert.equal(crossing[1]!.boxes[0]!.y, PRINT_MARGIN - 20);
    assert.equal(crossing[0]!.boxes[0]!.height, height);
    assert.equal(crossing[1]!.boxes[0]!.height, height);
    assert.ok(crossing[0]!.boxes[0]!.y + height > A4.height - PRINT_MARGIN);
    assert.ok(crossing[1]!.boxes[0]!.y < PRINT_MARGIN, "the second page starts inside the clipped slice");
    assert.ok(crossing[1]!.boxes[0]!.y + height > PRINT_MARGIN, "the slice reaches into the printable area");
  });

  it("does not duplicate a table that ends exactly on a tile edge", () => {
    const innerWidth = A4.width - PRINT_MARGIN * 2;
    const edge = { ...table("edge", ["id"]), x: innerWidth - 220, y: 0, width: 220 };
    const pages = printPages([edge], { layout: "canvas" });
    assert.equal(pages.length, 1);
    assert.equal(pages[0]!.boxes.length, 1);
  });

  it("keeps the reading-order flow as the default", () => {
    const placed = { ...table("users", ["id"]), x: 300, y: 200 };
    const flow = printPages([placed])[0]!.boxes[0]!;
    assert.equal(flow.layout, "flow");
    assert.equal(flow.x, PRINT_MARGIN);
    assert.equal(flow.y, PRINT_MARGIN);
  });
});
