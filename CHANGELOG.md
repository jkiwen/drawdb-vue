# Changelog

All notable changes of the drawDB Vue workspace are recorded in this file. The
format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the
packages follow [semantic versioning](https://semver.org/).

> The packages are **not published to npm**. The version number marks the state
> of the development; the distribution is built and verified locally with
> `pnpm run pack:packages` (see the readme).

## Unreleased

### @drawdb/core

- ERWin 7 XML Standard File import through `importErwinXml` / `readErwinDocument`:
  logical and physical names, domain type resolution, keys, indexes, foreign keys
  and tolerant reports for skipped or asymmetric content. Nine authored fixtures
  cover baseline, domains, keys, types, unsupported extensions, unknown elements,
  asymmetry, an ERWin 5 legacy alias and a 54-table scale case alongside the real
  message-center sample.
- Read-only schema snapshots and drift comparison through `snapshotOfDiagram`,
  `snapshotOfErwinDocument`, `snapshotFromColumnRows`, `snapshotFromDescribeText`,
  `mergeSnapshots`, `compareSchemaSnapshots`, `canonicalType` and
  `formatSchemaComparison`, with type aliases and configurable name/type/key checks.
- Schema snapshots now include relationship-backed foreign keys and normalize
  Oracle aliases. The SQL readers restore exported quoted identifiers, supported
  cross-dialect types, empty tables, Oracle foreign-key alterations and Generic
  table/column comments, so authored models can be compared with their own
  re-imported DDL without false drift.
- Table and column comments round-trip through all seven SQL dialects, preserving
  apostrophes (including adjacent quotes), LF newlines, literal backslashes,
  Windows paths and Unicode. Native syntax covers MySQL, MariaDB and PostgreSQL;
  MSSQL uses extended properties, Oracle/Generic use `COMMENT ON`, and SQLite
  markers reversibly escape backslashes, carriage returns and block-comment
  delimiters; non-blank SQLite comments retain leading and trailing whitespace in
  raw imports and in `snapshotOfDiagram` for SQLite diagrams. Other diagram-dialect
  snapshots and `snapshotOfErwinDocument` continue to trim outer comment whitespace.
  MSSQL, Oracle and Generic normalize CRLF input to LF. Generic restores each `COMMENT ON` column value
  exactly once. Declared primary, unique and foreign key names survive export
  and import, and the authored erwin DDL round-trip tests assert these metadata
  fields directly rather than relying only on schema diffs.
  Comments containing only whitespace keep their existing omission/fallback behavior;
  a logical-description fallback is normalized.
- `resolveType` restores the documented parameter priority: attribute overrides
  domain, which overrides family defaults, which overrides parameters carried
  by a physical mapping or a domain's dialect-specific physical shape.

### @drawdb/vue-sdk

- `File → Compare erwin with database` opens a read-only dialog that compares an
  erwin XML model with SQL DDL for the current dialect or a DBX table-description
  snapshot. It reports invalid inputs with stable messages, clears stale results when
  inputs or the mode change, never edits the diagram, and is localized in all 51
  locales. Opening focuses the dialog (Escape works before any click), closing
  restores focus to the menu trigger, and its Generic DDL path reads the editor's
  own exported column comments.
- The issues panel carries a third channel: the diagnostics of the last import
  are archived with the diagram, so a rejected or partly applied erwin import
  stays readable after the import wizard is closed. The subject of a message
  is resolved back to its table or field when the diagram is displayed, the
  message can be clicked to jump to it, and a repeated import of the same
  problem keeps only the newest one.
- The layout of a large diagram asks before it moves the tables: more than
  fifty tables in one operation open a confirmation first, because a grid or
  an automatic arrangement of a hundred tables is expensive to undo by hand.
- The field overview of a table is a button: it opens the issues tab on the
  diagnostics of that table, the same way the validate command does.

## 0.2.0

The second version closes the gap with the React application of drawDB. Every
capability of the phase 2 plan is in the SDK now, with the tests to hold it.

### @drawdb/core

- The quality validation of a diagram: `validateDiagram` reports structured
  issues with a code, a severity and the parameters of the message, for the
  tables, the fields, the indices, the constraints, the types, the enums, the
  views and the relationships.
- The automatic layout with dagre (`autoArrange`) and the inference of the
  relationships from the foreign keys (`inferRelationships`).
- The import and the export of a diagram as JSON (`exportDiagramJson`,
  `importDiagramJson`), including the legacy `.ddb` shape and the diagnostics
  of a rejected file.
- The missing commands: the batch of relationships, the automatic layout and
  the rest of the table, field and relationship operations.
- The type registry and the plugins gained the entries the editors needed.

### @drawdb/vue-sdk

- The canvas can be edited in place: the relationships are drawn between two
  handles, the fields are reordered by dragging, the tables are locked and the
  viewport is zoomed, with the minimap.
- The side panel carries every editor of the React application: the views, the
  types, the enums, the custom types, the SQL header and the issues panel.
- The dialogs: the SQL preview, the import (SQL, DBML and JSON), the image
  export and the automatic relationships.
- The fullscreen mode, the image export (`exportPng`) and the keyboard driven
  editing.
- The stores gained the actions of the phase 2 features and the selection was
  split into a store of its own.

### drawdb-vue-app

- The application imports and exports a diagram as JSON, arranges the tables
  and opens the issues of the diagram from its own toolbar.

### The workspace

- The workspace test runner runs every spec of every package in one process,
  with the Vue single file components compiled on the fly and the mocks of the
  UI library.

### The polish of the canvas and the chrome

The work below landed after the plan and ships in the same version. The
commits, in the order they landed:

| Commit | Content |
|---|---|
| `2fc5574` | The canvas of the SDK gets its first stylesheet, and the areas are selected, resized and moved like the tables |
| `fd71864` | The design system of the operation areas: the sheet of the tokens of the SDK, the top operation area, the left operation area and the shell of the application |
| `1e371b5` | The menu of the editor answers on its own, the dialogs live in the SDK, and the end to end tests of the application join the suite |
| `89352a7` | The relationship of the canvas is drawn where its ends are |
| `8eaacb7` | A link can end on a table, and the dialog of the relationship asks for its ends |
| `0c4e472` | The end of a drag lands on the grid |
| `465903a` | The lock of a table is honoured, the edit of a field keeps the style of the field, and a note is an element of the canvas |
| `7bfc902` | The type of a field is reachable |
| `4fcdcbc` | The details of a table open inside the table, and the table grows to fit them |
| `f56c6f3` | The areas fold, lock and hold what they contain |

The canvas of the SDK had no stylesheet at all: the class names of the tables,
of the fields and of the relationships existed in the templates only, so the
browser drew unstyled elements. The work below aligns the canvas with the
React application of drawDB.

The chrome around the canvas had no system either. The top operation area and
the left operation area each carried their own spacing, their own colours and
their own idea of what a control looks like: the four menu groups ran into
each other as `FileEditViewHelp`, the seven buttons of the toolbar stood in a
single undifferentiated row, the ten tabs of the side panel wrapped flat over
three lines without grouping or a heading, and the sizes and the gaps were
hard-coded per component. The work below gives both areas one design system,
and the application shell the same one.

The areas had the second half of the defect: they were drawn, and nothing else.
The pointer that landed on an area cleared the selection and panned the canvas,
so an area could not be selected; its corner had no handle; and a diagram that
kept its areas in `subjectAreas` hid them as soon as a new area was added.

The drag had the third: a table was picked with the left button and stayed where
it was until the button came up, because its position was written once, at the
release, and nothing read the movement of the pointer in between. A release
outside of the canvas never ended the gesture, and a click recorded a move of
zero.

#### @drawdb/vue-sdk

- The first stylesheet of the SDK (`packages/sdk/src/components/Canvas/canvas.css`):
  the dotted background of the canvas, the table with its border, its shadow and
  its colour strip, the header, the rows of the fields, the grip, the handles,
  the relationship with its hover animation, the areas, the notes, the views,
  the minimap and the dark theme.
- The relationships no longer cross the tables: the control points of the curve
  follow the position of the two anchors and not the order of the relationship.
- The cardinality is drawn as a label (`1` or `n`), like the reference.
- The marks of the fields follow the reference: the primary key is a key icon,
  a field that accepts the null value shows a question mark, and the delete
  button appears only while the pointer is on the row.
- The height of the header of a table follows the height of its comment, so
  that the anchors of the relationships stay on the fields.
- The areas of the canvas are selected, resized and moved like the tables: a
  click selects one and outlines it in blue, the handle in its corner changes
  its size while the pointer moves (80×60 at the smallest), and the tables that
  sit inside an area follow it, in one change of the history.
- The writes of the areas (`addArea`, `updateArea`, `removeArea`,
  `previewAreaPositions`, `moveElements`) go through the element actions of the
  store and land in the collection the diagram reads (`areas` or
  `subjectAreas`), so an imported diagram keeps the areas of its file.
- A table and an area follow the pointer while they are dragged: every frame
  moves them with a preview (`previewTablePositions`, `previewAreaPositions`)
  that the history does not record and that the autosave does not see, and the
  release writes the whole gesture once. One undo returns the drag — an area
  with the tables inside it — to where it started, a release above a panel of
  the editor still ends the gesture, and a press without movement records
  nothing.

- One design system for the chrome of the editor: a new sheet of tokens
  (`packages/sdk/src/styles/tokens.css`) declares the spacing rhythm (4, 8, 12
  and 16 pixels), the radii, the font family, the type scale (title, body,
  meta, micro), the surfaces, the lines and the motion (120ms and 180ms). Every
  colour is mapped onto a variable of the UI library, so the editor keeps
  following the theme of the host and the dark theme for free.
- The top operation area: the menu groups are eight pixels apart and hover as
  pills; the title and the database moved to the right of the menu, so the two
  rows of the header no longer collide; the seven buttons of the toolbar are
  split into three labelled groups — create, viewport, show — with hairline
  dividers, and the pair of the zoom carries the label "ZOOM" instead of
  relying on the symbols alone.
- The left operation area: the tab strip became a tinted band, the tabs carry
  the type scale and a rounded hover, the rows of the lists share one
  treatment, and the empty states use the muted colour of the tokens instead
  of a hard-coded grey.
- Every control of the editor shows a two pixel focus ring, and every
  transition of the editor is dropped to one millisecond when the system asks
  for a reduced motion.

#### @drawdb/core

- The classification of the types and their colours (`classifyTypeFamily`,
  `typeColor`, `TYPE_COLORS`), so that the canvas paints the type of a field
  with the colour of its family.
- `CompositeCommand` wraps the changes of one gesture, so that the drag of a
  group of elements — an area and the tables inside it — is one entry of the
  history and one undo puts them all back.

#### drawdb-vue-app

- The shell of the application follows the same tokens as the editor: one
  spacing rhythm, one type scale, a visible focus ring on every control, a
  24 pixel minimum for the targets, and a press feedback on the buttons.
- The actions of the header have a hierarchy: "New diagram" is the primary
  action, the other two are ghost buttons, so the accent is not used three
  times for three different actions.
- The native file picker of the browser no longer shows on the page: the
  `.visually-hidden` rule the import button relies on was referenced but never
  declared, so the raw control of the browser was drawn next to the button.

#### The example

- The example is now a harness with two pages: the page of the SDK and the
  page of the application, which mounts the real `drawdb-vue-app`. Each page
  labels the three regions the documentation talks about — the test panel and
  its buttons, the component area of the SDK and the core area the test
  asserts on — so it is clear who owns what.

#### The workspace

- The build of the distribution of the SDK creates the directory of a new
  stylesheet instead of failing with `ENOENT`.
- The task graph of turbo is named `tasks`, which is the name turbo 2 expects;
  the old name `pipeline` was rejected by the installed version.

#### The menu, the dialogs and the tests that drive them
- **@drawdb/vue-sdk**: the menu of the editor answers on its own. `runEditorMenu(key, actions)` runs the action behind a key of the menu and returns whether the editor handled it; `isHostOwnedMenuKey(key)` names the five keys that belong to the host application (a new diagram, an opened file, the relationship editor, the documentation and the page about). The commands of the editor gained `deleteSelection()` and `exportJson()`.
- **@drawdb/vue-sdk**: the dialogs live in the SDK and share their state through a store (`sqlPreview`, `import`, `imageExport`, `autoRelationships`, with the format of the preview and of the import). The preview names its format, the import names the format and the database, and the export of an image reads the live canvas for its preview.
- **@drawdb/core**: the IndexedDB adapter writes a plain copy of a diagram. The structured clone of the browser refuses a reactive proxy, so saving a diagram that the editor had touched failed.
- **drawdb-vue-app**: the application reaches the editor through a bridge (`window.__DRAWDB__`), which the end to end tests use to drive the editor from the browser. The service of the JSON can now download a JSON text that the editor produced.
- **The end to end tests of the application**: the commands of a plugin and the validation, the SQL of MySQL, PostgreSQL and SQLite, the editing of a table in the side panel, the language of the editor and the persistence in the browser.
- **The workspace**: the mock of the UI library of the specifications holds the container `NConfigProvider` and the `NGlobalStyle`, so the specifications that mount the editor no longer report unresolved components.

#### The defects of the canvas and the work that closed them
- **@drawdb/core**: the area carries an optional `collapsed` flag and an optional `locked` flag next to its `color`, so a folded or a locked area survives the round trip of the diagram JSON and the storage of the browser. The `Area` gained a unit specification of its own.
- **@drawdb/vue-sdk**: the membership rule of an area is the **overlap of the two rectangles** and not the corner of the element any more (`areaHolds` in `packages/sdk/src/utils/elements.ts`). An element that lies in an area belongs to it, even when it hangs over the edge, so the fold, the lock and the drag answer the same question the same way. The rule still needs no field in the model, so a diagram keeps its arrangement through a round trip of the JSON.
- **@drawdb/vue-sdk**: a collapsed area hides the tables, the notes and the views it holds, and the relationships that reach out of it are counted on a badge of the title bar (`AreaLinkBadge.vue`) instead of being lost. The fold and the expand are one undoable command each.
- **@drawdb/vue-sdk**: a locked area refuses every change of the elements it holds, the way it refuses its own. The only write that still goes through is the one that only touches the lock, so a locked area can be unlocked again. A locked note keeps the button that unlocks it, and a locked table says so in the side panel: its inputs are disabled and the buttons that would change it are gone.
- **@drawdb/vue-sdk**: an area has a panel of its own (`AreaDetails.vue`) for the name, the description, the colour and the opacity of its background. The panel hangs below the area and is drawn outside of its group, so a press inside it neither moves the area nor reaches the canvas.
- **@drawdb/vue-sdk**: the relationship of the canvas is drawn where its ends are. The stylesheet of the dialog of the relationship and the group of the relationship on the canvas carried the same class name, and the `left: 50%` of the dialog moved the canvas element 652 pixels out of the view. The class of the canvas is its own now, and a specification holds the two apart.
- **@drawdb/vue-sdk**: a link that ends on a table without a primary key ends on the first field of that table, instead of being cancelled without a word.
- **@drawdb/vue-sdk**: the details of a table open **inside** the table, share the edit style of the canvas and the table grows to fit them. The height of a table follows the details it shows, so the anchors of the relationships stay on the fields.
- **@drawdb/vue-sdk**: the type of a field is reachable. The hover of the row took the marks of the field away, so the name of the field stretched over the type and the double click opened the wrong input. The marks keep their own place now.
- **@drawdb/vue-sdk**: a note is an element of the canvas and not a picture: it is dragged, resized, written in and locked. A drag that ends outside of the canvas lands on the grid, like the reference does.
- **@drawdb/vue-sdk**: the drag of the pointer is written on the screen while the pointer moves, and the release writes the whole gesture once.

## 0.1.0

The first version of the Vue workspace. It publishes two packages and one
standalone application.

### @drawdb/core

- The data model of a diagram: tables, fields, relationships, notes, areas,
  enums, views and custom types.
- The export of SQL for seven dialects: MySQL, PostgreSQL, SQLite, MariaDB,
  MSSQL, Oracle SQL and a generic dialect.
- The import of SQL into a diagram, with the same seven dialects, including the
  inline primary keys, the composite foreign keys and the indices.
- The support of DBML: the parser, the exporter, the difference between two
  diagrams and the reconciliation of a parsed diagram with an existing one.
- The command pattern with an undo and a redo history (`CommandManager`).
- The storage adapters: an in-memory adapter and an IndexedDB adapter behind a
  common interface.
- The registry of the metadata schemas and the manager of the plugins with the
  extension points.
- The registry of the data types of the seven dialects, generated from the types
  of drawDB.

### @drawdb/vue-sdk

- The `DrawDBEditor` component with the controlled and the uncontrolled mode,
  the automatic saving, the loading of the plugins and the events.
- The canvas with the drag, the zoom, the selection and the virtualization of
  the elements, in the physical and in the logical view.
- The header, the side panel with the tables, the relationships, the notes, the
  areas, the enums, the views and the types.
- The five stores (diagram, interface, history, settings and saving) and the
  composables for the selection, the viewport, the drag, the keyboard
  shortcuts, the canvas events, the virtualization and the storage.
- The fifty-one locales of drawDB, migrated to Vue I18n, and the fallback to
  English for a missing translation.
- The type declarations of the whole public surface.

### drawdb-vue-app

- The standalone application with the list of the diagrams, the editor and the
  templates, and the persistence in the browser.

### The workspace

- The continuous integration (the type check, the build and the tests) and the
  release workflow that publishes the two packages.
- The end to end tests with Playwright and the integration tests of the
  application.
- The documentation: the readmes of the workspace and of the three packages, the
  design of the SDK and the plan of the implementation.
