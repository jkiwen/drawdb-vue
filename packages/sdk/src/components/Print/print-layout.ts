import type { Table } from "@drawdb/core";
import { tableHeight, tableWidth } from "../Canvas/geometry.ts";

/**
 * The pagination of the print preview (ruling Q8): the preview is a sheet of
 * pages, not a zoomed canvas. Tables flow in reading order, wrap at the width
 * of the page and start a new page when the current one is full.
 *
 * The geometry is in CSS pixels of a 96 dpi sheet, because that is the unit
 * the browser uses when it prints a page of A4 from the screen.
 */
export interface PrintPageSize {
  width: number;
  height: number;
}

/** The size of an A4 sheet at 96 dpi, which is what `window.print` lays out. */
export const A4: PrintPageSize = { width: 794, height: 1123 };

/** The margin of the sheet, in the same pixels. */
export const PRINT_MARGIN = 36;

/** The gap between two tables of the sheet. */
export const PRINT_GAP = 16;

/**
 * How a sheet relates to the diagram.
 *
 * - `flow` is the reading-order sheet: measured boxes wrap at the page width.
 * - `canvas` keeps the geometry of the canvas: every table sits at its canvas
 *   coordinates, at its real canvas width and height (one canvas pixel is one
 *   CSS pixel on the 96 dpi A4 sheet). A diagram larger than one printable
 *   area is tiled onto as many A4 pages as it covers.
 */
export type PrintLayoutMode = "flow" | "canvas";

/** A table as the preview draws it. */
export interface PrintBox {
  table: Table;
  x: number;
  y: number;
  width: number;
  height: number;
  /** The text lines of the box: the name and the fields the sheet shows. */
  lines: string[];
  /** Which sheet geometry produced the box. */
  layout?: PrintLayoutMode;
}

/** One page of the preview. */
export interface PrintPage {
  index: number;
  boxes: PrintBox[];
}

export interface PrintLayoutOptions {
  page?: PrintPageSize;
  margin?: number;
  gap?: number;
  /** The height of one line of a box, in the same pixels. */
  lineHeight?: number;
  /** How many fields a box prints before it stops, per table. */
  maxFields?: number;
  /** Reading-order boxes by default; `canvas` keeps canvas positions and sizes. */
  layout?: PrintLayoutMode;
}

const DEFAULT_LINE_HEIGHT = 14;
const DEFAULT_MAX_FIELDS = 12;
const BOX_PADDING = 8;
const BOX_HEADER_HEIGHT = 18;
const MIN_BOX_WIDTH = 150;
const MAX_BOX_WIDTH = 260;

/** How wide a table wants to be: wide names get a wider box, within limits. */
export function boxWidth(table: Table, lines: readonly string[]): number {
  const longest = [table.name, ...lines].reduce((widest, line) => Math.max(widest, line.length), 0);
  return Math.max(MIN_BOX_WIDTH, Math.min(MAX_BOX_WIDTH, longest * 7 + 24));
}

/**
 * The field lines a table prints: names and their physical types.
 *
 * A collapsed table prints its header only, like it draws on the canvas.
 * Both sheet layouts use this function so neither can leak hidden fields.
 */
export function printFieldLines(table: Table, maxFields = DEFAULT_MAX_FIELDS): string[] {
  if (table.collapsed) return [];
  return table.fields.slice(0, maxFields).map((field) => {
    const type = field.fieldType.type;
    const length = field.fieldType.length;
    return length === undefined ? `${field.name}  ${type}` : `${field.name}  ${type}(${length})`;
  });
}

/**
 * Lays the tables out over as many pages as they need.
 *
 * Every table is measured from its own text, so a box that would not fit in
 * the remaining height of the page starts the next one. A table taller than a
 * page is cut into the fields that fit, which is what a printed sheet can do
 * without a second column.
 */
