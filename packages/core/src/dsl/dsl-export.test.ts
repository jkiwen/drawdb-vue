import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Area } from "../models/area.ts";
import { createEmptyDiagram } from "../models/diagram.ts";
import type { DatabaseType, Diagram } from "../models/diagram.ts";
import type { LogicalDomain } from "../models/domain.ts";
import type { ImportSession } from "../models/import-session.ts";
import type { Table } from "../models/table.ts";
import {
  exportSQL,
  exportSQLWithDiagnostics,
  generateSql,
  renderSql,
  toGeneric,
  toMariadb,
  toMssql,
  toMySQL,
  toOracleSql,
  toPostgres,
  toSqlite,
  type SqlExportDiagnostic,
  type SqlExportOptions,
} from "../export/index.ts";
import { ImportError } from "../serialize/types.ts";
import { importSQL } from "../sql/import/index.ts";
import type { TypeMapping } from "../types/family.ts";
import type { TypeScopeSnapshot } from "../types/resolve.ts";
import { BUILTIN_FAMILIES } from "../types/builtin-families.ts";
import {
  DRAWDB_DSL_FORMAT,
  DRAWDB_DSL_VERSION,
  exportDsl,
  importDsl,
  importDslWithScope,
  type DslDocument,
} from "./index.ts";

const DATABASES: DatabaseType[] = [
  "mysql",
  "mariadb",
  "postgres",
  "sqlite",
  "mssql",
  "oraclesql",
  "generic",
];

const parentDomain: LogicalDomain = {
  id: "d_text_base",
  name: "TextBase",
  family: "string",
  comment: "Parent kept for schema compatibility; inheritance is not followed.",
  builtin: false,
  provenance: { origin: "manual" },
};

const statusDomain: LogicalDomain = {
  id: "d_status",
  name: "OrderStatus",
  family: "string",
  params: { length: 24 },
  physical: {
    postgres: {
      type: "order_status",
      schema: "commerce",
      params: { length: 24 },
      materialized: false,
    },
  },
  parentId: parentDomain.id,
  comment: "Lifecycle of a customer order.",
  builtin: false,
  materialization: "inline",
  provenance: { origin: "manual" },
};

