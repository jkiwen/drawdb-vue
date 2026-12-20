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

  it("roundtrips document-owned diagram family overrides without leaking them outward", () => {
    const source = richDiagram();
    const overrides = {
      families: {
        string: {
          defaultParams: { length: 77 },
          mappings: { postgres: { type: "DIAGRAM_TEXT", params: { length: 77 } } },
        },
      },
    };
    source.typeOverrides = overrides;
    const passed: TypeScopeSnapshot = {
      application: {
        families: { string: { mappings: { postgres: { type: "APP_TEXT" } } } },
      },
      workspace: {},
      diagram: {
        families: { string: { mappings: { postgres: { type: "STALE_TEXT" } } } },
      },
    };
    const document = exportDsl(source, { scope: passed });
    const wire = JSON.parse(JSON.stringify(document)) as DslDocument;
    assert.equal(wire.scope.layers.diagram.families?.string?.mappings?.postgres?.type, "DIAGRAM_TEXT");
    assert.equal(wire.scope.layers.application.families?.string?.mappings?.postgres?.type, "APP_TEXT");
    assert.equal(wire.scope.layers.workspace.families, undefined);
    assert.equal(wire.scope.layers.diagram.families?.string?.defaultParams?.length, 77);

    const imported = importDslWithScope(wire);
    assert.deepEqual(imported.diagram.typeOverrides, overrides);
    assert.equal(imported.scope.diagram.families?.string?.mappings?.postgres?.type, "DIAGRAM_TEXT");
    assert.equal(imported.scope.application.families?.string?.mappings?.postgres?.type, "APP_TEXT");
    assert.deepEqual(exportDsl(imported.diagram, { scope: imported.scope }), document);
    assert.equal(passed.diagram.families?.string?.mappings?.postgres?.type, "STALE_TEXT");
    assert.equal(overrides.families.string.mappings.postgres.type, "DIAGRAM_TEXT");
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
    assert.equal("families" in absentDoc.scope.layers.diagram, false);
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

describe("P1c repair: areas precedence and deep DSL validation", () => {
  const area = (id: string, name: string): Area => ({
    id,
    name,
    x: 1,
    y: 2,
    width: 300,
    height: 200,
  });

  it("exports and round-trips live areas even when subjectAreas is the default empty array", () => {
    const diagram = createEmptyDiagram({ database: "postgres" });
    const live = area("a_live", "Live area");
    assert.deepEqual(diagram.subjectAreas, [], "the default diagram keeps its empty subjectAreas");
    diagram.areas = [live];

    const document = exportDsl(diagram);
    assert.deepEqual(document.collections.areas, [live]);
    const imported = importDsl(document);
    assert.deepEqual(imported.subjectAreas, [live]);
    assert.deepEqual(exportDsl(imported).collections.areas, [live]);
  });

  it("prefers areas when both fields are present, including an explicit empty areas list", () => {
    const diagram = createEmptyDiagram();
    const old = area("a_old", "Stale subjectAreas");
    const live = area("a_new", "Live areas");
    diagram.subjectAreas = [old];
    diagram.areas = [live];
    const preferred = exportDsl(diagram);
    assert.deepEqual(preferred.collections.areas, [live]);
    const imported = importDsl(preferred);
    assert.deepEqual(imported.subjectAreas, [live]);
    assert.deepEqual(exportDsl(imported).collections.areas, [live]);

    diagram.areas = [];
    const explicitlyEmpty = exportDsl(diagram);
    assert.deepEqual(explicitlyEmpty.collections.areas, []);
    assert.deepEqual(exportDsl(importDsl(explicitlyEmpty)).collections.areas, []);
  });

  it("still falls back to subjectAreas when the legacy areas alias is absent", () => {
    const diagram = createEmptyDiagram();
    const subjectArea = area("a_subject", "Subject area");
    diagram.subjectAreas = [subjectArea];
    assert.equal(diagram.areas, undefined);
    assert.deepEqual(exportDsl(diagram).collections.areas, [subjectArea]);
  });

  it("accepts complete view metadata and preserves it through import", () => {
    const document = JSON.parse(JSON.stringify(exportDsl(richDiagram())));
    document.collections.views = [
      {
        id: "v_active",
        name: "active_orders",
        x: 10,
        y: 20,
        width: 320,
        baseTableId: "t_orders",
        joins: [
          {
            id: "j_customer",
            type: "left",
            tableId: "t_customers",
            on: {
              leftTableId: "t_orders",
              leftFieldId: "f_order_customer",
              rightTableId: "t_customers",
              rightFieldId: "f_customer_id",
            },
          },
          { type: "inner", tableId: null, on: null },
        ],
        columns: [
          { id: "vc_id", tableId: "t_orders", fieldId: "f_order_id", alias: "order_key" },
          { id: "vc_literal", tableId: null, fieldId: null, alias: "literal" },
        ],
        conditions: [
          {
            id: "cond_status",
            connector: "AND",
            tableId: "t_orders",
            fieldId: "f_order_status",
            operator: "=",
            value: "draft",
          },
          { id: "cond_count", tableId: null, fieldId: null, operator: ">", value: 0 },
        ],
        comment: "Only active orders",
        materialized: false,
        locked: true,
        hidden: false,
        color: "#ffffff",
        metadata: { note: null, flags: [true, 1, "x"] },
      },
    ];
    const imported = importDsl(document);
    assert.deepEqual(imported.views, document.collections.views);
    assert.deepEqual(exportDsl(imported).collections.views, document.collections.views);
  });

  type MutableDocument = Record<string, any>;
  function cloneRich(): MutableDocument {
    return JSON.parse(JSON.stringify(exportDsl(richDiagram()))) as MutableDocument;
  }

  function rejectsShape(document: unknown, path: string, label: string): void {
    let thrown: unknown;
    try {
      importDsl(document as DslDocument);
    } catch (error) {
      thrown = error;
    }
    assert.ok(
      thrown instanceof ImportError,
      `${label}: expected structured ImportError, got ${String(thrown)}`,
    );
    assert.equal(thrown.code, "dsl.invalid_shape", `${label}: code`);
    assert.ok(
      thrown.message.startsWith(`Invalid DSL at ${path}:`),
      `${label}: expected path ${path}, got ${thrown.message}`,
    );
  }

  function rejects(
    label: string,
    path: string,
    mutate: (document: MutableDocument) => void,
  ): void {
    const document = cloneRich();
    mutate(document);
    rejectsShape(document, path, label);
  }

  it("rejects malformed nested values as ImportError with their failing paths", () => {
    const reported: Array<[string, string, (d: MutableDocument) => void]> = [
      ["null physical field", "$.physical.tables[0].fields[0]", (d) => (d.physical.tables[0].fields[0] = null)],
      ["null index", "$.physical.tables[0].keys.indices[0]", (d) => (d.physical.tables[0].keys.indices[0] = null)],
      ["null composite", "$.typeSystem.composites[0]", (d) => (d.typeSystem.composites[0] = null)],
      ["null domain in a layer", "$.scope.layers.diagram.domains.d_status", (d) => (d.scope.layers.diagram.domains.d_status = null)],
      ["null logical attribute", "$.logical.entities[0].attributes[0]", (d) => (d.logical.entities[0].attributes[0] = null)],
      ["numeric SQL header", "$.document.sqlHeader", (d) => (d.document.sqlHeader = 42)],
      ["null scope family mapping", "$.scope.layers.diagram.families.string.mappings.postgres", (d) => (d.scope.layers.diagram.families = { string: { mappings: { postgres: null } } })],
      ["null effective family", "$.typeSystem.families[0]", (d) => (d.typeSystem.families[0] = null)],
    ];
    reported.forEach(([label, path, mutate]) => rejects(label, path, mutate));
  });

  it("validates scope layers, family overrides and document history fields", () => {
    const cases: Array<[string, string, (d: MutableDocument) => void]> = [
      ["layer not object", "$.scope.layers.application", (d) => (d.scope.layers.application = null)],
      ["bad dialect", "$.scope.dialect", (d) => (d.scope.dialect = "duckdb")],
      ["family parameter", "$.scope.layers.diagram.families.string.defaultParams.length", (d) => (d.scope.layers.diagram.families = { string: { defaultParams: { length: "8" } } })],
      ["mapping type", "$.scope.layers.diagram.families.string.mappings.postgres.type", (d) => (d.scope.layers.diagram.families = { string: { mappings: { postgres: { type: 7 } } } })],
      ["mapping flag", "$.scope.layers.diagram.families.string.mappings.postgres.flags.unsigned", (d) => (d.scope.layers.diagram.families = { string: { mappings: { postgres: { type: "TEXT", flags: { unsigned: "yes" } } } } })],
      ["scoped domain", "$.scope.layers.workspace.domains.d_bad", (d) => (d.scope.layers.workspace.domains = { d_bad: null })],
      ["document id", "$.document.id", (d) => (d.document.id = 7)],
      ["document metadata", "$.document.metadata", (d) => (d.document.metadata = [])],
      ["non-finite metadata", "$.document.metadata.owner", (d) => (d.document.metadata.owner = Number.NaN)],
      ["marker reason", "$.document.invalidMarkers[0].reason", (d) => (d.document.invalidMarkers[0].reason = "guessed")],
      ["marker original", "$.document.invalidMarkers[0].original", (d) => (d.document.invalidMarkers[0].original = 7)],
      ["import source format", "$.document.imports[0].source.format", (d) => (d.document.imports[0].source.format = "csv")],
      ["import source bytes", "$.document.imports[0].source.bytes", (d) => (d.document.imports[0].source.bytes = -1)],
      ["import target kind", "$.document.imports[0].target.kind", (d) => (d.document.imports[0].target.kind = "other")],
      ["import conflict id", "$.document.imports[0].decisions.conflicts[0].id", (d) => (d.document.imports[0].decisions.conflicts[0].id = 7)],
      ["import decision", "$.document.imports[0].decisions.registerDomains", (d) => (d.document.imports[0].decisions.registerDomains = "yes")],
      ["fractional import count", "$.document.imports[0].counts.tables", (d) => (d.document.imports[0].counts.tables = 1.5)],
      ["audit level", "$.document.imports[0].entries[0].level", (d) => (d.document.imports[0].entries[0].level = "fatal")],
      ["audit subject kind", "$.document.imports[0].entries[0].subject.kind", (d) => (d.document.imports[0].entries[0].subject = { kind: "index" })],
      ["import outcome", "$.document.imports[0].outcome", (d) => (d.document.imports[0].outcome = "pending")],
      ["import error", "$.document.imports[0].error", (d) => (d.document.imports[0].error = 7)],
      ["view layer", "$.document.viewState.viewLayer", (d) => (d.document.viewState.viewLayer = "both")],
      ["display mode", "$.document.viewState.displayMode", (d) => (d.document.viewState.displayMode = "grid")],
      ["view toggle", "$.document.viewState.toggles.indexes", (d) => (d.document.viewState.toggles.indexes = "yes")],
      ["view override entry", "$.document.viewState.overrides.t_orders", (d) => (d.document.viewState.overrides.t_orders = null)],
      ["view override toggle", "$.document.viewState.overrides.t_orders.indexes", (d) => (d.document.viewState.overrides.t_orders.indexes = 1)],
    ];
    cases.forEach(([label, path, mutate]) => rejects(label, path, mutate));
  });

  it("validates effective families, domains, composites and enumerations", () => {
    const cases: Array<[string, string, (d: MutableDocument) => void]> = [
      ["family parameter element", "$.typeSystem.families[0].params[0]", (d) => (d.typeSystem.families[0].params[0] = null)],
      ["parameter key", "$.typeSystem.families[0].params[0].key", (d) => (d.typeSystem.families[0].params[0].key = "size")],
      ["family default parameter", "$.typeSystem.families[0].defaultParams.length", (d) => (d.typeSystem.families[0].defaultParams = { length: "8" })],
      ["family mapping type", "$.typeSystem.families[0].mappings.postgres.type", (d) => (d.typeSystem.families[0].mappings.postgres.type = 7)],
      ["family mapping flag", "$.typeSystem.families[0].mappings.postgres.flags.unsigned", (d) => (d.typeSystem.families[0].mappings.postgres.flags = { unsigned: "yes" })],
      ["family builtin", "$.typeSystem.families[0].builtin", (d) => (d.typeSystem.families[0].builtin = "yes")],
      ["domain element", "$.typeSystem.domains[1]", (d) => (d.typeSystem.domains[1] = null)],
      ["domain physical mapping", "$.typeSystem.domains[1].physical.postgres", (d) => (d.typeSystem.domains[1].physical.postgres = null)],
      ["domain schema", "$.typeSystem.domains[1].physical.postgres.schema", (d) => (d.typeSystem.domains[1].physical.postgres.schema = 7)],
      ["domain materialization", "$.typeSystem.domains[1].materialization", (d) => (d.typeSystem.domains[1].materialization = "native")],
      ["domain provenance origin", "$.typeSystem.domains[1].provenance.origin", (d) => (d.typeSystem.domains[1].provenance.origin = "generated")],
      ["domain provenance dialect", "$.typeSystem.domains[1].provenance.dialect", (d) => (d.typeSystem.domains[1].provenance.dialect = "duckdb")],
      ["composite field element", "$.typeSystem.composites[0].fields[0]", (d) => (d.typeSystem.composites[0].fields[0] = null)],
      ["composite field length", "$.typeSystem.composites[0].fields[0].length", (d) => (d.typeSystem.composites[0].fields[0].length = "40")],
      ["composite field values", "$.typeSystem.composites[0].fields[1].values[0]", (d) => (d.typeSystem.composites[0].fields[1].values = [7])],
      ["composite field metadata", "$.typeSystem.composites[0].fields[0].metadata", (d) => (d.typeSystem.composites[0].fields[0].metadata = [])],
      ["composite materialization", "$.typeSystem.composites[0].materialization", (d) => (d.typeSystem.composites[0].materialization = "native")],
      ["enum element", "$.collections.enums[0]", (d) => (d.collections.enums[0] = null)],
      ["enum value", "$.collections.enums[0].values[0]", (d) => (d.collections.enums[0].values[0] = 7)],
      ["enum materialization", "$.collections.enums[0].materialization", (d) => (d.collections.enums[0].materialization = "native")],
      ["enum provenance origin", "$.collections.enums[0].provenance.origin", (d) => (d.collections.enums[0].provenance.origin = "generated")],
    ];
    cases.forEach(([label, path, mutate]) => rejects(label, path, mutate));
  });

  it("validates every logical entity and attribute member", () => {
    const base = "$.logical.entities[0]";
    const attr = `${base}.attributes[0]`;
    const cases: Array<[string, string, (d: MutableDocument) => void]> = [
      ["entity element", base, (d) => (d.logical.entities[0] = null)],
      ["entity table link", `${base}.tableId`, (d) => (d.logical.entities[0].tableId = {})],
      ["entity description", `${base}.description`, (d) => (d.logical.entities[0].description = 7)],
      ["entity logicalOnly", `${base}.logicalOnly`, (d) => (d.logical.entities[0].logicalOnly = "no")],
      ["entity attributes", `${base}.attributes`, (d) => (d.logical.entities[0].attributes = null)],
      ["attribute element", attr, (d) => (d.logical.entities[0].attributes[0] = null)],
      ["attribute id", `${attr}.id`, (d) => (d.logical.entities[0].attributes[0].id = 7)],
      ["attribute name", `${attr}.name`, (d) => (d.logical.entities[0].attributes[0].name = 7)],
      ["attribute description", `${attr}.description`, (d) => (d.logical.entities[0].attributes[0].description = 7)],
      ["attribute logical type", `${attr}.logicalType`, (d) => (d.logical.entities[0].attributes[0].logicalType = null)],
      ["attribute empty logical type", `${attr}.logicalType`, (d) => (d.logical.entities[0].attributes[0].logicalType = {})],
      ["attribute conflicting type", `${attr}.logicalType`, (d) => (d.logical.entities[0].attributes[0].logicalType = { family: "string", domainId: "d_status" })],
      ["attribute family", `${attr}.logicalType.family`, (d) => (d.logical.entities[0].attributes[0].logicalType = { family: 7 })],
      ["attribute domain", `${attr}.logicalType.domainId`, (d) => (d.logical.entities[0].attributes[0].logicalType = { domainId: 7 })],
      ["attribute parameters", "$.logical.entities[1].attributes[1].params.length", (d) => (d.logical.entities[1].attributes[1].params = { length: "80" })],
      ["attribute key role", `${attr}.keyRole`, (d) => (d.logical.entities[0].attributes[0].keyRole = "candidate")],
      ["attribute required", `${attr}.required`, (d) => (d.logical.entities[0].attributes[0].required = "yes")],
      ["attribute field link", `${attr}.fieldId`, (d) => (d.logical.entities[0].attributes[0].fieldId = 7)],
      ["attribute logicalOnly", "$.logical.entities[0].attributes[3].logicalOnly", (d) => (d.logical.entities[0].attributes[3].logicalOnly = 1)],
      ["attribute values", "$.logical.entities[0].attributes[2].values[0]", (d) => (d.logical.entities[0].attributes[2].values = [7])],
    ];
    cases.forEach(([label, path, mutate]) => rejects(label, path, mutate));
  });

  it("validates physical layouts, fields, specs and every key collection", () => {
    const table = "$.physical.tables[0]";
    const field = `${table}.fields[0]`;
    const keys = `${table}.keys`;
    const cases: Array<[string, string, (d: MutableDocument) => void]> = [
      ["table element", table, (d) => (d.physical.tables[0] = null)],
      ["table name", `${table}.name`, (d) => (d.physical.tables[0].name = 7)],
      ["table coordinate", `${table}.x`, (d) => (d.physical.tables[0].x = "0")],
      ["table inherits", `${table}.inherits[0]`, (d) => (d.physical.tables[0].inherits = [7])],
      ["table metadata", `${table}.metadata`, (d) => (d.physical.tables[0].metadata = [])],
      ["field list", `${table}.fields`, (d) => (d.physical.tables[0].fields = null)],
      ["field element", field, (d) => (d.physical.tables[0].fields[0] = null)],
      ["field id", `${field}.id`, (d) => (d.physical.tables[0].fields[0].id = 7)],
      ["field name", `${field}.name`, (d) => (d.physical.tables[0].fields[0].name = 7)],
      ["field type object", `${field}.fieldType`, (d) => (d.physical.tables[0].fields[0].fieldType = null)],
      ["field type name", `${field}.fieldType.type`, (d) => (d.physical.tables[0].fields[0].fieldType.type = 7)],
      ["field type precision", `${field}.fieldType.precision`, (d) => (d.physical.tables[0].fields[0].fieldType.precision = "0")],
      ["field type flags", `${field}.fieldType.flags.unsigned`, (d) => (d.physical.tables[0].fields[0].fieldType.flags = { unsigned: "yes" })],
      ["field source", `${field}.fieldTypeSource`, (d) => (d.physical.tables[0].fields[0].fieldTypeSource = "guess")],
      ["field default object", `${field}.default`, (d) => (d.physical.tables[0].fields[0].default = {})],
      ["field default non-finite", "$.physical.tables[0].fields[2].default", (d) => (d.physical.tables[0].fields[2].default = Number.POSITIVE_INFINITY)],
      ["field check", "$.physical.tables[1].fields[1].check", (d) => (d.physical.tables[1].fields[1].check = 7)],
      ["field unique", "$.physical.tables[1].fields[1].unique", (d) => (d.physical.tables[1].fields[1].unique = "true")],
      ["field nullable", "$.physical.tables[0].fields[3].nullable", (d) => (d.physical.tables[0].fields[3].nullable = "no")],
      ["field notNull", `${field}.notNull`, (d) => (d.physical.tables[0].fields[0].notNull = 0)],
      ["field unsigned", "$.physical.tables[0].fields[1].unsigned", (d) => (d.physical.tables[0].fields[1].unsigned = "yes")],
      ["field increment", `${field}.increment`, (d) => (d.physical.tables[0].fields[0].increment = 1)],
      ["field values", "$.physical.tables[1].fields[1].values[0]", (d) => (d.physical.tables[1].fields[1].values = [false])],
      ["field metadata", "$.physical.tables[0].fields[0].metadata.bad", (d) => (d.physical.tables[0].fields[0].metadata = { bad: 1n })],
      ["keys object", `${keys}`, (d) => (d.physical.tables[0].keys = null)],
      ["primary key object", `${keys}.primaryKey`, (d) => (d.physical.tables[0].keys.primaryKey = null)],
      ["primary key columns", `${keys}.primaryKey.columns`, (d) => (d.physical.tables[0].keys.primaryKey.columns = null)],
      ["primary key column", `${keys}.primaryKey.columns[0]`, (d) => (d.physical.tables[0].keys.primaryKey.columns[0] = null)],
      ["primary key field id", `${keys}.primaryKey.columns[0].fieldId`, (d) => (d.physical.tables[0].keys.primaryKey.columns[0].fieldId = {})],
      ["primary key order", "$.physical.tables[1].keys.primaryKey.columns[0].order", (d) => (d.physical.tables[1].keys.primaryKey.columns[0].order = "up")],
      ["index expression", `${keys}.indices[0].columns[0].expression`, (d) => (d.physical.tables[0].keys.indices[0].columns[0].expression = 7)],
      ["primary key index link", `${keys}.primaryKey.indexId`, (d) => (d.physical.tables[0].keys.primaryKey.indexId = 7)],
      ["unique key element", `${keys}.uniqueKeys[0]`, (d) => (d.physical.tables[0].keys.uniqueKeys[0] = null)],
      ["unique key name", `${keys}.uniqueKeys[0].name`, (d) => (d.physical.tables[0].keys.uniqueKeys[0].name = 7)],
      ["unique key columns", `${keys}.uniqueKeys[0].columns`, (d) => (d.physical.tables[0].keys.uniqueKeys[0].columns = null)],
      ["foreign key element", `${keys}.foreignKeys[0]`, (d) => (d.physical.tables[0].keys.foreignKeys[0] = null)],
      ["foreign key relationship link", `${keys}.foreignKeys[0].relationshipId`, (d) => (d.physical.tables[0].keys.foreignKeys[0].relationshipId = 7)],
      ["index element", `${keys}.indices[0]`, (d) => (d.physical.tables[0].keys.indices[0] = null)],
      ["index name", `${keys}.indices[0].name`, (d) => (d.physical.tables[0].keys.indices[0].name = 7)],
      ["index unique", `${keys}.indices[0].unique`, (d) => (d.physical.tables[0].keys.indices[0].unique = "yes")],
      ["index type", `${keys}.indices[0].type`, (d) => (d.physical.tables[0].keys.indices[0].type = "bitmap")],
      ["index where", `${keys}.indices[0].where`, (d) => (d.physical.tables[0].keys.indices[0].where = 7)],
      ["index include", `${keys}.indices[0].include[0]`, (d) => (d.physical.tables[0].keys.indices[0].include = [{}])],
      ["index comment", `${keys}.indices[0].comment`, (d) => (d.physical.tables[0].keys.indices[0].comment = 7)],
      ["index relationship link", `${keys}.indices[0].supportsRelationshipId`, (d) => (d.physical.tables[0].keys.indices[0].supportsRelationshipId = 7)],
    ];
    cases.forEach(([label, path, mutate]) => rejects(label, path, mutate));
  });

  it("validates relationships, notes and areas", () => {
    const cases: Array<[string, string, (d: MutableDocument) => void]> = [
      ["physical relationship element", "$.relationships.physical[0]", (d) => (d.relationships.physical[0] = null)],
      ["physical relationship start", "$.relationships.physical[0].startTableId", (d) => (d.relationships.physical[0].startTableId = {})],
      ["relationship field pair element", "$.relationships.physical[0].fields[0]", (d) => (d.relationships.physical[0].fields[0] = null)],
      ["relationship field pair end", "$.relationships.physical[0].fields[0].endFieldId", (d) => (d.relationships.physical[0].fields[0].endFieldId = {})],
      ["logical relationship element", "$.relationships.logical[0]", (d) => (d.relationships.logical[0] = null)],
      ["logical relationship type", "$.relationships.logical[0].relationshipType", (d) => (d.relationships.logical[0].relationshipType = "odd")],
      ["logical relationship pending", "$.relationships.logical[0].physicalPending", (d) => (d.relationships.logical[0].physicalPending = "no")],
      ["note element", "$.collections.notes[0]", (d) => (d.collections.notes[0] = null)],
      ["note title", "$.collections.notes[0].title", (d) => (d.collections.notes[0].title = 7)],
      ["note content", "$.collections.notes[0].content", (d) => (d.collections.notes[0].content = 7)],
      ["note metadata", "$.collections.notes[0].metadata.author", (d) => (d.collections.notes[0].metadata.author = () => "x")],
      ["area element", "$.collections.areas[0]", (d) => (d.collections.areas[0] = null)],
      ["area opacity", "$.collections.areas[0].opacity", (d) => (d.collections.areas[0].opacity = "0.5")],
      ["area collapsed", "$.collections.areas[0].collapsed", (d) => (d.collections.areas[0].collapsed = 1)],
      ["area width", "$.collections.areas[0].width", (d) => (d.collections.areas[0].width = "640")],
    ];
    cases.forEach(([label, path, mutate]) => rejects(label, path, mutate));
  });

  it("validates view joins, columns, conditions and metadata", () => {
    const withView = (): MutableDocument => {
      const document = cloneRich();
      document.collections.views = [
        {
          id: "v_validation",
          name: "validation_view",
          x: 0,
          y: 0,
          joins: [
            {
              id: "j1",
              type: "left",
              tableId: null,
              on: { leftTableId: "t", leftFieldId: "f", rightFieldId: "g" },
            },
          ],
          columns: [{ id: "vc1", tableId: null, fieldId: "f", alias: "value" }],
          conditions: [
            { id: "c1", connector: "AND", tableId: "t", fieldId: "f", operator: "=", value: "x" },
          ],
        },
      ];
      return document;
    };
    const cases: Array<[string, string, (d: MutableDocument) => void]> = [
      ["view element", "$.collections.views[0]", (d) => (d.collections.views[0] = null)],
      ["view id", "$.collections.views[0].id", (d) => (d.collections.views[0].id = {})],
      ["view name", "$.collections.views[0].name", (d) => (d.collections.views[0].name = 7)],
      ["view base table", "$.collections.views[0].baseTableId", (d) => (d.collections.views[0].baseTableId = {})],
      ["view joins", "$.collections.views[0].joins", (d) => (d.collections.views[0].joins = {})],
      ["view join element", "$.collections.views[0].joins[0]", (d) => (d.collections.views[0].joins[0] = null)],
      ["view join id", "$.collections.views[0].joins[0].id", (d) => (d.collections.views[0].joins[0].id = {})],
      ["view join type", "$.collections.views[0].joins[0].type", (d) => (d.collections.views[0].joins[0].type = 7)],
      ["view join table", "$.collections.views[0].joins[0].tableId", (d) => (d.collections.views[0].joins[0].tableId = {})],
      ["view join on", "$.collections.views[0].joins[0].on", (d) => (d.collections.views[0].joins[0].on = 7)],
      ["view join required field", "$.collections.views[0].joins[0].on.rightFieldId", (d) => (d.collections.views[0].joins[0].on = { leftTableId: "t", leftFieldId: "f" })],
      ["view join left field", "$.collections.views[0].joins[0].on.leftFieldId", (d) => (d.collections.views[0].joins[0].on.leftFieldId = {})],
      ["view columns", "$.collections.views[0].columns[0]", (d) => (d.collections.views[0].columns = [null])],
      ["view column id", "$.collections.views[0].columns[0].id", (d) => (d.collections.views[0].columns[0].id = {})],
      ["view column table", "$.collections.views[0].columns[0].tableId", (d) => (d.collections.views[0].columns[0].tableId = {})],
      ["view column field", "$.collections.views[0].columns[0].fieldId", (d) => (d.collections.views[0].columns[0].fieldId = {})],
      ["view column alias", "$.collections.views[0].columns[0].alias", (d) => (d.collections.views[0].columns[0].alias = 7)],
      ["view conditions", "$.collections.views[0].conditions[0]", (d) => (d.collections.views[0].conditions = [null])],
      ["view condition connector", "$.collections.views[0].conditions[0].connector", (d) => (d.collections.views[0].conditions[0].connector = 7)],
      ["view condition operator", "$.collections.views[0].conditions[0].operator", (d) => (d.collections.views[0].conditions[0].operator = 7)],
      ["view condition value", "$.collections.views[0].conditions[0].value", (d) => (d.collections.views[0].conditions[0].value = {})],
      ["view materialized", "$.collections.views[0].materialized", (d) => (d.collections.views[0].materialized = "yes")],
      ["view locked", "$.collections.views[0].locked", (d) => (d.collections.views[0].locked = 1)],
      ["view metadata", "$.collections.views[0].metadata.bad", (d) => (d.collections.views[0].metadata = { bad: Number.NaN })],
    ];
    cases.forEach(([label, path, mutate]) => {
      const document = withView();
      mutate(document);
      rejectsShape(document, path, label);
    });
  });

  it("rejects circular and non-JSON metadata without overflowing the stack", () => {
    const circular = cloneRich();
    circular.document.metadata.self = circular.document.metadata;
    rejectsShape(circular, "$.document.metadata.self", "circular metadata");

    const nonFinite = cloneRich();
    nonFinite.collections.notes[0].metadata.depth = Number.NEGATIVE_INFINITY;
    rejectsShape(
      nonFinite,
      "$.collections.notes[0].metadata.depth",
      "non-finite note metadata",
    );
  });

});

describe("P1c compatibility: legacy SQL export and strict external DSL validation", () => {
  const legacyExporters: Record<DatabaseType, (diagram: Diagram) => string> = {
    mysql: toMySQL,
    mariadb: toMariadb,
    postgres: toPostgres,
    sqlite: toSqlite,
    mssql: toMssql,
    oraclesql: toOracleSql,
    generic: toGeneric,
  };

  function withCustomerIndexType(diagram: Diagram, type: string): Diagram {
    const index = diagram.tables
      .find((table) => table.name === "customers")
      ?.indices?.find((entry) => entry.name === "idx_customers_name");
    assert.ok(index, "the rich fixture must contain the customer lookup index");
    (index as unknown as { type?: unknown }).type = type;
    return diagram;
  }

  it("keeps legacy Diagram entry points tolerant of runtime index types", () => {
    for (const dialect of DATABASES) {
      for (const type of ["bitmap", "BTREE", " btree "]) {
        const source = withCustomerIndexType(richDiagram(dialect), type);
        const raw = renderSql(source, dialect);
        const reported: SqlExportDiagnostic[] = [];
        const complete = exportSQLWithDiagnostics(source, {
          onDiagnostic: (diagnostic) => reported.push(diagnostic),
        });
        const header = source.sqlHeader?.trim();
        assert.equal(
          complete.sql,
          header ? `${header}\n\n${raw.sql}` : raw.sql,
          `${dialect}/${type}: header follows the legacy contract`,
        );
        assert.equal(exportSQL(source), complete.sql, `${dialect}/${type}: SQL text`);
        assert.deepEqual(reported, complete.diagnostics, `${dialect}/${type}: callback`);
        assert.deepEqual(raw.diagnostics, complete.diagnostics, `${dialect}/${type}: diagnostics`);
        assert.equal(legacyExporters[dialect](source), raw.sql, `${dialect}/${type}: to* wrapper`);
        assert.equal(source.sqlHeader, "-- Commerce schema", `${dialect}/${type}: input unchanged`);
        assert.equal(raw.sql.includes("-- Commerce schema"), false);
        assert.equal(raw.sql.includes("BITMAP"), false);

        const statement = raw.sql
          .split(";")
          .find((part) => part.includes("idx_customers_name"));
        assert.ok(statement, `${dialect}/${type}: the index is rendered`);
        const typeDiagnostics = raw.diagnostics.filter(
          (diagnostic) => diagnostic.index === "idx_customers_name" && diagnostic.feature === "type",
        );
        if (type === "bitmap") {
          assert.deepEqual(typeDiagnostics, [
            {
              code: "INDEX_TYPE_UNSUPPORTED",
              severity: "warning",
              dialect,
              table: "customers",
              index: "idx_customers_name",
              feature: "type",
              value: "bitmap",
              message:
                `${dialect} cannot export type index semantics for "idx_customers_name" on "customers" ` +
                "(bitmap); exported with the dialect's default index type.",
            },
          ], `${dialect}/${type}: unknown type falls back with a warning`);
          assert.doesNotMatch(statement, /USING|BITMAP/i);
        } else {
          assert.deepEqual(typeDiagnostics, [], `${dialect}/${type}: normalized type is supported`);
          if (["mysql", "mariadb", "postgres"].includes(dialect)) {
            assert.match(statement, /USING BTREE\b/, `${dialect}/${type}: normalized USING method`);
          } else {
            assert.doesNotMatch(statement, /USING\s+BTREE/i, `${dialect}/${type}: no method syntax`);
          }
        }
      }
    }
  });

  it("still rejects raw or non-canonical index types on external DSL input", () => {
    const path = "$.physical.tables[0].keys.indices[0].type";
    for (const type of ["bitmap", "BTREE", " btree "]) {
      const document = exportDsl(richDiagram());
      const index = document.physical.tables[0]?.keys.indices?.[0];
      assert.ok(index, "the rich fixture must contain a physical index");
      (index as unknown as { type: unknown }).type = type;

      const expected = (error: unknown): boolean =>
        error instanceof ImportError &&
        error.code === "dsl.invalid_shape" &&
        error.message.startsWith(`Invalid DSL at ${path}:`);
      assert.throws(() => importDsl(JSON.parse(JSON.stringify(document))), expected, `${type}: import object`);
      assert.throws(() => importDslWithScope(JSON.stringify(document)), expected, `${type}: import text`);
      assert.throws(() => generateSql(document), expected, `${type}: generateSql document`);
      assert.throws(() => generateSql(JSON.parse(JSON.stringify(document))), expected, `${type}: generateSql wire`);
    }
  });
});
