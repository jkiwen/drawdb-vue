#!/usr/bin/env node
/**
 * Writes the `.expected.json` of an erwin fixture (README, "写完之后我会做什么").
 *
 * The file holds what the importer currently reports for one XML: the counts of
 * `ErwinImportReport`, the imported table names, and the normalised snapshot.
 * `samples.test.ts` compares the counts and the names when the file exists, so a
 * change in the reader that moves a count shows up as a failing fixture.
 *
 * Usage
 *   node --experimental-strip-types scripts/erwin-snapshot.mjs <file.xml> [--out <path>] [--dialect <name>]
 *
 * Without `--out` the file is written next to the XML as `<scenario>.expected.json`.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { importErwinXml } from "../packages/core/src/erwin/erwin-import.ts";
import { readErwinDocument } from "../packages/core/src/erwin/erwin-model.ts";
import { snapshotOfDiagram } from "../packages/core/src/erwin/schema.ts";

function usage(message) {
  if (message) process.stderr.write(`${message}\n`);
  process.stderr.write("usage: erwin-snapshot.mjs <file.xml> [--out <path>] [--dialect <name>]\n");
  process.exit(2);
}

const args = process.argv.slice(2);
let file;
let out;
let dialect;
for (let index = 0; index < args.length; index += 1) {
  const arg = args[index];
  if (arg === "--out") out = args[++index];
  else if (arg === "--dialect") dialect = args[++index];
  else if (arg === "-h" || arg === "--help") usage("");
  else if (file === undefined && !arg.startsWith("--")) file = arg;
  else usage(`unknown argument: ${arg}`);
}
if (!file) usage("");

const path = resolve(file);
const xml = readFileSync(path, "utf8");
const document = readErwinDocument(xml);
const { diagram, report } = importErwinXml(xml, dialect ? { database: dialect } : {});
const scenario = basename(path).replace(/\.xml$/i, "");
const target = out ? resolve(out) : join(dirname(path), `${scenario}.expected.json`);

const payload = {
  scenario,
  version: document.version,
  report: {
    entities: report.entities,
    attributes: report.attributes,
    fields: report.fields,
    relationships: report.relationships,
    keys: report.keys,
    skipped: report.skipped.length,
  },
  tables: diagram.tables.map((table) => table.name).sort(),
  snapshot: snapshotOfDiagram(diagram, { source: basename(path) }),
};

writeFileSync(target, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
process.stdout.write(
  `${scenario}: ${report.entities} entities, ${report.attributes} attributes, ${report.fields} fields, ` +
    `${report.relationships} relationships, ${report.keys} keys, ${report.skipped.length} skipped\n` +
    `wrote ${target}\n`,
);