function richDiagram(database: DatabaseType = "postgres"): Diagram {
  const diagram = createEmptyDiagram({
    database,
    title: "Commerce",
    id: "diagram_commerce",
  });
  diagram.description = "Orders and the customers that place them.";
  diagram.sqlHeader = "-- Commerce schema";
  diagram.lastModified = new Date("2026-12-01T10:11:12.000Z");
  diagram.createdAt = "2026-11-01T08:00:00.000Z";
  diagram.metadata = {
    owner: "platform",
    labels: ["commerce", "example"],
    nested: { reviewed: true, revision: 3 },
  };
  diagram.invalidMarkers = [
    {
      ownerId: "t_orders",
      path: "Entity[0]/Attribute[2]/FieldType",
      sourceName: "LegacyType",
      reason: "unsupported",
      original: "LEGACY(3)",
    },
  ];
  const session: ImportSession = {
    id: "import_erwin_1",
    startedAt: "2026-11-01T07:59:00.000Z",
    finishedAt: "2026-11-01T08:00:00.000Z",
    source: {
      kind: "file",
      format: "erwin",
      fileName: "commerce.xml",
      bytes: 12345,
      version: "7.3",
    },
    target: { kind: "new", title: "Commerce", diagramId: diagram.id },
    decisions: {
      conflicts: [{ id: "table:orders", action: "rename" }],
      registerDomains: true,
      keepCoordinates: true,
    },
    counts: {
      tables: 2,
      fields: 5,
      keys: 3,
      relationships: 1,
      domains: 2,
      notes: 1,
      areas: 1,
      skipped: 1,
    },
    entries: [
      {
        level: "warning",
        code: "erwin.unsupported_type",
        path: "Entity[0]/Attribute[2]",
        message: "Kept as an explicit physical type.",
      },
    ],
    outcome: "applied",
  };
  diagram.imports = [session];
  diagram.viewState = {
    viewLayer: "logical",
    displayMode: "custom",
    toggles: { description: true, fields: true, pkUkFk: false, indexes: true },
    overrides: { t_orders: { indexes: false } },
  };
  diagram.domains = [parentDomain, statusDomain];
  diagram.types = [
    {
      id: "ct_address",
      name: "address",
      comment: "Postal address used by composites.",
      materialization: "materialize",
      provenance: { origin: "manual" },
      metadata: { labels: ["geo"] },
      fields: [
        {
          id: "tf_city",
          name: "city",
          type: "VARCHAR",
          length: 40,
          metadata: { pii: false },
        },
        { id: "tf_zip", name: "zip", type: "CHAR", length: 10, values: ["US", "DE"] },
      ],
    },
  ];
  diagram.enums = [
    {
      id: "e_status",
      name: "order_status_enum",
      values: ["draft", "paid", "shipped"],
      metadata: { labels: ["workflow"] },
      materialization: "inline",
      provenance: { origin: "imported", dialect: "postgres" },
    },
  ];
  diagram.notes = [
    {
      id: "n_1",
      x: 12,
      y: 34,
      title: "Review",
      content: "Prices include tax.",
      color: "#ffeeaa",
      width: 220,
      height: 90,
      locked: true,
      metadata: { author: "team" },
    },
  ];
  diagram.subjectAreas = [
    {
      id: "a_1",
      name: "Sales",
      description: "Checkout entities",
      x: -20,
      y: -30,
      width: 640,
      height: 480,
      locked: false,
      color: "#175e7a",
      opacity: 0.12,
      collapsed: true,
      metadata: { labels: ["sales"] },
    },
  ];

  const customers: Table = {
    id: "t_customers",
    name: "customers",
    x: 360,
    y: 40,
    width: 280,
    color: "#eef4ff",
    comment: "People who buy.",
    locked: false,
    hidden: false,
    collapsed: false,
    details: true,
    logical: {
      id: "l_customers",
      name: "Customer",
      description: "A buyer.",
      attributes: [
        {
          id: "a_customer_id",
          name: "Customer ID",
          logicalType: { family: "integer" },
          fieldId: "f_customer_id",
          keyRole: "primary",
          required: true,
        },
        {
          id: "a_customer_name",
          name: "Customer name",
          description: "Display name",
          logicalType: { domainId: parentDomain.id },
          params: { length: 80 },
          fieldId: "f_customer_name",
          keyRole: "alternate",
          required: true,
          values: ["Acme", "Globex"],
        },
      ],
    },
    fields: [
      {
        id: "f_customer_id",
        name: "customer_id",
        fieldType: { type: "INTEGER", flags: { autoincrement: true, unsigned: true } },
        fieldTypeSource: "mapped",
        comment: "Surrogate key",
        notNull: true,
        increment: true,
        unsigned: true,
        default: 0,
        metadata: { sequence: "customer_seq" },
      },
      {
        id: "f_customer_name",
        name: "customer_name",
        fieldType: { type: "VARCHAR", length: 80, flags: { unicode: true } },
        fieldTypeSource: "explicit",
        comment: "Printed on the invoice",
        unique: true,
        notNull: true,
        default: "anonymous",
        check: "customer_name <> ''",
        values: ["Acme", "Globex"],
      },
    ],
    primaryKey: {
      id: "pk_customers",
      logicalName: "Customer PK",
      name: "pk_customers",
      columns: [{ fieldId: "f_customer_id", order: "asc" }],
      comment: "Customer identity",
    },
    uniqueKeys: [
      {
        id: "uk_customers_name",
        logicalName: "Customer name UK",
        name: "uk_customers_name",
        columns: [{ fieldId: "f_customer_name" }],
        comment: "Names are unique",
      },
    ],
    indices: [
      {
        id: "idx_customers_name",
        logicalName: "Customer name lookup",
        name: "idx_customers_name",
        columns: [{ fieldId: "f_customer_name", order: "desc" }],
        unique: false,
        type: "btree",
        comment: "Lookup support",
      },
    ],
    metadata: { layer: "physical", tags: ["crm"] },
  };

  const orders: Table = {
    id: "t_orders",
    name: "orders",
    x: 20,
    y: 40,
    width: 300,
    color: "#fff4e6",
    comment: "Customer orders.",
    locked: true,
    hidden: false,
    collapsed: false,
    details: false,
    inherits: ["t_customers"],
    logical: {
      id: "l_orders",
      name: "Order",
      description: "A submitted order.",
      attributes: [
        {
          id: "a_order_id",
          name: "Order ID",
          logicalType: { family: "integer" },
          fieldId: "f_order_id",
          keyRole: "primary",
          required: true,
        },
        {
          id: "a_customer_id",
          name: "Customer",
          logicalType: { family: "integer" },
          fieldId: "f_order_customer",
          keyRole: "foreign",
          required: true,
        },
        {
          id: "a_status",
          name: "Status",
          logicalType: { domainId: statusDomain.id },
          fieldId: "f_order_status",
          required: true,
          values: ["draft", "paid"],
        },
        {
          id: "a_legacy_note",
          name: "Legacy note",
          logicalType: { family: "text" },
          logicalOnly: true,
        },
      ],
      logicalOnly: false,
    },
    fields: [
      {
        id: "f_order_id",
        name: "order_id",
        fieldType: { type: "INTEGER" },
        fieldTypeSource: "mapped",
        notNull: true,
        increment: true,
        comment: "Order identity",
      },
      {
        id: "f_order_customer",
        name: "customer_id",
        fieldType: { type: "INTEGER" },
        fieldTypeSource: "mapped",
        notNull: true,
        unsigned: true,
      },
      {
        id: "f_order_status",
        name: "status",
        fieldType: {
          type: "order_status",
          precision: 0,
          materialized: false,
        },
        fieldTypeSource: "explicit",
        default: "draft",
        notNull: true,
        metadata: { labels: ["status"] },
      },
      {
        id: "f_order_note",
        name: "note",
        fieldType: { type: "TEXT" },
        fieldTypeSource: "imported",
        nullable: true,
        physicalOnly: false,
      },
    ],
    primaryKey: {
      id: "pk_orders",
      logicalName: "Order PK",
      name: "pk_orders",
      columns: [{ fieldId: "f_order_id" }],
      indexId: "idx_orders_status",
      comment: "Order identity constraint",
    },
    uniqueKeys: [
      {
        id: "uk_orders_status",
        logicalName: "Order status UK",
        name: "uk_orders_status",
        columns: [
          { fieldId: "f_order_customer", order: "asc" },
          { fieldId: "f_order_status", order: "desc" },
        ],
        comment: "One status per customer in this fixture",
      },
    ],
    foreignKeys: [
      {
        id: "fk_orders_customer",
        logicalName: "Order customer FK",
        name: "fk_orders_customer",
        relationshipId: "r_orders_customer",
        comment: "Child side of the relationship",
      },
    ],
    indices: [
      {
        id: "idx_orders_status",
        logicalName: "Open order lookup",
        name: "idx_orders_status",
        columns: [
          { fieldId: "f_order_status", expression: "lower(status)", order: "asc" },
          { fieldId: "f_order_customer", order: "desc" },
        ],
        unique: true,
        type: "btree",
        where: "status <> 'draft'",
        include: ["f_order_note"],
        comment: "Partial covering index",
        supportsRelationshipId: "r_orders_customer",
      },
    ],
    metadata: { layer: "physical", primary: true },
  };
  diagram.tables = [orders, customers];
  diagram.relationships = [
    {
      id: "r_orders_customer",
      startTableId: orders.id,
      startFieldId: "f_order_customer",
      endTableId: customers.id,
      endFieldId: "f_customer_id",
      name: "fk_orders_customer",
      cardinality: "many_to_one",
      updateConstraint: "cascade",
      deleteConstraint: "restrict",
      fields: [
        { startFieldId: "f_order_customer", endFieldId: "f_customer_id" },
      ],
    },
  ];
  diagram.logicalRelationships = [
    {
      id: "r_orders_customer",
      name: "OrderCustomer",
      parentRole: "places",
      childRole: "is placed by",
      cardinality: "one_to_many",
      relationshipType: "non-identifying",
      physicalPending: false,
    },
  ];
  return diagram;
}

