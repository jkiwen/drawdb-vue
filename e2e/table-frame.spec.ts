import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { waitForEditor } from "./helpers.ts";

/**
 * The frame of a table node has to contain everything the node draws.
 *
 * The render model measures a table from its header, its rows, its sections
 * and its details. The browser adds borders, separators and rounded corners
 * on top of that. This test drives a real table with all of those blocks
 * present, resizes it, and measures the boxes inside the foreignObject: the
 * last block must end at the edge of the measured table, not below it.
 */

interface BridgeField {
  id: string | number;
  name: string;
}

interface BridgeTable {
  id: string | number;
  name: string;
  color?: string | null;
  fields: BridgeField[];
}

async function openEditor(page: Page, id: string): Promise<void> {
  await page.goto(`/editor/${id}`);
  await waitForEditor(page);
}

/** The tables of the diagram, read through the test bridge of the app. */
async function bridgeTables(page: Page): Promise<BridgeTable[]> {
  return page.evaluate(() => {
    const bridge = (
      window as unknown as {
        __DRAWDB__?: { getDiagram: () => { tables: BridgeTable[] } };
      }
    ).__DRAWDB__;
    return bridge?.getDiagram().tables ?? [];
  });
}

test.describe("the frame of a table on the canvas", () => {
  test("contains all of its blocks after it is resized", async ({ page }) => {
    await openEditor(page, "e2e-table-frame-box");
    await page.getByTestId("add-table-btn").click();

    const [table] = await bridgeTables(page);
    await expect(page.getByTestId(`table-${table.id}`)).toBeVisible();

    const panel = page.getByTestId("edit-panel");
    await panel.getByTestId("add-field").click();
    await panel.getByTestId("add-field").click();
    await expect(panel.getByTestId("field-row")).toHaveCount(2);

    // The canvas shows the logical description and the physical comment;
    // fill both so either view layer has a description block.
    for (const id of ["table-description", "table-comment"]) {
      const input = page.getByTestId(id);
      await input.fill("The table keeps its last row inside the frame.");
      await input.blur();
    }

    const fields = (await bridgeTables(page))[0].fields;
    await page.getByTestId(`field-primary-${String(fields[0].id)}`).check();

    // Show the keys and the description below the fields.
    for (const id of ["toolbar-toggle-pkUkFk", "toolbar-toggle-description"]) {
      const toggle = page.getByTestId(id);
      if ((await toggle.getAttribute("aria-pressed")) !== "true") {
        await toggle.click();
      }
      await expect(toggle).toHaveAttribute("aria-pressed", "true");
    }

    const tableNode = page.getByTestId(`table-${table.id}`);
    const sections = tableNode.getByTestId(`table-sections-${table.id}`);
    await expect(sections.locator(".ddb-table__section")).toHaveCount(2);

    // Resize from the corner handle, like the user did when the last block
    // went past the frame.
    const handle = tableNode.locator(".ddb-resize-handle");
    const box = await handle.boundingBox();
    expect(box).not.toBeNull();
    if (!box) return;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 80, y + 20, { steps: 8 });
    await page.mouse.up();

    const metrics = await tableNode.evaluate((node) => {
      const foreign = node.querySelector("foreignObject");
      const body = node.querySelector(".ddb-table__body");
      if (!foreign || !body) throw new Error("the table has no body");
      const frame = foreign.getBoundingClientRect();
      const box = body.getBoundingClientRect();
      const blocks = Array.prototype.slice
        .call(body.children)
        .filter(
          (child) =>
            !(child as Element).classList.contains("ddb-resize-handle"),
        )
        .map((child) => {
          const rect = (child as Element).getBoundingClientRect();
          return {
            className: (child as Element).className,
            top: rect.top,
            bottom: rect.bottom,
            left: rect.left,
            right: rect.right,
          };
        });
      const rows = Array.prototype.slice
        .call(body.querySelectorAll(".ddb-table__row"))
        .map((row) => (row as Element).getBoundingClientRect().height);
      const header = body
        .querySelector(".ddb-table__header")
        ?.getBoundingClientRect().height;
      const sectionsHeight = body
        .querySelector(".ddb-table__sections")
        ?.getBoundingClientRect().height;
      const overlay = getComputedStyle(body, "::after");
      const bodyStyle = getComputedStyle(body);
      const headerStyle = getComputedStyle(
        body.querySelector(".ddb-table__header")!,
      );
      return {
        frame: {
          top: frame.top,
          bottom: frame.bottom,
          left: frame.left,
          right: frame.right,
          width: frame.width,
          height: frame.height,
        },
        box: {
          top: box.top,
          bottom: box.bottom,
          left: box.left,
          right: box.right,
          width: box.width,
          height: box.height,
        },
        clientHeight: body.clientHeight,
        scrollHeight: body.scrollHeight,
        blocks,
        rows,
        header,
        sectionsHeight,
        frameOverlay: {
          bodyPosition: bodyStyle.position,
          position: overlay.position,
          zIndex: Number(overlay.zIndex),
          headerZIndex:
            headerStyle.zIndex === "auto" ? 0 : Number(headerStyle.zIndex),
          top: overlay.top,
          right: overlay.right,
          bottom: overlay.bottom,
          left: overlay.left,
          borderTop: overlay.borderTopWidth,
          borderRight: overlay.borderRightWidth,
          borderBottom: overlay.borderBottomWidth,
          borderLeft: overlay.borderLeftWidth,
          borderStyle: overlay.borderTopStyle,
          borderColor: overlay.borderTopColor,
          borderRadius: overlay.borderTopLeftRadius,
          pointerEvents: overlay.pointerEvents,
        },
      };
    });

    expect(metrics.frame.width).toBeGreaterThan(220);
    expect(metrics.frame.height).toBeCloseTo(metrics.box.height, 1);
    expect(metrics.box.height).toBeCloseTo(metrics.frame.height, 1);
    expect(metrics.header).toBeCloseTo(50, 1);
    for (const row of metrics.rows) expect(row).toBeCloseTo(36, 1);
    expect(metrics.sectionsHeight).toBeGreaterThan(80);

    // The frame paints inside the measured box, so the content box is the
    // frame itself and the scroll height cannot exceed its client height.
    expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.clientHeight + 1);

    // The frame is a non-interactive overlay above the blocks. An outline
    // would be painted below the positioned header, leaving its top edges
    // uncovered; the border has to remain on top of every block.
    expect(metrics.frameOverlay).toMatchObject({
      bodyPosition: "relative",
      position: "absolute",
      top: "0px",
      right: "0px",
      bottom: "0px",
      left: "0px",
      borderTop: "2px",
      borderRight: "2px",
      borderBottom: "2px",
      borderLeft: "2px",
      borderStyle: "solid",
      borderColor: "rgb(59, 130, 246)",
      borderRadius: "8px",
      pointerEvents: "none",
    });
    expect(metrics.frameOverlay.zIndex).toBeGreaterThan(
      metrics.frameOverlay.headerZIndex,
    );

    const tolerance = 0.5;
    for (const block of metrics.blocks) {
      expect(block.bottom).toBeLessThanOrEqual(metrics.frame.bottom + tolerance);
      expect(block.right).toBeLessThanOrEqual(metrics.frame.right + tolerance);
    }
    const lastBlock = metrics.blocks[metrics.blocks.length - 1];
    expect(lastBlock.bottom).toBeCloseTo(metrics.frame.bottom, 0);
  });

  test("paints the frame in the colour chosen for the table", async ({
    page,
  }) => {
    await openEditor(page, "e2e-table-frame-color");
    await page.getByTestId("add-table-btn").click();
    const [table] = await bridgeTables(page);
    const tableNode = page.getByTestId(`table-${table.id}`);
    await expect(tableNode).toBeVisible();

    const panel = page.getByTestId("edit-panel");
    await panel.getByTestId("appearance-color-preset-rose").click();
    await expect
      .poll(async () => (await bridgeTables(page))[0].color)
      .toBe("#e11d48");

    const frameColors = () =>
      tableNode.evaluate((node) => {
        const body = node.querySelector(".ddb-table__body");
        if (!body) throw new Error("the table has no body");
        const overlay = getComputedStyle(body, "::after");
        const strip = body.querySelector(".ddb-table__color-strip");
        return {
          top: overlay.borderTopColor,
          right: overlay.borderRightColor,
          bottom: overlay.borderBottomColor,
          left: overlay.borderLeftColor,
          strip: strip ? getComputedStyle(strip).backgroundColor : null,
        };
      });

    // While the table is selected (the moment its colour is edited), the
    // whole frame follows the chosen colour instead of staying blue.
    await expect.poll(frameColors).toEqual({
      top: "rgb(225, 29, 72)",
      right: "rgb(225, 29, 72)",
      bottom: "rgb(225, 29, 72)",
      left: "rgb(225, 29, 72)",
      strip: "rgb(225, 29, 72)",
    });

    // Clearing the colour returns to the neutral frame, with the accent of
    // the selected state.
    await panel.getByTestId("appearance-color-clear").click();
    await expect
      .poll(async () => (await bridgeTables(page))[0].color ?? null)
      .toBeNull();
    await expect.poll(frameColors).toEqual({
      top: "rgb(59, 130, 246)",
      right: "rgb(59, 130, 246)",
      bottom: "rgb(59, 130, 246)",
      left: "rgb(59, 130, 246)",
      strip: "rgb(203, 213, 225)",
    });

    // The logical view keeps the colour on the frame and strip of the same
    // table node as well.
    await panel.getByTestId("appearance-color-preset-rose").click();
    await expect
      .poll(async () => (await bridgeTables(page))[0].color)
      .toBe("#e11d48");
    await page.getByTestId("toolbar-view-layer").click();
    await expect(page.getByTestId("toolbar-view-layer")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect.poll(frameColors).toEqual({
      top: "rgb(225, 29, 72)",
      right: "rgb(225, 29, 72)",
      bottom: "rgb(225, 29, 72)",
      left: "rgb(225, 29, 72)",
      strip: "rgb(225, 29, 72)",
    });
  });
});
