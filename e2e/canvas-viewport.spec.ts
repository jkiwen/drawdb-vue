import { expect, test, type Page } from "@playwright/test";
import { waitForEditor } from "./helpers.ts";

/**
 * The canvas fills its host through CSS, so it can be wider and taller than
 * the 1200x800 fallback props. Virtualization must measure the laid out svg:
 * a table dragged near the right edge of a wide canvas is still visible.
 */

async function openEditor(page: Page, id: string): Promise<void> {
  await page.goto(`/editor/${id}`);
  await waitForEditor(page);
}

function translateX(transform: string | null): number {
  const match = /translate\(\s*(-?[\d.]+)/.exec(transform ?? "");
  if (!match) throw new Error(`no translate in "${transform}"`);
  return Number(match[1]);
}

test("keeps a table rendered while it is inside the wide canvas", async ({
  page,
}) => {
  await page.setViewportSize({ width: 2400, height: 1100 });
  await openEditor(page, "e2e-canvas-viewport-wide");

  const canvas = page.getByTestId("canvas");
  const canvasBox = await canvas.boundingBox();
  expect(canvasBox).not.toBeNull();
  if (!canvasBox) return;
  // The CSS width is larger than the 1200px fallback props.
  expect(canvasBox.width).toBeGreaterThan(1600);

  await page.getByTestId("add-table-btn").click();
  const table = canvas.locator('g[data-testid^="table-"]').first();
  await expect(table).toBeVisible();

  // The canvas auto-scrolls when it places the first table.
  const content = page.getByTestId("canvas-content");
  const scrollX = -translateX(await content.getAttribute("transform"));
  const initialX = translateX(await table.getAttribute("transform"));

  // Move the table past scrollX + 1200, the boundary of the old fallback
  // viewport, while keeping it entirely inside the real CSS canvas.
  const targetX = scrollX + 1300;
  const box = await table.boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;
  const startX = box.x + box.width / 2;
  const startY = box.y + 20;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + targetX - initialX, startY, { steps: 24 });
  await page.mouse.up();

  await expect(table).toBeVisible();
  const movedX = translateX(await table.getAttribute("transform"));
  // The pointer position is snapped by a pixel or two on the way through
  // the canvas, so leave a margin past the old 1200px boundary.
  expect(movedX).toBeGreaterThan(scrollX + 1250);
  expect(movedX).toBeCloseTo(targetX, -1);
  const placed = await table.boundingBox();
  expect(placed).not.toBeNull();
  if (!placed) return;
  expect(placed.x).toBeGreaterThan(canvasBox.x + 1200);
  expect(placed.x + placed.width).toBeLessThan(canvasBox.x + canvasBox.width);
  await expect(table).toBeInViewport();
});