describe("metadata exporter DSL", () => {
  it("emits a versioned, JSON-safe document with logical and physical layers separated", () => {
    const diagram = richDiagram();
    const before = JSON.stringify(diagram);
    const document = exportDsl(diagram);

    assert.equal(JSON.stringify(diagram), before, "export must not mutate its source");
    assert.equal(document.format, DRAWDB_DSL_FORMAT);
    assert.equal(document.version, DRAWDB_DSL_VERSION);
    assert.equal(document.scope.dialect, "postgres");
    assert.deepEqual(JSON.parse(JSON.stringify(document)), document);

    const orders = document.physical.tables.find((table) => table.name === "orders");
    assert.ok(orders);
    assert.equal("logical" in orders, false);
    assert.equal("primaryKey" in orders, false);
    assert.equal("fields" in orders, true);
    assert.deepEqual(Object.keys(orders.keys).sort(), [
      "foreignKeys",
      "indices",
      "primaryKey",
      "uniqueKeys",
    ]);
    assert.equal(orders.fields.find((field) => field.name === "status")?.fieldType.materialized, false);
    assert.equal(orders.x, 20);
    assert.equal(orders.locked, true);

    const logical = document.logical.entities.find((entity) => entity.name === "Order");
    assert.ok(logical);
    assert.equal(logical.tableId, "t_orders");
    assert.equal("fields" in logical, false);
    assert.equal(logical.attributes.length, 4);
    assert.equal(logical.attributes.find((attribute) => attribute.id === "a_legacy_note")?.logicalOnly, true);

    assert.deepEqual(document.relationships.physical, diagram.relationships);
    assert.deepEqual(document.relationships.logical, diagram.logicalRelationships);
    assert.deepEqual(document.collections.notes, diagram.notes);
    assert.deepEqual(document.collections.areas, diagram.subjectAreas);
    assert.deepEqual(document.collections.enums, diagram.enums);
    assert.deepEqual(document.typeSystem.composites, diagram.types);
  });

  it("keeps declaration metadata, materialization policy, provenance and parentId", () => {
    const document = exportDsl(richDiagram());
    const domain = document.typeSystem.domains.find((candidate) => candidate.id === statusDomain.id);
    assert.deepEqual(domain, statusDomain);
    assert.equal(domain?.parentId, parentDomain.id);
    assert.equal(domain?.materialization, "inline");
    assert.deepEqual(domain?.physical?.postgres, {
      type: "order_status",
      schema: "commerce",
      params: { length: 24 },
      materialized: false,
    });
    assert.equal(domain?.provenance?.origin, "manual");

    assert.deepEqual(document.collections.enums[0]?.provenance, {
      origin: "imported",
      dialect: "postgres",
    });
    assert.equal(document.collections.enums[0]?.materialization, "inline");
    assert.equal(document.typeSystem.composites[0]?.materialization, "materialize");
    assert.deepEqual(document.typeSystem.composites[0]?.fields[0], {
      id: "tf_city",
      name: "city",
      type: "VARCHAR",
      length: 40,
      metadata: { pii: false },
    });
  });

  it("carries document identity, audit history, metadata and view state", () => {
    const diagram = richDiagram();
    const document = exportDsl(diagram);
    assert.deepEqual(document.document, {
      id: diagram.id,
      title: diagram.title,
      description: diagram.description,
      sqlHeader: diagram.sqlHeader,
      metadata: diagram.metadata,
      invalidMarkers: diagram.invalidMarkers,
      imports: diagram.imports,
      viewState: diagram.viewState,
      lastModified: "2026-12-01T10:11:12.000Z",
      createdAt: diagram.createdAt,
    });
  });

  it("captures the effective family, mapping and domain overrides per layer", () => {
    const diagram = richDiagram();
    const parentOverride: TypeMapping = { type: "NATIVE_APP_TEXT", params: { length: 31 } };
    const childOverride: TypeMapping = { type: "DIALECT_CHILD_TEXT" };
    const scope: TypeScopeSnapshot = {
      application: {
        families: {
          string: {
            defaultParams: { length: 31 },
            mappings: { postgres: parentOverride, generic: parentOverride },
          },
          app_only: {
            mappings: { generic: { type: "APP_ONLY_TYPE" } },
            defaultParams: { length: 7 },
          },
        },
        domains: {
          [parentDomain.id]: { ...parentDomain, comment: "application parent" },
          appDomain: { id: "appDomain", name: "AppDomain", family: "integer" },
          sharedDomain: { id: "sharedDomain", name: "Shared", family: "string", comment: "application" },
        },
      },
      workspace: {
        families: {
          string: {
            defaultParams: { length: 44 },
            mappings: { postgres: childOverride, sqlite: { type: "TEXT" } },
          },
        },
        domains: {
          [parentDomain.id]: { ...parentDomain, comment: "workspace parent" },
          wsDomain: { id: "wsDomain", name: "WorkspaceDomain", family: "boolean" },
          sharedDomain: { id: "sharedDomain", name: "Shared", family: "string", comment: "workspace" },
        },
      },
      diagram: {
        families: { string: { mappings: { mysql: { type: "WORKSPACE_MYSQL_TEXT" } } } },
      },
    };
    const document = exportDsl(diagram, { scope });
    const stringFamily = document.typeSystem.families.find((family) => family.id === "string");
    assert.ok(stringFamily);
    assert.equal(stringFamily.defaultParams?.length, 44);
    assert.deepEqual(stringFamily.mappings.postgres, childOverride);
    assert.deepEqual(stringFamily.mappings.mysql, { type: "WORKSPACE_MYSQL_TEXT" });
    assert.deepEqual(stringFamily.mappings.sqlite, { type: "TEXT" });
    // No layer overrides string.mariadb: the builtin mapping remains.
    const builtinString = BUILTIN_FAMILIES.find((family) => family.id === "string");
    assert.deepEqual(stringFamily.mappings.mariadb, builtinString?.mappings.mariadb);
    const appOnly = document.typeSystem.families.find((family) => family.id === "app_only");
    assert.equal(appOnly?.builtin, false);
    assert.equal(appOnly?.label, "app_only");
    assert.deepEqual(appOnly?.mappings.generic, { type: "APP_ONLY_TYPE" });
    assert.equal(appOnly?.mappings.postgres, undefined);

    const parent = document.typeSystem.domains.find((domain) => domain.id === parentDomain.id);
    // Diagram-owned domains are the nearest definition even if outer layers have a same-id entry.
    assert.equal(parent?.comment, parentDomain.comment);
    // Domains only in outer layers honour workspace > application precedence.
    assert.equal(
      document.typeSystem.domains.find((domain) => domain.id === "sharedDomain")?.comment,
      "workspace",
    );
    assert.deepEqual(
      document.typeSystem.domains.find((domain) => domain.id === statusDomain.id),
      statusDomain,
    );
    // Raw diagram-owned domains always join the diagram layer.
    assert.deepEqual(
      Object.keys(document.scope.layers.diagram.domains ?? {}).sort(),
      [parentDomain.id, statusDomain.id].sort(),
    );
    assert.equal(document.scope.layers.application.domains?.appDomain?.name, "AppDomain");
    assert.equal(document.scope.layers.workspace.domains?.wsDomain?.name, "WorkspaceDomain");
    // Neither export nor snapshot shares mutable references with the source.
    assert.notEqual(document.scope.layers.application.domains?.appDomain, scope.application.domains?.appDomain);
    assert.notEqual(document.logical.entities[0], diagram.tables[0]?.logical);
    assert.notEqual(document.physical.tables[0], diagram.tables[0]);
  });

  it("includes all eleven builtin families and every mapping of each", () => {
    const document = exportDsl(createEmptyDiagram({ database: "generic" }));
    assert.equal(document.typeSystem.families.length, 11);
    for (const family of document.typeSystem.families) {
      assert.equal(family.builtin, true);
      for (const dialect of DATABASES) {
        assert.ok(family.mappings[dialect]?.type, `${family.id} must map ${dialect}`);
      }
    }
    assert.deepEqual(document.logical.entities, []);
    assert.deepEqual(document.physical.tables, []);
    assert.deepEqual(document.typeSystem.domains, []);
    assert.deepEqual(document.typeSystem.composites, []);
    assert.equal("domains" in document.scope.layers.diagram, false);
  });

  it("uses the legacy areas alias when subjectAreas is absent", () => {
    const diagram = createEmptyDiagram();
    const areas: Area[] = [
      { id: "a_legacy", name: "Legacy", x: 0, y: 0, width: 100, height: 80 },
    ];
    diagram.subjectAreas = [];
    delete (diagram as Partial<Diagram>).subjectAreas;
    diagram.areas = areas;
    assert.deepEqual(exportDsl(diagram).collections.areas, areas);
  });
});