function flowPages(tables: readonly Table[], options: PrintLayoutOptions): PrintPage[] {
  const page = options.page ?? A4;
  const margin = options.margin ?? PRINT_MARGIN;
  const gap = options.gap ?? PRINT_GAP;
  const lineHeight = options.lineHeight ?? DEFAULT_LINE_HEIGHT;
  const maxFields = options.maxFields ?? DEFAULT_MAX_FIELDS;
  const innerWidth = page.width - margin * 2;
  const innerHeight = page.height - margin * 2;

  const pages: PrintPage[] = [];
  let boxes: PrintBox[] = [];
  let cursorX = margin;
  let cursorY = margin;
  let rowHeight = 0;

  const flush = (): void => {
    if (boxes.length > 0) {
      pages.push({ index: pages.length, boxes });
      boxes = [];
    }
    cursorX = margin;
    cursorY = margin;
    rowHeight = 0;
  };

  for (const table of tables) {
    const lines = printFieldLines(table, maxFields);
    const width = boxWidth(table, lines);
    const height = BOX_PADDING * 2 + BOX_HEADER_HEIGHT + lines.length * lineHeight;

    if (cursorX + width > margin + innerWidth && cursorX > margin) {
      cursorX = margin;
      cursorY += rowHeight + gap;
      rowHeight = 0;
    }
    if (cursorY + height > margin + innerHeight && cursorY > margin) {
      flush();
    }

    boxes.push({ table, x: cursorX, y: cursorY, width, height, lines, layout: "flow" });
    cursorX += width + gap;
    rowHeight = Math.max(rowHeight, height);
  }
  flush();

  return pages;
}

/**
 * Keeps the canvas at 1:1 on the A4 sheet and splits it into page tiles.
 *
 * The tile grid is anchored on multiples of the printable area, so a table at
 * x=100 stays 100px from its page's left margin, and a table at x=800 starts
 * 78px into the second column of tiles. Widths, heights and the relative
 * positions of the tables are those of the canvas at 96 dpi. Negative canvas
 * coordinates are supported; the bounds decide which tiles are emitted.
 *
 * A table that crosses a tile boundary is drawn on every tile it overlaps,
 * with the same 1:1 geometry relative to that tile. The page clips each copy
 * to its own printable area, so the slices across all pages reassemble the
 * whole table instead of losing everything beyond the first boundary.
 */
function canvasPages(tables: readonly Table[], options: PrintLayoutOptions): PrintPage[] {
  if (tables.length === 0) return [];
  const page = options.page ?? A4;
  const margin = options.margin ?? PRINT_MARGIN;
  const innerWidth = page.width - margin * 2;
  const innerHeight = page.height - margin * 2;
  const measured = tables.map((table) => ({
    table,
    width: tableWidth(table),
    height: tableHeight(table),
  }));
  const minX = Math.min(...measured.map((box) => box.table.x));
  const minY = Math.min(...measured.map((box) => box.table.y));
  const maxX = Math.max(...measured.map((box) => box.table.x + box.width));
  const maxY = Math.max(...measured.map((box) => box.table.y + box.height));
  const originX = Math.floor(minX / innerWidth) * innerWidth;
  const originY = Math.floor(minY / innerHeight) * innerHeight;
  const columns = Math.max(1, Math.ceil((maxX - originX) / innerWidth));
  const rows = Math.max(1, Math.ceil((maxY - originY) / innerHeight));
  const pages: PrintPage[] = Array.from({ length: columns * rows }, (_unused, index) => ({
    index,
    boxes: [],
  }));

  for (const { table, width, height } of measured) {
    const firstColumn = Math.floor((table.x - originX) / innerWidth);
    const lastColumn = Math.max(
      firstColumn,
      Math.ceil((table.x + width - originX) / innerWidth) - 1,
    );
    const firstRow = Math.floor((table.y - originY) / innerHeight);
    const lastRow = Math.max(
      firstRow,
      Math.ceil((table.y + height - originY) / innerHeight) - 1,
    );
    const lines = printFieldLines(table, Number.POSITIVE_INFINITY);
    for (let row = firstRow; row <= lastRow; row += 1) {
      for (let column = firstColumn; column <= lastColumn; column += 1) {
        const tileX = originX + column * innerWidth;
        const tileY = originY + row * innerHeight;
        pages[row * columns + column]!.boxes.push({
          table,
          x: margin + table.x - tileX,
          y: margin + table.y - tileY,
          width,
          height,
          lines,
          layout: "canvas",
        });
      }
    }
  }

  return pages.filter((sheet) => sheet.boxes.length > 0).map((sheet, index) => ({
    ...sheet,
    index,
  }));
}

/**
 * Lays a diagram out for printing: reading-order boxes by default, or the
 * canvas at 1:1 when `layout` is `canvas`.
 */
export function printPages(tables: readonly Table[], options: PrintLayoutOptions = {}): PrintPage[] {
  return options.layout === "canvas" ? canvasPages(tables, options) : flowPages(tables, options);
}

/** How many pages the sheet needs, which the preview shows next to the arrows. */
export function pageCount(tables: readonly Table[], options: PrintLayoutOptions = {}): number {
  return printPages(tables, options).length;
}
