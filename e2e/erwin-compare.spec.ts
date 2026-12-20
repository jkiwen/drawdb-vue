import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { waitForEditor } from "./helpers.ts";

const baseline = readFileSync(
  fileURLToPath(new URL("../fixtures/erwin/erwin7-baseline.xml", import.meta.url)),
  "utf8",
);

async function openEditor(page: Page, id: string): Promise<void> {
  await page.goto(`/editor/${id}`);
  await waitForEditor(page);
}

test.describe("the read-only erwin comparison", () => {
  test("opens from the localized menu, focuses the dialog and closes with Escape", async ({ page }) => {
    await openEditor(page, "erwin-compare-focus");
    await page.getByTestId("menu-file").click();
    await page.getByText("Compare erwin with database", { exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(page.getByTestId("canvas")).toBeVisible();
    await expect(page.getByTestId("menu-file")).toBeFocused();
  });

  test("compares a default Generic diagram with its own exported DDL including comments", async ({ page }) => {
    await openEditor(page, "erwin-compare-generic");
    const before = await page.evaluate(() => {
      const bridge = (
        window as unknown as {
          __DRAWDB__?: {
            importSql(sql: string, database?: string): unknown;
            exportSql(): string;
            getDiagram(): { database?: string; tables?: { name: string }[] };
          };
        }
      ).__DRAWDB__;
      if (!bridge) throw new Error("editor bridge is missing");
      bridge.importSql(
        [
          'CREATE TABLE IF NOT EXISTS "customers" (',
          '  "customer_id" INT NOT NULL,',
          '  "email_address" VARCHAR(160),',
          '  CONSTRAINT "PK_CUSTOMERS" PRIMARY KEY ("customer_id")',
          ');',
          'COMMENT ON COLUMN "customers"."customer_id" IS \'Surrogate key\';',
          'COMMENT ON COLUMN "customers"."email_address" IS \'Email address\';',
          'CREATE TABLE IF NOT EXISTS "sales_orders" (',
          '  "order_id" BIGINT NOT NULL,',
          '  "customer_id" INT,',
          '  CONSTRAINT "PK_SALES_ORDERS" PRIMARY KEY ("order_id")',
          ');',
          'COMMENT ON COLUMN "sales_orders"."order_id" IS \'Order ID\';',
          'COMMENT ON COLUMN "sales_orders"."customer_id" IS \'Ordering customer\';',
          'ALTER TABLE "sales_orders" ADD CONSTRAINT "FK_SALES_ORDERS_CUSTOMER"',
          '  FOREIGN KEY ("customer_id") REFERENCES "customers" ("customer_id");',
        ].join("\n"),
        "generic",
      );
      return {
        database: bridge.getDiagram().database,
        ddl: bridge.exportSql(),
        diagram: JSON.stringify(bridge.getDiagram()),
      };
    });
    expect(before.database).toBe("generic");
    expect(before.ddl).toContain("COMMENT ON COLUMN");
    expect(before.ddl).toContain("Surrogate key");

    await page.getByTestId("menu-file").click();
    await page.getByText("Compare erwin with database", { exact: true }).click();
    await expect(page.getByRole("dialog")).toBeFocused();
    await page.getByTestId("erwin-compare-xml").fill(baseline);
    await page.getByTestId("erwin-compare-mode-ddl").click();
    await page.getByTestId("erwin-compare-database").fill(before.ddl);
    await page.getByTestId("erwin-compare-run").click();

    await expect(page.getByTestId("erwin-compare-error")).toHaveCount(0);
    await expect(page.getByTestId("erwin-compare-result")).toBeVisible();
    await expect(page.getByTestId("erwin-compare-report")).toContainText("no drift");
    await expect(page.getByTestId("erwin-compare-report")).not.toContainText("column.type_mismatch");
    await expect(page.getByTestId("erwin-compare-report")).not.toContainText("foreign_key.missing");
    const after = await page.evaluate(() => {
      const bridge = (
        window as unknown as { __DRAWDB__?: { getDiagram(): unknown } }
      ).__DRAWDB__;
      return JSON.stringify(bridge?.getDiagram());
    });
    expect(after).toBe(before.diagram);

    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.getByTestId("menu-file").click();
    await page.getByText("Compare erwin with database", { exact: true }).click();
    await expect(page.getByRole("dialog")).toBeFocused();
  });
});