describe("DSL reverse import and roundtrip", () => {
  it("restores the rich diagram across JSON text and keeps every layer intact", () => {
    const diagram = richDiagram();
    const document = exportDsl(diagram);
    const wire = JSON.stringify(document);
    const imported = importDslWithScope(wire);

    assert.deepEqual(exportDsl(imported.diagram, { scope: imported.scope }), document);
    assert.deepEqual(JSON.parse(wire), document);
    const back = imported.diagram;
    assert.deepEqual(back.domains, diagram.domains);
    assert.deepEqual(back.types, diagram.types);
    assert.deepEqual(back.enums, diagram.enums);
    assert.deepEqual(back.notes, diagram.notes);
    assert.deepEqual(back.subjectAreas, diagram.subjectAreas);
    assert.deepEqual(back.relationships, diagram.relationships);
    assert.deepEqual(back.logicalRelationships, diagram.logicalRelationships);
    assert.deepEqual(back.metadata, diagram.metadata);
    assert.deepEqual(back.imports, diagram.imports);
    assert.deepEqual(back.viewState, diagram.viewState);
    assert.equal(back.id, diagram.id);
    assert.equal(back.title, diagram.title);
    assert.equal(back.description, diagram.description);
    assert.equal(back.sqlHeader, diagram.sqlHeader);
    assert.equal(back.lastModified, "2026-12-01T10:11:12.000Z");
    assert.equal(back.createdAt, diagram.createdAt);
    assert.equal(back.database, diagram.database);
    assert.deepEqual(back.tables, JSON.parse(JSON.stringify(diagram.tables)));
  });

  it("maps the logical entity back into its physical table and restores key channels", () => {
    const document = exportDsl(richDiagram());
    const imported = importDsl(document);
    const byName = new Map(imported.tables.map((table) => [table.name, table]));
    const orders = byName.get("orders");
    const customers = byName.get("customers");
    assert.ok(orders && customers);
    assert.equal("tableId" in orders.logical, false);
    assert.equal("tableId" in customers.logical, false);
    assert.equal(orders.logical.name, "Order");
    assert.ok(orders.primaryKey && orders.uniqueKeys && orders.foreignKeys && orders.indices);
    assert.ok(customers.primaryKey && customers.uniqueKeys && customers.indices);
    assert.equal(customers.foreignKeys, undefined);
    assert.equal(customers.fields.length, 2);
    assert.equal(orders.fields.find((field) => field.id === "f_order_status")?.fieldTypeSource, "explicit");
  });

  it("roundtrips workspace/application type scope without flattening it into the diagram", () => {
    const source = richDiagram();
    const scope: TypeScopeSnapshot = {
      application: {
        families: {
          string: {
            defaultParams: { length: 30 },
            mappings: { postgres: { type: "APP_TEXT", params: { length: 30 } } },
          },
        },
        domains: {
          appDomain: { id: "appDomain", name: "AppDomain", family: "integer", parentId: "rootDomain" },
        },
      },
      workspace: {
        families: {
          app_only: {
            defaultParams: { length: 6 },
            mappings: { generic: { type: "WORKSPACE_CUSTOM", params: { length: 6 } } },
          },
        },
        domains: {
          wsDomain: { id: "wsDomain", name: "WorkspaceDomain", family: "string", parentId: "appDomain" },
        },
      },
      diagram: { domains: {} },
    };
    const document = exportDsl(source, { scope });
    const wire = JSON.parse(JSON.stringify(document)) as DslDocument;
    const imported = importDslWithScope(wire);
    // Only diagram-owned domains enter Diagram so plain metadata save stays scoped.
    assert.deepEqual(imported.diagram.domains, source.domains);
    // Effective application/workspace declarations remain in typeSystem and scope.
    assert.equal(document.typeSystem.domains.some((domain) => domain.id === "appDomain"), true);
    assert.equal(document.scope.layers.application.domains?.appDomain?.parentId, "rootDomain");
    assert.equal(document.scope.layers.workspace.domains?.wsDomain?.parentId, "appDomain");
    assert.equal(
      document.typeSystem.families.find((family) => family.id === "app_only")?.defaultParams?.length,
      6,
    );
    assert.deepEqual(exportDsl(imported.diagram, { scope: imported.scope }), document);
    assert.deepEqual(importDslWithScope(JSON.stringify(exportDsl(imported.diagram, { scope: imported.scope }))).scope, imported.scope);
  });

  it("imports through JSON text and direct objects identically, without mutating input", () => {
    const document = exportDsl(richDiagram("mysql"));
    const snapshot = JSON.stringify(document);
    const fromObject = importDslWithScope(document);
    const fromText = importDslWithScope(snapshot);
    assert.deepEqual(fromObject, fromText);
    assert.equal(JSON.stringify(document), snapshot);
    assert.deepEqual(exportDsl(fromObject.diagram, { scope: fromObject.scope }), document);
  });

  it("preserves an explicitly absent domain list versus an empty one", () => {
    const absent = createEmptyDiagram();
    delete (absent as Partial<Diagram>).domains;
    const absentDoc = exportDsl(absent);
    assert.equal("domains" in absentDoc.scope.layers.diagram, false);
    assert.equal("domains" in importDsl(absentDoc), false);
    const empty = { ...createEmptyDiagram(), domains: [] };
    const emptyDoc = exportDsl(empty);
    assert.deepEqual(emptyDoc.scope.layers.diagram.domains, {});
    assert.deepEqual(importDsl(emptyDoc).domains, []);
    assert.deepEqual(exportDsl(importDsl(emptyDoc)), emptyDoc);
  });

  it("keeps a builtin-only document stable when the scope is elided", () => {
    const document = exportDsl(richDiagram("generic"));
    const plain = importDsl(document);
    assert.deepEqual(exportDsl(plain), document);
    // importDsl gives no side channel for non-diagram layers; an external
    // application override must use importDslWithScope to survive re-export.
    const withOverride = exportDsl(richDiagram(), {
      scope: {
        application: { families: { string: { mappings: { generic: { type: "APP_TEXT" } } } } },
        workspace: {},
        diagram: {},
      },
    });
    assert.notDeepEqual(exportDsl(importDsl(withOverride)), withOverride);
    const rebridged = importDslWithScope(withOverride);
    assert.deepEqual(exportDsl(rebridged.diagram, { scope: rebridged.scope }), withOverride);
  });

  it("rejects malformed JSON, wrong versions and missing references with structured ImportError codes", () => {
    assert.throws(
      () => importDsl("{not-json"),
      (error: unknown) =>
        error instanceof ImportError &&
        error.code === "dsl.parse_failed" &&
        error.message.includes("not valid JSON"),
    );
    const base = exportDsl(richDiagram());
    const clone = (): DslDocument => JSON.parse(JSON.stringify(base)) as DslDocument;
    let broken = clone();
    (broken as unknown as { format: string }).format = "other-format";
    assert.throws(() => importDsl(broken), (error: unknown) =>
      error instanceof ImportError && error.code === "dsl.invalid_shape" && error.message.includes("at format"));
    broken = clone();
    (broken as unknown as { version: number }).version = 2;
    assert.throws(() => importDsl(broken), (error: unknown) =>
      error instanceof ImportError && error.code === "dsl.unsupported_version" && error.message.includes("Unsupported DSL version: 2"));
    broken = clone();
    (broken.scope as unknown as { dialect: string }).dialect = "duckdb";
    assert.throws(() => importDsl(broken), (error: unknown) =>
      error instanceof ImportError && error.code === "dsl.invalid_shape" && error.message.includes("$.scope.dialect"));
    broken = clone();
    (broken.physical.tables[0] as unknown as Record<string, unknown>).logical = {
      id: "sneaky",
      name: "Sneaky",
      attributes: [],
    };
    // Unknown extra data does not leak into the hydrated table's embedded logical field.
    const imported = importDsl(broken);
    assert.equal(imported.tables[0]?.logical.name, "Order");
  });

  it("reports duplicate, orphan logical entities and unpaired physical tables", () => {
    const base = exportDsl(richDiagram());
    const clone = (): DslDocument => JSON.parse(JSON.stringify(base)) as DslDocument;

    const duplicate = clone();
    duplicate.logical.entities.push({ ...duplicate.logical.entities[0]! });
    assert.throws(() => importDsl(duplicate), (error: unknown) =>
      error instanceof ImportError && error.code === "dsl.invalid_reference" && error.message.includes("more than one logical entity"));

    const orphan = clone();
    orphan.logical.entities.push({ ...orphan.logical.entities[0]!, id: "l_orphan", tableId: "t_missing" });
    assert.throws(() => importDsl(orphan), (error: unknown) =>
      error instanceof ImportError && error.code === "dsl.invalid_reference" && error.message.includes("without a physical table"));

    const missing = clone();
    missing.logical.entities = missing.logical.entities.filter((entity) => entity.tableId !== "t_orders");
    assert.throws(() => importDsl(missing), (error: unknown) =>
      error instanceof ImportError && error.code === "dsl.invalid_reference" && error.message.includes("has no logical entity"));

    const invalidShape = clone();
    (invalidShape.physical.tables[0]!.keys as unknown as { indices: unknown }).indices = {};
    assert.throws(() => importDsl(invalidShape), (error: unknown) =>
      error instanceof ImportError && error.code === "dsl.invalid_shape" && error.message.includes("$.physical.tables[0].keys.indices"));
  });

  it("accepts non-string physical table ids while pairing by canonical string key", () => {
    const source = createEmptyDiagram();
    source.tables = [
      {
        id: 7,
        name: "numeric_ids",
        x: 0,
        y: 0,
        fields: [],
        logical: {
          id: "l_numeric",
          name: "Numeric",
          attributes: [],
          tableId: "stale-owner-link",
        } as never,
      },
    ];
    const document = exportDsl(source);
    assert.equal(document.logical.entities[0]?.tableId, 7);
    assert.equal(document.physical.tables[0]?.id, 7);
    const restored = importDsl(document).tables[0];
    assert.equal(restored?.logical.name, "Numeric");
    assert.equal("tableId" in (restored?.logical ?? {}), false);
    assert.deepEqual(exportDsl(importDsl(document)), document);
  });
});

describe("DSL dialect generator and seven-dialect equivalence", () => {
  const BODY_WRAPPERS: Record<DatabaseType, (diagram: Diagram, options?: SqlExportOptions) => string> = {
    mysql: toMySQL,
    mariadb: toMariadb,
    postgres: toPostgres,
    sqlite: toSqlite,
    mssql: toMssql,
    oraclesql: toOracleSql,
    generic: toGeneric,
  };

  function collect(diagram: Diagram, dialect: DatabaseType): { sql: string; diagnostics: SqlExportDiagnostic[] } {
    const diagnostics: SqlExportDiagnostic[] = [];
    const sql = BODY_WRAPPERS[dialect]!(diagram, { onDiagnostic: (diagnostic) => diagnostics.push(diagnostic) });
    return { sql, diagnostics };
  }

  it("generates SQL from a DSL document after a JSON wire roundtrip", () => {
    for (const dialect of DATABASES) {
      const source = richDiagram(dialect);
      const dsl = exportDsl(source);
      const restored = importDslWithScope(JSON.parse(JSON.stringify(dsl)) as DslDocument);
      const regenerated = exportDsl(restored.diagram, { scope: restored.scope });
      const fromDocument = generateSql(dsl);
      const fromWire = generateSql(regenerated);
      assert.equal(fromWire.sql, fromDocument.sql, `${dialect}: SQL must survive a DSL wire roundtrip`);
      assert.deepEqual(fromWire.diagnostics, fromDocument.diagnostics);
      assert.ok(fromDocument.sql.includes("orders"));
      assert.ok(fromDocument.sql.includes("customers"));
    }
  });

  it("preserves the legacy wrappers' body/header and diagnostic contract through the DSL flow", () => {
    for (const dialect of DATABASES) {
      const source = richDiagram(dialect);
      const dsl = exportDsl(source);
      const expected = collect(source, dialect);
      const direct = collect(importDslWithScope(dsl).diagram, dialect);
      assert.equal(direct.sql, expected.sql, `${dialect}: hydrated diagram must render identically`);
      assert.deepEqual(direct.diagnostics, expected.diagnostics);

      const raw = renderSql(source, dialect);
      assert.equal(raw.sql, expected.sql, `${dialect}: renderSql body`);
      assert.equal(raw.sql.includes("-- Commerce schema"), false);
      assert.deepEqual(raw.diagnostics, expected.diagnostics);
      assert.equal(renderSql(source).sql, raw.sql, `${dialect}: default dialect is the diagram target`);
      assert.equal(renderSql(source).diagnostics.length, raw.diagnostics.length);

      const withHeader = generateSql(dsl);
      assert.equal(withHeader.sql, `-- Commerce schema\n\n${expected.sql}`);
      assert.deepEqual(withHeader.diagnostics, expected.diagnostics);
      const noHeader = generateSql(dsl, { includeHeader: false });
      assert.equal(noHeader.sql, expected.sql);
      assert.deepEqual(noHeader.diagnostics, expected.diagnostics);

      assert.equal(exportSQL(source), withHeader.sql);
      const reported = collect(source, dialect);
      assert.deepEqual(exportSQLWithDiagnostics(source), {
        sql: `-- Commerce schema\n\n${reported.sql}`,
        diagnostics: reported.diagnostics,
      });
    }
  });

  it("generates identical SQL and diagnostics from a DSL for every target dialect", () => {
    const shared = exportDsl(richDiagram("generic"));
    const wire = JSON.stringify(shared);
    for (const dialect of DATABASES) {
      const fromDsl = generateSql(shared, { dialect });
      const fromWire = generateSql(JSON.parse(wire) as DslDocument, { dialect });
      const fromDslBody = generateSql(shared, { dialect, includeHeader: false });
      const direct = renderSql(richDiagram("generic"), dialect);
      assert.equal(fromDsl.sql, fromWire.sql, `${dialect}: wire equality`);
      assert.equal(fromDslBody.sql, direct.sql, `${dialect}: DSL generator equals legacy entry point`);
      assert.equal(fromDsl.sql, `-- Commerce schema\n\n${direct.sql}`, `${dialect}: default header`);
      assert.equal(fromDsl.sql.startsWith("-- Commerce schema\n\n"), true);
      assert.equal(fromDsl.sql.includes("orders"), true);
      assert.deepEqual(fromDsl.diagnostics, direct.diagnostics);
      // On the rich fixture only predicates/includes are expected to fall back.
      for (const diagnostic of fromDsl.diagnostics) {
        assert.equal(diagnostic.severity, "warning");
        assert.equal(diagnostic.dialect, dialect);
        assert.equal(diagnostic.table, "orders");
        assert.equal(diagnostic.index, "idx_orders_status");
      }
    }
    // Target selection is syntax-only and must not rewrite the DSL scope.
    assert.equal(shared.scope.dialect, "generic");
    assert.equal(wire, JSON.stringify(shared));
  });

  it("forwards generator diagnostics via the callback and keeps structured index fallback", () => {
    const source = richDiagram("postgres");
    const dsl = exportDsl(source);
    const reported: SqlExportDiagnostic[] = [];
    const generated = generateSql(dsl, {
      dialect: "mysql",
      onDiagnostic: (diagnostic) => reported.push(diagnostic),
    });
    assert.deepEqual(reported, generated.diagnostics);
    assert.ok(reported.length > 0);
    assert.deepEqual(reported.map((diagnostic) => diagnostic.code), [
      "INDEX_WHERE_UNSUPPORTED",
      "INDEX_INCLUDE_UNSUPPORTED",
    ]);
    for (const diagnostic of reported) assert.equal(diagnostic.dialect, "mysql");
    const blankHeader = generateSql(
      { ...dsl, document: { ...dsl.document, sqlHeader: "   " } },
      { dialect: "mysql" },
    );
    const mysqlBody = generateSql(dsl, { dialect: "mysql", includeHeader: false });
    assert.equal(blankHeader.sql, mysqlBody.sql);
    assert.equal(blankHeader.sql.startsWith("\n"), false);
    assert.equal(blankHeader.sql.trim().length > 0, true);
  });

  it("produces SQL accepted by the existing importer for every dialect it reads", () => {
    const portable = createEmptyDiagram({ database: "generic" });
    portable.tables = [
      {
        id: "t_audit",
        name: "audit_events",
        x: 0,
        y: 0,
        logical: { id: "l_audit", name: "AuditEvent", attributes: [] },
        fields: [
          {
            id: "f_audit_id",
            name: "event_id",
            fieldType: { type: "INTEGER" },
            fieldTypeSource: "explicit",
            notNull: true,
          },
          {
            id: "f_audit_message",
            name: "message",
            fieldType: { type: "VARCHAR", length: 120 },
            fieldTypeSource: "explicit",
            comment: "Human-readable event summary",
          },
        ],
      },
    ];
    const shared = exportDsl(portable);
    // `generic` is an export target only: its COMMENT ON COLUMN statements
    // are outside the legacy generic importer's grammar. Cover all six
    // dialects that `importSQL` actually implements.
    for (const dialect of DATABASES.filter((database) => database !== "generic")) {
      const generated = generateSql(shared, { dialect });
      let imported: Diagram;
      try {
        imported = importSQL(generated.sql, dialect);
      } catch (error) {
        assert.fail(
          `${dialect}: existing importer rejected generated SQL: ${String(error)}\n${generated.sql}`,
        );
      }
      assert.equal(imported.database, dialect);
      assert.equal(imported.tables.length, 1);
      assert.equal(imported.tables[0]?.name, "audit_events");
      assert.deepEqual(
        imported.tables[0]?.fields.map((field) => field.name),
        ["event_id", "message"],
        `${dialect}: imported table keeps its columns in order`,
      );
      // SQL text and diagnostics survive hydration/rendering independently;
      // the importer is the existing public consumer, not a DSL shortcut.
      assert.deepEqual(
        generateSql(shared, { dialect, includeHeader: false }).diagnostics,
        generated.diagnostics,
      );
    }
  });
});
