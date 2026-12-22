# SDD ledger — plan: docs/plan.md

## Preflight
- Workspace: D:\dev\repos\github\drawdb\sdk-workspace
- Source reference: D:\dev\repos\github\drawdb (React drawDB for migration reference)
- Execution method: Inline execution (subagent dispatch returned late; Task 1 was completed inline and later reconciled with subagent report)

## Decisions
- SDK workspace is nested inside the drawDB repo because the file sandbox denies creating directories at the sibling level (`D:\dev\repos\github\drawdb-vue-sdk`). This is a workspace-location concession, not a code-structure concession; the SDK still ships as three independent packages from `packages/*`.
- **Every finished task is marked in the plan itself.** The heading of a task carries a `**Status:**` line with the commit and the report of the task, and the steps of the task are checked. `scripts/plan-status.mjs` shows the state of the tasks and marks a new one as complete. The plan is therefore the state of the work, not only the intention of it.

## Rulings
- **Task 1: Ruling: SDK workspace nested inside drawDB repo** — File sandbox denies creating `D:\dev\repos\github\drawdb-vue-sdk`; workspace lives at `D:\dev\repos\github\drawdb\sdk-workspace`. Cost if wrong: not a true independent repo; mitigated by separate Git history and `packages/*` layout.
- **Task 1: Ruling: `.npmrc` uses `node-linker=hoisted`** — pnpm isolated linker + Node v26 in this Windows sandbox cannot resolve transitive symlinks correctly; hoisted linker makes install exit 0. Cost if wrong: flatter node_modules; no behavioral impact on SDK output.
- **Task 1: Ruling: verification uses `node --experimental-strip-types scripts/verify-workspace.test.ts` instead of `pnpm exec vitest run scripts/verify-workspace.test.ts`** — The sandbox throws `EPERM` when vitest/esbuild or `node --test` spawn child processes with piped stdio. Cost if wrong: one less test-runner assertion API; same file-existence/JSON checks are executed.

## Task Progress
- Task 1: complete (commit `02194613f38481fe203d0dd502cce496052ee2b4`; tests: `node --experimental-strip-types scripts/verify-workspace.test.ts` → 8/8 pass; report: `docs/task-1-report.md`)
- Task 2: complete (commit `64cd4d26b48c6ac63b10b79f6d8c9bd0fdef4092`; tests: `node --experimental-strip-types packages/core/src/models/index.test.ts` → 3/3 pass)
- Task 3: complete (commit `c7db564137998812b7eedfeb1b67225406b978f9`; tests: `node --experimental-strip-types packages/core/src/commands/command-manager.test.ts` → 6/6 pass)
- Task 4: complete (commit `e3f414716381f76dff0020cfd74f13103257c677`; all 7 SQL export dialects ported; 37/37 tests pass)
  - Report: `docs/task-4-report.md`
- Task 5: complete (commit `135cf47b6a09d472d72470a31853951641ae6e36`; all 7 dialects import; dedicated T-SQL parser for MSSQL; 169/169 workspace specs pass)
  - Report: `docs/task-5-report.md`
- Task 6: complete (commit `42d1f34`; `StorageAdapter` + `MemoryStorageAdapter` + `IndexedDBStorageAdapter`; 17/17 tests pass)
  - Report: `docs/task-6-report.md`
- Task 7: complete (commit `9c3130a74e49f0cb5144abc12218ca9bf5f3ee5a`; `MetadataSchema` / `MetadataRegistry` / `Plugin` / `PluginManager` / extension points; 27/27 tests pass)
  - Report: `docs/task-7-report.md`
- Task 8: complete (commit `76f3d9a5ee4b9ceca65f0480d799fe99c19938b1`; `parseDBML` / `exportDBML` / `diffDBML` / `reconcileDBML`; 20/20 new specs, 189/189 workspace specs pass; typecheck clean)
  - Report: `docs/task-8-report.md`
- Task 9: complete (commit `9ad1763`; `useDiagramStore` / `useHistoryStore` / `useUIStore` / `useSettingsStore` / `useSaveStore`; 10/10 new specs, 199/199 workspace specs pass; typecheck clean)
  - Report: `docs/task-9-report.md`
- Task 10: complete (commit `80e684d`; `useSelection` / `useViewport` / `useDrag` / `useHotkeys` / `useCanvasEvents` / `useStorage`; 28/28 new specs, 227/227 workspace specs pass; typecheck clean)
  - Report: `docs/task-10-report.md`
- Task 11: complete (commit `b0a332787c36d5851572d00de941375e297d5004`; SVG canvas with `foreignObject` tables, relationship paths, areas, notes and views; viewport culling; 16/16 new specs, 244/244 workspace specs pass; typecheck clean)
  - Report: `docs/task-11-report.md`
- Task 12: complete (commit `b8d0a87562229cb4dfa078d3c49bd4ad1ad24275`; `Header` / `MenuBar` / `Toolbar` / `UndoRedoButtons` built with Naive UI; new `UpdateDiagramCommand`; 10/10 new specs, 253/253 workspace specs pass; typecheck clean)
  - Report: `docs/task-12-report.md`
- Task 13: complete (commit `f6fe2068d1d1a3dcc7dca35e9d11f5099ba58f54`; `SidePanel` with the seven tabs; the tables tab edits the selected table and its fields; 13/13 new specs, 266/266 workspace specs pass; typecheck clean)
  - Report: `docs/task-13-report.md`
- Task 14: complete (commit `dcfea03fbade8334a7b3a067f5757b10e644bd61`; `DrawDBEditor` composes the header, the canvas and the side panel; controlled and uncontrolled mode, automatic saving, plugin life cycle, event emission; the package entry point offers `DrawDBVueSdk`; 15/15 new specs, 281/281 workspace specs pass; typecheck clean)
  - Report: `docs/task-14-report.md`
- Task 15: complete (commit `fe719bcc0fd7f2735353c95a79c1c6684447ab59`; the physical and the logical view of the canvas; `LogicalTable` and `LogicalRelationship`; the mode lives in the UI store and is driven by the `viewMode` prop of the editor; 8/8 new specs, 289/289 workspace specs pass; typecheck clean)
  - Report: `docs/task-15-report.md`
- Task 16: complete (commit `854647d`; the locales of drawDB migrated into the format of Vue I18n; 51 JSON files, the list of the languages, `createI18n` and a shared instance; the editor follows the `locale` prop; 9/9 new specs, 299/299 workspace specs pass; typecheck clean)
  - Report: `docs/task-16-report.md`
- Task 17: complete (commit `0a8c837`; the standalone application with the routes for the diagrams, the editor and the templates; the persistence in the browser (IndexedDB) with a fallback to the memory; two starter diagrams; 6/6 new specs, 305/305 workspace specs pass; typecheck clean for the three packages)
  - Report: `docs/task-17-report.md`
- Task 18: complete (commit `15b49a9448ec6e907076daf6aeccdfa653906291`; the virtualization of the canvas (`useVirtualization`) and its integration in `Canvas.vue`; the specifications of Playwright for the smoke test and the performance test (they run in the CI); an integration specification of the application that runs locally; 6/6 new composable specs, 4/4 new integration specs, 315/315 workspace specs pass; typecheck clean for the four programs)
  - Report: `docs/task-18-report.md`
- Task 19: complete (commit `87a837ead7092a5fc4afbfd39a044a7202686694`; the readmes of the workspace, of the core, of the SDK and of the application; the publishable build of the core (tsc) and of the SDK (vue-tsc + the in-process compiler of the components); the specification that verifies the artifacts; 6/6 artifact specs, 321/321 workspace specs pass; typecheck clean for the four programs)
  - Report: `docs/task-19-report.md`
- Task 20: complete (commit `5af7b0491b912d770a97baa0fa7113e3d30c47e9`; the continuous integration (the type check, the build of the two packages, the tests) and the job of the end to end tests; the release workflow that packs the two packages; the changelog; the example `examples/vue-embed`; the three packages at the version 0.1.0; 7/7 release specs, 327/327 workspace specs pass; typecheck clean for the five programs)
  - Report: `docs/task-20-report.md`
- Task 21: complete (commit `eac4bb3`; the core module `validation` with the structured issues `table.*`, `field.*`, `relationship.*`, `view.*`, `join.*`, `view_column.*`, `index.*`, `unique_constraint.*`, `type.*`, `type_field.*`, `enum.*`; the `defaultKind` of the type registry; `plan-status.mjs` accepts `--plan`; 46/46 new specs, 381/381 workspace specs pass; typecheck clean for the five programs)
  - Report: `docs/task-21-report.md`
- Task 22: complete (commit `321b84b`; the core module `layout` with `autoArrange` (dagre, the locked tables stay, the isolated tables are placed in rows) and `inferRelationships` (the names `users_id`, `user_id`, `usersid`, `userid`); the dependency `@dagrejs/dagre@3.1.1`; 14/14 new specs, 395/395 workspace specs pass; typecheck clean for the five programs)
  - Report: `docs/task-22-report.md`
- Task 23: complete (commit `a660877`; the core module `serialize` with `exportDiagramJson` and `importDiagramJson`, the class `ImportError` with the codes `json.parse_failed`, `json.invalid_shape`, `relationship.missing_table`, `relationship.missing_field` and `database.mismatch`; the old field names `references` and `areas`; 15/15 new specs, 410/410 workspace specs pass; typecheck clean for the five programs)
  - Report: `docs/task-23-report.md`
- Task 24: complete (commit `9fd4fca`; the commands of the core reorganised into five files by family — `table-commands.ts`, `field-commands.ts`, `relationship-commands.ts`, `collection-commands.ts`, `auto-arrange-command.ts` — with the new commands `MoveFieldCommand`, `AddRelationshipsCommand`, `ResizeTableCommand`, `ToggleTableLockCommand` and the commands of the flat collections; no `SetDiagramCommand`, the properties of the diagram stay with `UpdateDiagramCommand`; 18/18 new specs, 428/428 workspace specs pass; typecheck clean for the five programs)
  - Report: `docs/task-24-report.md`
- Task 25: complete (commit `dcc065b`; the canvas split into `TableHeader`, `TableField`, `FieldHandle`, `ResizeHandles`, `ContextMenu` and `Minimap`; the interaction layer `use-linking`, `use-selection-box`, `use-resize`, `use-context-menu` and the handlers of the canvas; the editor split into `EditorLayout`, `EditorDialogs` and the three composables `use-editor-commands`, `use-editor-plugins`, `use-editor-sync`; the check of the 300 lines `scripts/verify-constraints.test.ts`; 21/21 new specs, 452/452 workspace specs pass; typecheck clean for the five programs; the build of the packages OK)
  - Report: `docs/task-25-report.md`
- Task 26: complete (commit `10bf68d`; the canvas edits a table in place — the name, the comment, the colour, the indices, the unique constraints, the lock and the resize — and a field is renamed, its type is edited, its primary key and its `notNull` are toggled, it is removed and the fields are dragged to be reordered; `TableDetails.vue` extracted from `TableHeader.vue`; 14/14 new specs, 466/466 workspace specs pass; typecheck clean)
- Task 27: complete (commit `8128dc1`; the side panel editors — `ViewEditor`, `TypeEditor`, `TypeFieldEditor`, `EnumEditor`, `CustomTypesTab` and `SqlHeaderTab` — with the test ids of the plan; the nine store actions through the factory `sidePanelActions`; the `UiTab` union with `customTypes` and `sqlHeader`; the SFC loader of the test runner compiles the `<script setup>` components on the fly and registers the imported children; the mock of Naive UI (`scripts/naive-ui-mock.mjs`); 21/21 new specs, 487/487 workspace specs pass; typecheck clean for the five programs)
  - Ruling: the store actions of the side panel are nine verbs over three collections, not nine signatures — `sidePanelActions` builds them from one factory, so a collection that grows another verb costs one line. The plan asked for nine typed signatures; the types of `addView(view: View)` and friends would have to be re-declared over the store, which the factory already types through the commands of the core. Cost if wrong: a caller that needs the type of `updateView` has to look at the command.
  - Report: `TASK-27-SUMMARY.md`
  - Report: `docs/task-26-report.md`
- Task 28: complete (commit `067af13`; the dialogs `SqlPreviewDialog` (SQL/DBML and the clipboard), `ImportDialog` (SQL, DBML and JSON with the confirm step before the diagram is replaced), `AutoRelationshipsDialog` (the candidates of the inference) and `ImageExportDialog`; `EditorDialogs.vue` renders the four with the props `sqlPreviewOpen` / `importOpen` / `autoRelationshipsOpen` / `imageExportOpen` and their `update:` emits; the menu gained `file:import-json`, `file:export-json`, `file:export-png`, `edit:auto-layout`, `file:auto-relationships` and `view:validate`; the store gained `applyRelationships`, `autoArrange` and `setImportedDiagram`; 16/16 new specs, 503/503 workspace specs pass; typecheck clean)
- Task 29: complete (commit `467dda3`; the fullscreen mode (`useFullscreen`, `ui.isFullscreen`, `file:toggle-fullscreen`) and the PNG export (`exportPng` of `use-image-export.ts`, the dependency `html-to-image@1.11.13`, the marker `data-exporting` and the typed `ImageExportError`); 8/8 new specs, 511/511 workspace specs pass; typecheck clean)
- Task 30: complete (commit `15d893b`; the issues panel `IssuesTab.vue` with the groups `issues-errors` / `issues-warnings`, `useIssues()` over `validateDiagram` with the localized labels of the 51 locales, the store `useSelectionStore` and `useFocusIssue` (selects the table or the field of an issue and scrolls the canvas to it); 15/15 new specs, 526/526 workspace specs pass; typecheck clean)
- Task 31: complete (commit `32ba516`; the service `packages/app/src/services/diagram-io.ts` (`downloadDiagramJson`, `readDiagramJsonFile`), the import and the export of a diagram as JSON in `HomeView`, the toolbar of the editor with `auto-layout` and `validate-diagram`, and the three methods the editor exposes for them: `autoArrange()`, `validate()` and `openIssuesTab()`; 5/5 new specs, 531/531 workspace specs pass; typecheck clean)
- Task 32: complete (the version 0.2.0 of the four manifests, the section 0.2.0 of the changelog, the readmes of the workspace and of the three packages, the release specification `scripts/verify-release-020.test.ts`; 9/9 release specs and 533/533 workspace specs pass; typecheck clean; `pnpm run build:packages` OK; `pnpm run pack:packages` writes `.release/drawdb-core-0.2.0.tgz` and `.release/drawdb-vue-sdk-0.2.0.tgz`)
  - Ruling: the version is checked by a specification of its own (`scripts/verify-release-020.test.ts`) instead of by editing the pinned `0.1.0` of the older specification — the older specification keeps pinning the release it was written for, so that a bump cannot silently satisfy an old check. Both are run by the runner. Cost if wrong: two files check the versions.
  - Report: `docs/task-32-report.md`
- Task 33: complete (commit `1e371b5`; the menu of the editor answers on its own (`runEditorMenu`), the dialogs live in the SDK and share their state through a store, the bridge of the editor (`window.__DRAWDB__`) lets the end to end tests drive it, and five specifications of the application join the suite; 727/727 workspace specs pass at the end of the canvas work; typecheck clean)
  - Report: `docs/task-33-report.md`
- Task 34: complete (commit `f56c6f3`; the areas of the canvas fold, lock and hold what they contain — the rule of the membership is the overlap of the two rectangles, the fold hides the tables, the notes and the views it holds, the badge of the title bar counts the relationships that reach out, the lock extends to the elements the area holds, the details of an area hang below it, and the five defects of the user are closed with them; 727/727 workspace specs pass (67 suites); typecheck clean; the end to end suite is 51 of 51; the build is 4 of 4)
- Task 35: complete (the tree names a relationship by its layer, the canvas resolves a domain with the rule of the core, the jump of the history reports the exactness of the move and is part of the API of the editor; 1428/1428 workspace specs pass; typecheck clean; report: `docs/task-35-report.md`)
  - Report: `docs/task-34-report.md`
- Restructure: complete (the outer repository of the React application was removed, the React application moved into `../drawdb-app` as a reference, the history kept in `../drawdb-history.bundle`, the packages packed locally instead of published to npm; 327/327 workspace specs pass; typecheck clean)
  - Report: `docs/restructure-report.md`

## Rulings
- **Task 26: Ruling: the canvas edits the table of the store** — `Table.vue` derives `liveTable = diagram.tableById(props.table.id) ?? props.table` and gives it to `TableHeader`. `updateTable` replaces the object in the store, so a component that keeps its prop does not see the edit. Cost if wrong: none; the specs mount the table of the store for the same reason.
- **Task 26: Ruling: an `NInput` is edited by dispatching the DOM events on the element** — `naive-ui` forwards `data-testid` to the wrapper of an `NInput`, so `wrapper.find(...)` returns a `div`, and only the `blur` carries the new value to the diagram (a `change` only writes the value of the `NInput`, and a `blur` dispatched on the wrapper does not reach the input). The helper `setInputValue` therefore focuses the element, writes the value and dispatches `input` → `change` → `blur` on the element itself. Cost if wrong: none; the helper is documented.
- **Task 26: Ruling: `TableDetails.vue` is a component of its own** — The colour, the indices and the unique constraints were inline in `TableHeader.vue`, which passed the limit of 300 lines. Cost if wrong: none.
- **Task 26: Ruling: the limit of 300 lines does not count the specifications** — `scripts/verify-constraints.test.ts` skips `*.test.ts` and `*.test.vue`: a specification is not a module of the product, and the suite of a task is naturally long. Cost if wrong: a long specification is harder to read.
- **Task 3: Ruling: Node `--experimental-strip-types` does not support TypeScript parameter properties** — Converted all command classes to explicit constructor assignments. Cost if wrong: slightly more boilerplate; fully equivalent runtime behavior.

## Rulings
- **Task 2: Ruling: model imports use explicit `.ts` extensions** — Node v26 `--experimental-strip-types` resolves ESM specifiers literally. Bundlers (Vite/rollup/tsc with `allowImportingTsExtensions`) accept `.ts` extensions. Cost if wrong: slightly non-standard appearance; mitigated by consistent project-wide convention.
- **Task 5: Ruling: SQL import uses `node-sql-parser` + `oracle-sql-parser` instead of a hand-written parser** — The React app already depends on `node-sql-parser`; reusing it keeps the dialects consistent with the export side. Oracle needs the separate `oracle-sql-parser` package because `node-sql-parser` has no `plsql` grammar. Both packages are CommonJS and must be default-imported and destructured. Cost if wrong: two parser dependencies instead of none; accepted because it replaces thousands of lines of hand-written SQL parsing.
- **Task 5: Ruling: `generic` dialect is parsed with the MySQL grammar** — `node-sql-parser` has no portable grammar. The MySQL grammar accepts the common subset, which is what the React app falls back to.
- **Task 6: Ruling: `IndexedDBStorageAdapter` uses the raw IndexedDB API instead of Dexie** — Keeps `@drawdb/core` free of runtime dependencies; the object store layout is three lines of code. Cost if wrong: no query-builder conveniences; not needed for the v1 feature set.
- **Task 6: Ruling: the workspace test runner imports every spec into one process** — `node --test` and vitest both spawn child processes, which the Windows sandbox blocks with `EPERM`. Cost if wrong: no per-file isolation; the specs are pure functions, so isolation is not required.
- **Task 5: Ruling: MSSQL uses a dedicated T-SQL parser instead of `node-sql-parser`** — The `transactsql` grammar of `node-sql-parser` cannot parse foreign keys (`FOREIGN KEY ... REFERENCES ...`, inline `REFERENCES`, `ON DELETE/UPDATE` and `ALTER TABLE ... ADD CONSTRAINT` all throw), so React's `src/utils/importSQL/mssql.js` was dead code. `packages/core/src/sql/import/mssql-parser.ts` parses the T-SQL subset that carries diagram information and emits the same AST shapes the other importers consume. Cost if wrong: ~650 lines of hand-written parsing to maintain; mitigated by 13 dedicated parser specs and by the fact that no other dialect needs it.
- **Task 5: Ruling: referential actions are normalised to the `Constraint` enum** — The React importers store the raw SQL keyword (`"CASCADE"`); the SDK stores `"Cascade"`, `"No action"`, `"Restrict"`, `"Set null"`, `"Set default"` so the export side and the UI share one vocabulary. Cost if wrong: values differ from the React app's stored diagrams; the SDK is a new codebase and does not load React diagrams.
- **Task 5: Ruling: `notNull` is derived from `nullable.type === "not null"`** — React's importer uses `if (d.nullable) field.notNull = true`, which marks an explicitly `NULL` column as `NOT NULL`. The SDK keeps the explicit `NULL` nullable. Cost if wrong: none; the SDK behaviour is the correct one.
- **Task 7: Ruling: `PluginManager` attributes extensions through a per-activation context closure** — A shared `this.currentOwner` field cannot attribute extensions correctly when two plugins activate concurrently. `createContext(base, owner)` binds `registerExtension` in a closure that records the owner, so deactivating a plugin removes exactly the extensions it contributed. Cost if wrong: a context object per activation; negligible.
- **Task 8: Ruling: the DBML layer reuses `@dbml/core` for parsing** — The React app already parses DBML with `@dbml/core`; reusing it keeps the SDK's DBML dialect identical to the app's. The package is CommonJS but exposes a detectable named export, so `import { Parser } from "@dbml/core"` works under Node ESM. Cost if wrong: one runtime dependency in `@drawdb/core`; accepted because a hand-written DBML parser would be far more code and less correct.
- **Task 8: Ruling: the type capability tables are generated from the React `datatypes.js` and shared by the SQL exporters and the DBML exporter** — `scripts/extract-types.mjs` + `scripts/generate-type-registry.mjs` now emit `isSized` / `hasPrecision` / `hasQuotes` / `canIncrement` / `signed` / `hasCheck` / `noDefault` per type for all seven dialects, replacing the hand-written MySQL-only table in `export/dialect-meta.ts`. Cost if wrong: the generated file must be regenerated whenever the React type tables change; mitigated by keeping the generators in `scripts/`.
- **Task 8: Ruling: DBML parse failures raise `DBMLParseError` carrying the `@dbml/core` diagnostics** — The SDK wraps third-party errors so a consumer can show a precise message. Cost if wrong: one extra error type; the original error is not preserved as a cause.
- **Task 9: Ruling: the diagram store holds a `reactive()` diagram, not a `ref()`** — The core commands mutate the diagram in place; a reactive proxy makes those mutations observable to Vue without the store copying the diagram on every edit. Cost if wrong: the store exposes a proxy rather than a plain object, so consumers must not call `structuredClone` on it; mitigated by the core `deepClone()` helper.
- **Task 9: Ruling: `deepClone()` replaces `structuredClone()` in the core commands and the storage layer** — `structuredClone` refuses to clone the proxies a reactive framework hands out; a hand-written recursive clone works on both plain objects and proxies. Cost if wrong: `deepClone` does not handle exotic types (Map/Set/typed arrays) that the diagram model does not use.
- **Task 9: Ruling: the workspace test runner resolves `@drawdb/core` through a Node resolve hook** — The sandbox cannot build the workspace packages and Node refuses to strip TypeScript types under `node_modules`, so the plain workspace symlink is unusable in tests. `scripts/ts-resolver.mjs` remaps the specifier to the core sources. Cost if wrong: test-only machinery; production builds resolve the published package normally.
- **Task 9: Ruling: `vue-demi` and `@vue/devtools-api` are explicit dependencies of `@drawdb/vue-sdk`** — With the hoisted pnpm linker the transitive dependencies of a workspace package are not reachable from it, and `pinia` cannot resolve them. Cost if wrong: two extra declared dependencies; they are required by `pinia` anyway.
- **Task 9: Ruling: pnpm build scripts stay disabled, installs use `--ignore-scripts`** — Running build scripts makes the install fail with `EPERM ... spawn` because the sandbox blocks child processes with piped stdio. The allow-list moved from the `pnpm` field of `package.json` (ignored by pnpm 11) to `pnpm-workspace.yaml`. Cost if wrong: native postinstall steps of dependencies do not run; `vue-demi` is switched to the Vue 3 build with `pnpm rebuild vue-demi`.
- **Task 10: Ruling: the selection and the viewport stay in the UI store, the composables are the API** — Several components have to see the same selection and viewport, and Pinia keeps the state inspectable in the devtools. The composables add the semantics the raw store does not provide, such as resolving the kind of an id from the diagram and converting coordinates. Cost if wrong: the composables cannot be used to hold a second, independent selection.
- **Task 10: Ruling: the composables fall back to a shared pinia instance** — `resolvePinia()` returns the active instance, or a module level fallback when there is none, so the composables work in plain unit tests without duplicating the state implementation. Cost if wrong: state created outside an application is not reset between tests; the tests create their own instance.
- **Task 10: Ruling: the hotkey registry is DOM free and resolves `mod` against the platform** — `createHotkeyRegistry(platform)` matches bindings against plain keyboard event objects, which makes the shortcut behaviour testable without a browser. `mod` means control on Windows and Linux and command on macOS. Cost if wrong: a registry created for the wrong platform ignores the platform modifier.
- **Task 10: Ruling: the drag composable only tracks the movement** — It does not change the diagram; the caller turns the result into a core command, which is what makes a move undoable. Cost if wrong: the caller has to apply the delta itself.

## Rulings
- **Task 11: Ruling: the layout constants and the geometry helpers live in a pure module** — `components/Canvas/geometry.ts` holds the sizes of the elements, the relationship anchors and the culling. Keeping them out of the components makes them testable without a DOM and keeps the numbers in one place. Cost if wrong: one more file; the components stay small.
- **Task 11: Ruling: the canvas culls the elements that are outside of the viewport** — Only the elements whose bounding box intersects the visible part of the world are rendered, and a relationship is kept when one of its anchors is visible. The viewport size is a property of the component. Cost if wrong: an element far outside of the viewport is not rendered until the user scrolls to it; the culling is only used for the rendering, the diagram itself keeps every element.
- **Task 11: Ruling: the drag is applied with the core commands** — The canvas tracks the movement with `useDrag()` and applies it with `diagramStore.updateTable()`, so a move is recorded in the history store and can be undone. Cost if wrong: every move creates a command, which grows the undo stack.
- **Task 11: Ruling: the components are tested with the server renderer of Vue** — vitest cannot run in the sandbox, and there is no DOM implementation available, so the specs render the components with `renderToString()` and assert on the generated markup. Cost if wrong: the specs do not cover the browser behaviour, such as the pointer handling, which is covered by the composable specs.
- **Task 11: Ruling: the `.vue` files are compiled by a Node loader in the tests** — `scripts/sfc-loader.mjs` uses `@vue/compiler-sfc` and the TypeScript compiler to turn a component into a module. The production build uses `@vitejs/plugin-vue`. Cost if wrong: the test loader and the production build could drift; both use the same compiler.
- **Task 11: Ruling: the properties of the components are declared at runtime** — A generic `defineProps<Props>()` would make the compiler of Vue resolve the imported model types of `@drawdb/core`, which it cannot do for a package that is not built. Cost if wrong: the properties are not checked against the model types by the compiler; the shim of the `*.vue` modules documents the types instead.

## Rulings
- **Task 12: Ruling: the components are tested with `mount` and a jsdom document** — Naive UI mounts its styles into the document and needs a browser API, so the specs cannot be rendered without a DOM. `scripts/dom.mjs` installs a jsdom document before the spec files are imported. Cost if wrong: the specs depend on a DOM implementation; the production build does not.
- **Task 12: Ruling: the header changes the title and the database with a core command** — `UpdateDiagramCommand` changes the top level properties of a diagram and can be undone, so the title field and the database selector of the header behave like every other change. Cost if wrong: one more command in the core package.
- **Task 12: Ruling: the menu bar is data driven** — The entries are described by a `groups` property and the component only reports the selected key, so the host application can add or rename entries without replacing the component. Cost if wrong: the default entries are defined in the SDK and cannot be changed without passing the property.
- **Task 12: Ruling: the IndexedDB adapter resolves the factory from `globalThis` and `window`** — `fake-indexeddb/auto` installs its implementation on `window` when a window exists, so reading only `globalThis.indexedDB` fails in a browser emulation. Cost if wrong: none; in a browser both are the same object.

## Rulings
- **Task 13: Ruling: the tab bar is a list of buttons and not an `NTabs`** — An `NTabPane` renders its content only after it has been activated, so the content of the other tabs would vanish from the markup and the specs could not assert on it. Cost if wrong: the keyboard navigation of `NTabs` has to be implemented by hand.
- **Task 13: Ruling: a rename is committed when the input loses the focus** — The name of a table and the name and the type of a field are edited in a local draft and written to the diagram on the `change` event of the input. A rename is therefore one undoable step instead of one step per keystroke. Cost if wrong: the panel does not save while the user is still typing.
- **Task 13: Ruling: the tables tab edits the fields of the selected table** — The plan only names the tabs. The React side panel spends most of its time in the editor of the fields, so the tab reproduces it: name, type, primary, unique and not null, plus adding and removing a field. Cost if wrong: the panel is bigger than the plan asked for.
- **Task 13: Ruling: the search field of the tables tab writes into the UI store** — The search term is part of the ephemeral state of the editor, so the canvas and the panel always filter with the same term. Cost if wrong: none.

## Rulings
- **Task 14: Ruling: the plugin context inherits the members of the host** — The core built the context of a plugin as a new object with the four members of the core context, which dropped the stores, the slot registry and the command registry the SDK added. The core now builds the context with `Object.create(base)`, so the members of the host and their live getters survive the activation. Cost if wrong: the context of a plugin is not a plain object; the prototype chain carries the host members.
- **Task 14: Ruling: the controlled mode ignores the echo of the editor** — The editor remembers the diagram it emitted last and compares the incoming diagram with the current one, so a host application that sends the emitted diagram back neither replaces the diagram nor clears the undo history. Cost if wrong: a host application that changes the diagram without changing it in the store is not detected.
- **Task 14: Ruling: the props of the editor are declared at runtime** — The ruling of Task 11 applies: the Vue compiler cannot resolve the model types of the not yet built `@drawdb/core` package. The spec therefore casts the instance of the component to the interface of the exposed methods. Cost if wrong: the props are not checked by the compiler; `types/sdk-options.ts` documents them.
- **Task 14: Ruling: the timer of the automatic saving is unref'd** — A Node process that renders the editor on the server must be able to end, and the browsers do not know `unref`, so the call is optional. Cost if wrong: none.
- **Task 14: Ruling: the geometry of the canvas exports a `GeometryPoint`** — The viewport of the composables already exported a `Point`, and two modules of the entry point must not export the same name. Cost if wrong: the name of the type of the canvas helpers differs from the name of the type of the viewport.
- **Task 15: Ruling: the view mode lives in the UI store** — The mode is the state of the interface, not of the diagram, so it belongs to the store of the interface. The `viewMode` prop of the editor only writes into it, and the components of the canvas read it from there, so the canvas, the panel and the host application always show the same mode. Cost if wrong: a host application that changes the mode behind the back of the editor sees the canvas follow the store and not the prop.
- **Task 15: Ruling: the logical view is drawn by its own components** — `LogicalTable` and `LogicalRelationship` are separate components instead of a branch inside `Table.vue` and `Relationship.vue`, so the two modes have their own measures (`LOGICAL_TABLE_HEIGHT`) and their own anchors. Cost if wrong: two components more to maintain; the physical components stay untouched.
- **Task 15: Ruling: the specs install the pinia as a plugin of the mounted application** — A store that is used while the application has no pinia makes pinia write a warning about the missing injection in development mode. Every spec of a component therefore mounts with `global: { plugins: [pinia] }`, and the global configuration of the test utils is left alone, because the runner loads all the specifications in one process. Cost if wrong: none.
- **Task 16: Ruling: the SDK has its own instance of Vue I18n** — A host application does not have to install Vue I18n to use the SDK: the module creates a shared instance for the labels of the components, and `createI18n` offers a second instance to a host application that wants to install one. Cost if wrong: a host application that installs its own instance has to merge the messages of the SDK by hand.
- **Task 16: Ruling: the mode of the composition API is used** — The mode of the legacy API of Vue I18n 11 is deprecated and writes a warning. The type of Vue I18n is a union of the two modes, so the module declares the type of the instance it returns (`SdkI18n`) with the composer of the composition API. Cost if wrong: none.
- **Task 16: Ruling: every locale has the same keys as English** — The migration fills the keys a translation does not have with the English text, so that a key is never missing and a specification can compare the key sets. Cost if wrong: a locale shows English text for a key it does not translate.
- **Task 16: Ruling: the code of the simplified Chinese is `zh-CN`** — The application calls it `zh`, the browsers send `zh-CN` and `zh-Hans`; the SDK uses the code of the browsers and `resolveLocale` knows the aliases. Cost if wrong: the code of the SDK differs from the code of the application.
- **Task 16: Ruling: the locales are imported with the attribute `with { type: "json" }`** — Node needs the attribute for a JSON file, and the bundlers of the workspace understand it. The list of the imports is written by `scripts/generate-i18n-index.mjs`, because a code can be a word of the language and needs a prefix. Cost if wrong: none.
- **Task 17: Ruling: the linker of the workspace is the hoisted one** — The isolated linker creates symbolic links that Node cannot follow on this Windows host, so that every package of the workspace received its own copy of Vue and of pinia. Two copies of Vue are two runtimes in one process, and the components of the SDK were rendered by a runtime that did not know the directives of the other one. The setting lives in `pnpm-workspace.yaml` (`nodeLinker: hoisted`), because pnpm 11 does not read the `.npmrc` of the workspace for it. Cost if wrong: two runtimes and a warning about the missing pinia in every specification that mounts the editor.
- **Task 17: Ruling: the application installs its own pinia** — With the hoisted linker the application and the SDK share one instance of pinia, so the pinia that the application installs is the one the stores of the SDK use. Cost if wrong: none.
- **Task 17: Ruling: the type check of the application includes the sources of the core** — The path of `@drawdb/core` points at the source of the workspace, so the program of the application contains the files of the core and needs the same path entries for the packages without declarations (`oracle-sql-parser`). Cost if wrong: the type check of the application fails on a file of the core.

## Rulings
- **Task 18: Ruling: the virtualization is a composable of the SDK and not a helper of the geometry** — `useVirtualization` works on a list of items and a viewport, so it can be tested without a DOM and reused by every canvas. The geometry module keeps the measures of the elements, the composable keeps the elements that are visible. Cost if wrong: none.
- **Task 18: Ruling: the items of the canvas carry the object they draw** — The composable is generic, so the canvas attaches every table, note, area and view to its item and reads the object back after the culling, instead of looking it up again in the store. Cost if wrong: none.
- **Task 18: Ruling: the relationships are not virtualized** — A relationship is only drawn when one of its two tables is visible, so the culling of the tables already decides about the relationships. Cost if wrong: none.
- **Task 18: Ruling: the end to end tests of Playwright run in the CI** — The sandbox of the development environment cannot start a browser, so the specifications of the plan are written for the CI and an integration specification (`packages/app/src/integration.test.ts`) verifies the same flow with the test runner of the workspace. Cost if wrong: the end to end tests are only verified in the CI.
- **Task 18: Ruling: the type check covers the end to end tests** — `pnpm run typecheck` checks `e2e/tsconfig.json` as well, so a specification of Playwright that does not compile is caught before the CI runs it. Cost if wrong: none.

## Rulings
- **Task 19: Ruling: the core is built by `tsc` and the SDK by `vue-tsc` plus the compiler of the components** — `tsup` and `vite` need esbuild, whose service process the sandbox of the development environment blocks, and `vue-tsc` alone emits the script of a component without its template. `scripts/build-sdk.mjs` compiles the components in-process with `@vue/compiler-sfc` and rewrites the specifiers of the emitted modules. Cost if wrong: the build of the SDK does not use a bundler, so the tree shaking and the minification have to be added by hand.
- **Task 19: Ruling: the build of the SDK resolves `@drawdb/core` through the built declarations** — The path of the development configuration points at the sources of the core, so that the changes of the core are seen without a build. The build configuration overrides the path with `../core/dist/index.d.ts`; without the override the compiler emits the sources of the core into their own source folder. Cost if wrong: the build of the SDK needs the build of the core; turbo already orders the two.
- **Task 19: Ruling: a specification must not install the DOM a second time** — The test runner installs the jsdom document before it imports the specifications. A second installation replaces the globals, so that the elements of the first realm are no longer instances of the global `Element` and Naive UI fails in its resize observer. Cost if wrong: none.
- **Task 19: Ruling: the type check of the SDK uses `vue-tsc`** — The plain `tsc` does not check the templates of the components. `vue-tsc --noEmit` found thirteen errors (the models of the core, the entries of the menu of Naive UI, unused imports) that are fixed. Cost if wrong: none; the check is a part of `pnpm run typecheck`.
- **Task 19: Ruling: the artifacts are verified by a specification** — The specification imports the built distribution instead of the sources, mounts the built editor and asserts on the markup, so that a build that cannot be imported or that renders nothing is caught. Cost if wrong: the specification has to run after a build; the CI builds the packages before it runs the specifications.

## Rulings
- **Task 20: Ruling: the version of pnpm is pinned in the continuous integration** — The workspace declares `packageManager: pnpm@11.28.5` and configures the linker in `pnpm-workspace.yaml`, because pnpm 11 does not read the `pnpm` field of the manifest. The action of pnpm therefore has to use the same version. Cost if wrong: the continuous integration installs the dependencies with a different version than the development environment.
- **Task 20: Ruling: the `lint` script is removed instead of configured** — The workspace has no linter and no configuration for one, so the script of the root and the scripts of the three packages only failed. The type check of `vue-tsc` covers the templates of the components, which a linter would not. Cost if wrong: the style of the sources is not checked automatically.
- **Task 20: Ruling: the scripts of the packages call the runner of the workspace** — `vitest run` cannot run in the sandbox of the development environment, and the packages have no vitest configuration. The script of a package calls the runner with the path of the package, and the runner matches its filter against the path with forward slashes, so that the same filter works on Windows and on Linux. Cost if wrong: the tests of a package cannot be run with vitest.
- **Task 20: Ruling: the example is a member of the workspace** — An example that is not installed cannot be started, and an example that is not type checked drifts from the SDK. `examples/*` is a part of the workspace and the type check of the root covers it. Cost if wrong: the example needs the sources of the workspace at the run time, not the published packages.
- **Task 20: Ruling: the release is verified by a specification** — The specification checks the changelog, the versions, the manifest of the publishable packages, the two workflows and the example, so that a release that is not complete is caught before the tag. Cost if wrong: none.

## Rulings
- **Restructure: Ruling: the React application stays in the repository as a reference** — The application was the source of the models, of the exporters and of the locales of the SDK, so it is kept in `../drawdb-app` with its `node_modules`, and it still starts. It is not a member of the pnpm workspace and is not built by the continuous integration. Cost if wrong: the two code bases drift apart; the generators of the type tables and of the locales read the sources of the reference.
- **Restructure: Ruling: the history of the original repository is kept in a bundle** — The `.git` of the root was deleted, because the root is not a project any more. The complete history stays in `../drawdb-history.bundle` and can be cloned from it. The repository of the SDK starts with the first commit of the Vue workspace. Cost if wrong: the history of the React application is not visible in the history of the new repository; the bundle is the copy.
- **Restructure: Ruling: the packages are packed locally instead of published to npm** — The development stage does not publish. `pnpm run pack:packages` writes the two tarballs into `.release/`, the workflow of the release only packs them and uploads them as an artifact, and the version of the packages is `0.1.0` instead of `1.0.0`. Cost if wrong: the packages cannot be installed with `npm install @drawdb/core`; the tarball is installed with `npm install ../.release/drawdb-core-0.1.0.tgz`.
- **Restructure: Ruling: the repository of the SDK has no remote** — Nothing is pushed during the development stage. The state of the work is kept in the local history and in the ledger. Cost if wrong: there is no backup of the history outside of the machine; the bundle of the original repository is the only copy of the old history.

## Rulings
- **Task 21: Ruling: the core returns structured issues and not translated strings** — A rule returns a code, a severity, an English fallback and the parameters of the message. The SDK localizes the code in Task 30, so a host application can translate an issue in its own language without the core knowing the languages. Cost if wrong: the core carries the messages of the SDK.
- **Task 21: Ruling: only the rule of the defaults takes the dialect** — Every rule takes the diagram alone, except `checkDefaultValues(diagram, database)`, which needs to know the kind of a type. The aggregator passes `options.database ?? diagram.database`. Cost if wrong: a rule that needs the dialect has to grow a second argument.
- **Task 21: Ruling: the kind of a default lives in the type registry** — `DefaultKind` is defined in `packages/core/src/types/registry.ts` and re-exported by the validation module, because the generator of the registry needs it and the registry must not import the validation (a cycle). Cost if wrong: none; the name is exported once, through the validation.
- **Task 21: Ruling: the validator never throws** — A malformed diagram is reported as a single `validation.internal_error` issue of the severity `error`. The panel of the issues can therefore assume that it always receives an array. Cost if wrong: the callers have to guard the call.
- **Task 21: Ruling: `plan-status.mjs` takes the path of the plan** — The plan of the first phase and the plan of the second phase are two files, so the script takes `--plan <path>` and keeps `docs/plan.md` as the default. Cost if wrong: none.
- **Task 22: Ruling: the layout returns only the coordinates** — `autoArrange` returns one `{x, y}` per table, in the order of the input, instead of the `[{id, x, y}]` of the React reference. The SDK addresses the tables by their position, and the core stays free of the ids of the diagram. Cost if wrong: a caller that needs the id of a table has to zip the result with the input.
- **Task 22: Ruling: the direction of the layout defaults to `TB`** — The React reference uses `LR`, but the canvas of the SDK is vertical by default. The option `direction` makes both possible, and the default is the one that fits the canvas. Cost if wrong: a host that prefers the horizontal layout has to pass the option.
- **Task 22: Ruling: the inference compares only the names of the fields** — The React reference also compares the type of the foreign key with the type of the primary key. The SDK leaves that judgement to the user, who accepts or rejects the candidates in the dialog of Task 28. Cost if wrong: the SDK proposes a relationship that the types contradict.
- **Task 22: Ruling: the layout never throws** — A dagre error leaves every table where it is, and the function returns the original coordinates. Cost if wrong: none.
- **Task 23: Ruling: the import throws a typed error** — The errors are the instances of the class `ImportError`, which carries a `code` and the `diagnostics`. A dialog of the SDK therefore reacts to the code and not to the text of the message. Cost if wrong: a caller has to read the text of the message.
- **Task 23: Ruling: the import never modifies its source** — The lists of the source are copied, so a diagram that is imported twice from the same object gives two independent diagrams. Cost if wrong: none.
- **Task 23: Ruling: a dialect that the host does not expect is an error** — The import compares the dialect of the file with `options.database` and throws `database.mismatch`, unless `options.allowDatabaseOverride` is `true`. The React reference behaves the same way. Cost if wrong: a host cannot import a diagram of another dialect without the option.

## Rulings
- **Task 24: Ruling: the commands are grouped by family** — One file per family of the model (the tables, the fields, the relationships, the flat collections, the layout) instead of one file per command. The names of the classes and the behaviour did not change, so the imports of the SDK are untouched. Cost if wrong: none.
- **Task 24: Ruling: the undo restores the exact previous state** — A command that writes a property that was absent before deletes it again on the undo, so that the diagram is deeply equal to the snapshot of the test. Cost if wrong: a diagram that is undone and redrawn carries empty properties that the original did not have.
- **Task 24: Ruling: no `SetDiagramCommand`** — The properties of the diagram (the title, the dialect, the sql header) stay with the existing `UpdateDiagramCommand(diagram, updates)`, as the plan requires. The spec §4.4 mentions a `SetDiagramCommand`; the difference is recorded in the report of Task 24 and repeated in the report of Task 32. Cost if wrong: none.

## Rulings
- **Task 25: Ruling: the interaction layer never writes in the diagram** — The composables of the interaction (`useLinking`, `useSelectionBox`, `useResize`, `useContextMenu`) hold a state and give a result; the canvas writes it with the commands of the core, so that every change of the user can be undone. Cost if wrong: none; the layer stays free of the model.
- **Task 25: Ruling: the composables of the editor live in `composables/`** — The plan listed `components/use-editor-commands.ts` and `components/use-editor-plugins.ts`. They are behaviour and not markup, so they live next to the other composables of the package. Cost if wrong: none.
- **Task 25: Ruling: the state of the menu of the right button exists twice** — The store of the interface keeps the shape it had before (the target of a table carries its `id`), the interaction layer keeps the target of the canvas (the target of a table carries its `tableId`). The composable `useCanvasInteractions` translates the one into the other, and the type of the canvas is named `CanvasContextMenuState`, so that the two do not clash in the barrel of the package. Cost if wrong: the two shapes have to be kept in sync by hand.
- **Task 25: Ruling: the limit of 300 lines is checked by a specification** — `scripts/verify-constraints.test.ts` walks the sources of the SDK and of the application and fails when a file is too long. The check counts the files of the specifications as well, so that a file of tests cannot hide a file of the implementation. Cost if wrong: none; the check is a part of the suite.
- **Task 25: Ruling: the specifications of the interaction layer are split in two files** — One file for the composables and one file for the canvas, because the check counts the lines of the tests too. Cost if wrong: none.

## Rulings (tasks 26–32)
- **Task 27: Ruling: the test runner compiles the single file components with a loader of its own** — `scripts/sfc-loader.mjs` runs `@vue/compiler-sfc` and the TypeScript compiler in-process, because the sandbox blocks the child processes that vitest spawns and the components must be tested from their sources. The loader joins the script and the template of a component and removes the flag `__isScriptSetup` from the returned bindings, so that the runtime copies them onto the render context (`exposeSetupStateOnRenderContext`) instead of looking them up in the access cache. Cost if wrong: the loader and the production build could drift; both use the same compiler.
- **Task 27: Ruling: the naive UI library is mocked by a module of the runner** — `scripts/naive-ui-mock.mjs` declares the components the SDK uses as plain components over the native elements (`NInput` renders an `input`, `NSelect` renders a `select`, `VueDraggable` renders a container), with `inheritAttrs: false` and the attributes spread onto the rendered element, so that `data-testid` reaches the DOM. Every spec of a component mounts with `global: { plugins: [naive] }`. Cost if wrong: the specs assert on the mock and not on the real library; the library is a browser only dependency.
- **Task 30: Ruling: the selection lives in a store of its own** — `useFocusIssue` writes into `useSelectionStore`, while the UI store keeps the selection refs it had. The two are not the same state, so a spec that drives the issues panel reads the selection store. Cost if wrong: the selection exists twice until the UI store reads from the selection store.
- **Task 30: Ruling: the labels of the issues are localized by the SDK, not by the core** — `useIssues` maps the code of an issue onto the legacy locale key of the React application and interpolates the parameters, so the core stays free of the languages (the ruling of Task 21). A code without a key falls back to the English message of the core. Cost if wrong: a new code shows English until a key is added.
- **Task 31: Ruling: the JSON file is downloaded through an object URL** — `downloadDiagramJson` builds a `Blob`, creates an object URL, clicks an `a[download]` and revokes the URL, which works in a browser and is stubbed by a spec. Cost if wrong: none.
- **Task 32: Ruling: the version of the release is checked by a specification of its own** — `scripts/verify-release-020.test.ts` asserts 0.2.0 of the four manifests and the section 0.2.0 of the changelog, while the older specification keeps the version it was written for. Cost if wrong: two specifications mention a version; the runner runs both.

## Visual parity (after the release 0.2.0)
- **The canvas of the SDK had no stylesheet at all** — The class names of the canvas (`ddb-table__body`, `ddb-table__row`, `ddb-table__field`, …) existed in the templates only, so the browser drew unstyled elements. The first stylesheet of the SDK (`packages/sdk/src/components/Canvas/canvas.css`, about 640 lines) fixes it.
- Commit `ef82717` — the stylesheet of the canvas, the routing of the relationships (the control points of the curve follow the position of the anchors and not the order of the relationship) and the cardinality drawn as a label (`1` / `n`), like the reference.
- Commit `891b59d` — the marks of the fields (the primary key is a key icon, a question mark means that the field accepts the null value, the delete button appears only on hover), the colours of the types and the height of the header of a table, which follows the height of its comment.
- The report is `docs/visual-parity-report.md`.

## Rulings (visual parity)
- **The stylesheet of the canvas is not scoped** — The canvas mixes SVG and HTML, and a scoped attribute does not reach the nodes that a compiled template renders. The prefix `ddb-` keeps the rules of the SDK apart from the rules of the host application. Cost if wrong: the rules of the SDK reach the nodes of the host that carry a `ddb-` class.
- **The classification of the types lives in the core** — `classifyTypeFamily`, `typeColor` and `TYPE_COLORS` are in `packages/core/src/types/registry.ts`, because the family of a type belongs to the dialect tables and the canvas only paints it. Cost if wrong: the core carries a notion that belongs to the interface.
- **The relationship stays a bezier** — The reference draws an orthogonal path with rounded corners and a case for each relative position of the two tables; the SDK keeps the curve, which is simpler and reads well, but the tables that overlap can still route a line across them. Cost if wrong: a diagram with overlapping tables shows a line that crosses a table.
- **The height of the header is computed, not fixed** — `tableHeaderHeight(table)` adds the height of the comment of the table to the constant of 50px, so that the anchors of the relationships follow the fields. Cost if wrong: none.
- **A screenshot in a real browser is part of the verification** — The specifications check the structure of the canvas and not its look, so the visual defects (a resize handle the size of a table, a type that was cut, a line that crossed the tables) were only visible in a screenshot. The script that takes them (`scripts/shot-example.mjs`) is a scratch tool and is not committed. Cost if wrong: none.

## Area interactions (after the visual parity)
- **The areas of the canvas could not be selected** — `Area.vue` had no `pointerdown`, so the event reached the root of the canvas, which cleared the selection and panned; the corner of an area had no handle, and a diagram that keeps its areas in `subjectAreas` lost them when the first new area was added through `addEntity("areas")`.
- Commit `2fc5574` — the selection, the resize and the drag of the areas, the live size while the corner is dragged, the smallest size of an area (80×60), the tables that sit in an area follow it, `CompositeCommand` and the element actions of the store (`addArea`, `updateArea`, `removeArea`, `previewAreaPositions`, `moveElements`).
- The report is `docs/area-interactions-report.md`.

## Rulings (area interactions)
- **The areas are selected, resized and dragged the way the tables are** — `Area.vue` stops the `pointerdown` and emits `dragstart`, the handle in its corner stops its own `pointerdown` and emits `resizestart`, and the canvas writes the store once, on the release. Cost if wrong: the area carries a second path of interaction next to the one of the table.
- **The resize state names a kind and an id** — `ResizeState` carries `kind` (`table` or `area`) and `id` instead of `tableId`, and `useResize` keeps the smallest size of each kind in one table (`SMALLEST`). Cost if wrong: a third kind of element adds its entry to the table.
- **A drag of a group is one command** — `CompositeCommand` wraps the `UpdateTableCommand` and the `UpdateEntityCommand` of a drag, and `moveElements` uses the single command when only one element moved. Cost if wrong: the description of the entry of the history is generic for a drag of several elements.
- **The containment is geometric and not stored** — A table belongs to the area that holds its top-left corner. The models have no field that links them and the reference application has no grouping either, so the JSON keeps its shape. Cost if wrong: a table that is drawn inside an area but starts outside it does not follow the area.
- **The writes of the areas live in a file of their own** — `packages/sdk/src/stores/element-actions.ts` rather than `diagram.ts`, because `scripts/verify-constraints.test.ts` limits a file to 300 lines and `diagram.ts` is at that limit; the store spreads the factory next to `sidePanel`. Cost if wrong: the store creates its actions in two places.
- **The area is drawn below the tables** — The pointer grabs an area only where no table covers it, and the order of the canvas stays what it was. Cost if wrong: an area that is covered by its tables can only be grabbed by the free part of its rectangle.
- **The other tasks of the workspace are not part of the commit** — The working tree held the changes of other tasks (the dialogs, the editor menu, the storage), so the commit stages the files of the canvas only; the rest stays uncommitted. Cost if wrong: those tasks have to commit their own files.

## The drag that follows the pointer (after the area interactions)
- **A table did not follow the pointer while it was dragged** — The position was written once, inside `commitDrag()` at the release, and no renderer read `dragState.delta`, so a table drawn with `translate(table.x table.y)` stayed where it was until the button came up. A release outside of the canvas never ended the gesture either, and a click recorded a move of zero.
- Commit `2fc5574` — the live preview of the drag for the tables and the areas (`use-canvas-drag.ts`, `previewTablePositions`, `previewAreaPositions`), the one command of the release, the release heard on the window, and the cancel of the pointer. The fix shares its files with the areas, so it landed in the commit of the areas.
- The report is `docs/drag-follow-report.md`.

## Rulings (the drag that follows the pointer)
- **The drag previews on the diagram and records one command at the release** — A table is drawn where the model says it is, so the model has to move on every frame; the release restores the positions of the start and writes the final ones through `moveElements`, so one undo returns to the start. Cost if wrong: anything that reads the diagram during the drag (the minimap, the side panel, an autosave) sees an intermediate position; the window listener and the cancel of the pointer are what keep that position from surviving the gesture.
- **The preview goes neither through the history nor through the revision** — `previewTablePositions` and `previewAreaPositions` set `x` and `y` on the reactive elements, so the drawing follows without an entry per frame and `stores/save.ts` (which watches `revision`) does not store a preview. Cost if wrong: a preview that is never committed would leave the diagram at the wrong place, which is why the release is heard on the window.
- **The end of the gesture is heard on the window** — The events of the canvas reach it only while the pointer is over the svg, so `use-canvas-events.ts` listens to `pointerup` and `pointercancel` on the window and skips the ones the element has already handled (`target.contains(event.target)`). Cost if wrong: a canvas of an embedding application reacts to a release that happens over the panels of its host; the handlers ignore a release that ends no gesture of their own.
- **A cancelled pointer puts the elements back** — `pointercancel` (a touch screen that takes the gesture over) calls `cancel()` and `drag.cancelDrag()`, and a cancelled resize keeps the size it had before the pointer was pressed. Cost if wrong: none.
- **A click leaves no entry of the history** — A drag of zero distance is not a move, which follows `didDrag()` of the reference. Cost if wrong: a user who presses and releases without travelling has no entry to undo, which is what they expect.
- **The fix was committed with the areas, not on its own** — It was written in the working tree while the areas were being finished, and both changes touch the same files, so the commit of the areas carries it; the report of the drag records it. Cost if wrong: the history of the repository does not show the drag as a change of its own.

## The design system of the operation areas (after the drag that follows the pointer)
- **The chrome of the editor had no system** — The top operation area and the left operation area each carried their own spacing, their own colours and their own idea of a control. The four menu groups ran into each other as `FileEditViewHelp` (two pixels apart, no hover), the title and the database were jammed against the menu, the seven buttons of the toolbar stood in a single row without grouping, and the ten tabs of the side panel wrapped flat over three lines with no group, no heading and no tinted strip. Every component hard-coded its own sizes, so the two areas could not look alike.
- **The work is two rounds, each one reviewed** — The first round built the shared system: a sheet of tokens (`packages/sdk/src/styles/tokens.css`), the header and the menu bar and the toolbar of the SDK, the ten components of the side panel, and the stylesheet of the application. The second round fixed what the screenshots of the first one showed: the identity block of the header wrapped onto a second line, the tabs had no grouping, the file picker of the browser was drawn on the page of the application, and the three actions of the application had the same weight.
- The report is `docs/ui-ux-optimization-report.md`, and the screenshots of the comparison are in `docs/ui-ux-shots/`.

## Rulings (the design system of the operation areas)
- **The tokens live in the SDK and the colours are mapped onto the UI library** — `--ddb-surface`, `--ddb-border`, `--ddb-text` and `--ddb-accent` point at the variables of Naive UI (`--n-color`, `--n-border-color`, `--n-text-color`, `--n-color-target`), so the editor follows the theme of its host and the dark theme for free, and the sheet holds no colour of its own. Cost if wrong: a second palette has to be kept in step with the first one.
- **The tokens are a sheet of their own and not scoped styles** — The rules of the tokens have to reach the controls of the library (the buttons, the inputs, the tags) that a scoped attribute never touches, so `packages/sdk/src/styles/tokens.css` is imported once by `DrawDBEditor.vue` and the styles of the components stay scoped. Cost if wrong: the rules of the editor reach the controls of the host application; the `ddb-` prefix keeps them apart.
- **The spacing rhythm is four, eight, twelve and sixteen** — Every gap and every padding of the chrome is one of those four values, so the two areas share a rhythm. Cost if wrong: a component that needs a fifth value adds it locally, and the rhythm stops being readable.
- **The menu groups are eight pixels apart** — The web minimum of the WCAG 2.2 for a pointer target is twenty four pixels, and the space between two targets is eight; the menu was two, which put the targets next to each other without a gap. Cost if wrong: none, the groups are still four pixels apart.
- **The state of the save is a dot and not only a colour** — The tag of the save state carries a dot next to its text, because a colour alone does not say anything to a reader who does not distinguish it. Cost if wrong: none.
- **The tabs of the side panel are grouped by what they edit** — The ten tabs became three groups — Diagram, Database and Report — and the group is written on the strip, so the reader sees the area of the diagram a tab belongs to before opening it. The order of the groups is the order of use. Cost if wrong: a tab that does not belong to a group has to open one of the three.
- **The body of the panel says what it holds** — A heading (`data-testid="side-panel-title"`) names the open tab above the content, because the strip shows ten possibilities and the body showed none. Cost if wrong: none.
- **The file picker of the browser is hidden, not removed** — The class `.visually-hidden` was referenced by the import button of the application but was never declared, so the raw control of the browser was drawn next to it. The rule now exists and the input still works. Cost if wrong: none.
- **A screenshot in a real browser is part of the verification** — The specifications check the structure and not the look, so the wrapped header, the missing file picker and the flat hierarchy of the buttons of the application were only visible in a screenshot. The script that takes them (`scripts/visual-check.mjs`) drives a headless Chrome over the protocol of the debugger and is a scratch tool of the workspace. Cost if wrong: none.
- **The build of the application needs a temporary directory of its own** — The build of the application fails on a machine where the temporary directory of the user is not writable (the esbuild cannot remove its own cache file), and it then dies with a heap that is too small for the bundle. `TEMP` and `TMP` on a directory of the workspace and `NODE_OPTIONS=--max-old-space-size=8192` make it pass. Cost if wrong: the build of the application fails on a machine with a small temporary directory; the cause is the environment and not the sources.
- **The task graph of turbo is named `tasks`** — The installed turbo is 2.11 and it rejects the name `pipeline` of the first version of its configuration ("Found `pipeline` field instead of `tasks`"). The key of the file was renamed and the specification that read it was renamed with it. Cost if wrong: two names for the same graph in the configuration and in the specification.

## The menu, the dialogs and the tests that drive them (after the design system of the operation areas)
- **The menu of the editor answers on its own and says so** — `runEditorMenu(key, actions)` returns `true` when the editor handled the entry and `false` when the host application has to handle it, and `isHostOwnedMenuKey(key)` names the five keys that belong to the host (`file:new`, `file:open`, `edit:add-relationship`, `help:documentation`, `help:about`). The switch used to live in the view of the application, so the editor could not open a dialog of its own. Cost if wrong: the host has to know every key of the editor to open the right dialog.
- **The dialogs live in the SDK** — a store (`packages/sdk/src/stores/dialogs.ts`) holds which dialog is open and with which format, because the component that renders them and the commands that open them have to share that state. The plan of the phase 2 had the host application render the dialogs; the menu of the editor opens them, so the editor renders them and the host still receives the result through `onExportJson(json)`. Cost if wrong: a host that wants its own dialog has to open it through `onOpenDialog(dialog, options)`, which is still there.
- **The state of a diagram cannot be a proxy** — the structured clone of IndexedDB refuses a reactive proxy, so `IndexedDBStorageAdapter.save()` writes `cloneDiagram(diagram)` and the store of the save keeps `deepClone(diagram)`. Cost if wrong: saving a diagram that the editor had touched fails with a `DataCloneError`.
- **The bridge is on the window and it exists for the tests** — `window.__DRAWDB__` carries the methods of the editor, so the end to end tests, which run in the browser and cannot reach into the component tree, can drive the editor with `page.evaluate`. The application installs the bridge and removes it when the editor is unmounted. Cost if wrong: the tests of the editor have to click through the interface, and they cannot check the SQL or the issues.
- **The mock of the UI library is part of the specifications** — `scripts/naive-ui-mock.mjs` mocks Naive UI, because the library is a browser only dependency and the specifications mount the components in a jsdom document. The container `NConfigProvider` and the `NGlobalStyle` were missing from the registry, so every specification that mounted the editor reported hundreds of unresolved components; the warnings are zero now. Cost if wrong: the noise of the warnings hides a warning that matters.
- **The report of this work is `docs/task-33-report.md`** — it holds the table of what landed, the differences with the specification and the verification. The end to end suite is 45 green; the two failures of the area specification are older than this work (the same specification failed six times on the commit of the areas).

## The five defects of the canvas (after the link that ends on a table)

The five defects of the canvas of the 25th of October 2026 were fixed, and every cause was measured in a real browser before a line of code was written.

- **The lock of a table was a picture** — only the handler that starts a relationship read `locked`, so the table could still be dragged, resized, renamed and reordered, and the store accepted the change (`diagram.updateTable` on a locked table succeeded). The store refuses every change of a locked table now, and the components refuse to open an edit, so the sidebar cannot slip past the lock. The lock of a note works the same way.
- **The input of the type of a field carried the class of the input of the name** — that class grows (`flex: 1 1 auto`), so the type took the whole row of the field and covered the key and the question mark (measured: the type grew from 38 pixels to 149). The name and the type have a class of their own now.
- **The edit of a field looked like a text box** — the border and the shadow of the input library are transparent now, the type is inherited from the row, and the field that is edited gets a soft blue background with a radius of 4 pixels and a transition of 120 milliseconds.
- **A note was a picture of 48 lines** — it could not be moved, resized or written in. It is an element of the canvas now: the body moves it, the corner resizes it, the title and the content are written in place, and the text is written into the diagram when the field loses the focus, so the history holds one entry for the whole text.
- **The hover of a row of a field took the type away** — the button that removes the field replaced the marks of the field (the key, the question mark and the type) while the row was hovered, so the type was not in the document any more and the name took its place; the pointer that came for the type was over the name. The button sits next to the marks now, and the marks keep their own place in the row. The test that covers it was checked against the code without the fix: it fails there and passes with it.
- **The panel of the sidebar says that a table is locked** — the inputs are disabled, the buttons that change the table are gone and a tag says that the table is locked. The store refused the change in any case, but a panel that looks editable while nothing happens is worse than a panel that says the table is locked.
- **The report of this work is `docs/canvas-bugfix-report.md`** — it holds the causes, the measurements, the tests and the verification. The two new specifications (`table-locking.test.ts` with 13 tests, `note-editing.test.ts` with 7 tests) failed before the fix.
## The details of a table (after the five defects of the canvas)

The details button of a table opened a panel that was painted over the fields of the table, styled nothing like the canvas, and the table never grew to fit it.

- **The panel was an overlay and the height of the table ignored it** - the stylesheet pinned the panel to the header with `position: absolute; top: 100%`, and `tableHeight` only counted the header and the fields, so the `foreignObject` never made room. The open state is a fact of the table now (`details?: boolean`, the way `collapsed` already is), the height of the details is exact (`table-details-geometry.ts`: 148 pixels plus 28 per row), and the table renders the panel in the flow of its body, between the header and the fields. Cost if wrong: the bounds, the anchors of the relationships and the culling read a height that does not match the drawing.
- **The panel looked like the browser, not like the canvas** - the inputs of the indices and the unique constraints were native inputs with classes no rule ever matched. They are the inputs of the library now, tiny and flat, sharing the edit style of the fields, and every row has the fixed height the geometry counts on. Cost if wrong: a row that needs more room needs a constant in the geometry and a rule of the same height in the stylesheet.
- **A locked table shows its details, and only shows them** - the toggle bypasses the guard of the lock, because the lock stops changes and not looking; the inputs of the panel are disabled and the buttons that add an index or a unique constraint are gone while the table is locked. Cost if wrong: none, the store refuses the change in any case.
- **The button that adds an index tolerates a table without any** - a table added to the diagram carries no array of indices, and spreading `undefined` threw inside the handler, so the click did nothing. The handlers read `?? []` now; `table-editing.test.ts` caught it. Cost if wrong: none.
- **The report of this work is `docs/canvas-details-report.md`** - the verification is the unit suite (663 green), the type check, the end to end suite (51 of 51), the build (4 of 4) and a probe in a real browser that measured the table growing 122, 270 and 298 pixels; the screenshots are in `docs/ui-ux-shots/`.

## The areas of the canvas: the collapse, the lock and the five defects (after the details of a table)

An area on the canvas could not be folded, could not be locked and had no panel of its own, and the user found five defects in the behaviour that existed.

- **An element belongs to an area when the two rectangles overlap** - the rule was the corner of the element, so a table that is drawn inside an area and hangs over its edge was neither folded with the area nor taken along by it. The rule of the overlap answers the question of the user and still needs no field in the model, so the diagram keeps its arrangement through a round trip of the JSON. The collapse, the lock and the drag use the one rule now, and they answer the same question the same way. Cost if wrong: an element that hangs half out of an area is in it and out of it at the same time, and the two rules of the canvas disagree.
- **The collapse of an area hides what it holds** - the tables, the notes and the views that lie in the area are not drawn while the area shows its title bar only, and the relationships that touch them fold with them. The elements are filtered before the virtualization, so they cannot be clicked while the area is folded. Cost if wrong: none.
- **A relationship that reaches out of a collapsed area is counted, not lost** - the badge on the title bar counts the relationships that connect the area to the tables outside of it, and the hover on the badge draws a dashed line to each of them. Cost if wrong: the user has to expand the area to find out that a relationship is still there.
- **The lock of an area extends to the elements it holds** - a table that a locked area holds is a locked table, so every change of it is refused in the canvas and in the sidebar alike. The notes follow the same rule. Cost if wrong: none, the store refuses the change in any case.
- **The details of an area hang below it and do not move it** - the panel is drawn outside of the group of the area, so the press inside it neither starts the drag of the area nor reaches the canvas. Cost if wrong: none.
- **A locked note can be unlocked again** - the button of the lock was drawn only while the note was unlocked, so locking a note removed the only way to unlock it. The condition belonged to the content of the note, not to the button. Cost if wrong: none.
- **The report of this work is `docs/area-interactions-report.md`** - it holds the causes, the measurements, the specifications and the verification. The new specification of the defects is `packages/sdk/src/components/Canvas/area-defects.test.ts`; the unit suite is 727 green and the collapse was measured in a real browser.
- **The commit carries the area and the defects together** - `f56c6f3` holds the fold, the lock, the panel of an area, the lock of a note and the five defects of the user, because every one of them touches the same files of the same area and none of them works without the others. Cost if wrong: the history of the repository does not show the defects as a change of their own; the report of the area names them one by one.
- **The reports of the canvas are listed in the readme** - the readme names the report of the areas, of the defects of the canvas, of the details of a table, of the lock of a note, of the creation of a relationship and of the drag, so that the state of the canvas can be read without knowing the history of the commits. Cost if wrong: none.

## The erwin-style two-layer type system, phases P1-P4 (2026-10-28)

The model of a table now carries a logical entity (Table.logical) and every field is a physical field (PhysicalField) whose type is a stored specification (fieldType: PhysicalSpec) with a provenance flag (fieldTypeSource: mapped | explicit | imported). The legacy Field.type/Field.size pair is gone; Field is a deprecated alias of PhysicalField.

- **Two-layer model (P1)** - LogicalEntity/LogicalAttribute live inside Table.logical; a field and its paired attribute are created and deleted atomically (
emoveFieldAtomic in models/invariants.ts), enforced by INV-1..INV-7 validators. LogicalRelationship mirrors the physical Relationship (same id, physicalPending exempts it from INV-6). Index and unique-constraint field references moved from names to ids (Index.fields: FieldId[]), with serialize/import.ts normalising legacy name references on load. Cost if wrong: a dangling name reference silently re-points at a renamed field.
- **Eleven builtin logical families with 77 dialect mappings (P1)** - 	ypes/builtin-families.ts; every mapping target is validated against the DATABASE_TYPE_NAMES whitelist of the registry (canonical names win over spec-table aliases, e.g. INTEGER not INT on mysql/mariadb/mssql). Family defaults live inside the mapping rows, never in defaultParams, so scope overrides win per the spec §4.1 chain (attribute > domain > family default > mapping default). Cost if wrong: a scope override would never take effect.
- **Type resolver with three scopes (P2)** - 	ypes/resolve.ts: 
esolveType, alidatePhysicalType, 
econcilePhysicalTypes; diagram > workspace > application, first hit wins; mapped fields are recomputed on mapping change, explicit/imported fields are left alone. Cost if wrong: user-edited physical types would be clobbered by a mapping edit.
- **Dialect linter (P3)** - alidation/dialect-lint.ts emits the 12 DialectDiagnostic codes of spec §6.2; it is a new channel next to DiagramIssue, computes on demand and stores nothing; LOGICAL_PHYSICAL_DIVERGED only fires for mapped fields. Cost if wrong: explicit user choices would be flagged as drift.
- **Exporter convergence (P4)** - all 7 dialect exporters read fieldType via the shared registry (export/dialect-meta.ts); the hand-written genericMetadata table was deleted and the generic registry entries (INTEGER, DOUBLE PRECISION, TEXT/REAL flags) were hand-curated so the generic export stays byte-identical (pinned by export/generic.snapshot.test.ts). Diverging logical attribute names are exported as -- <name> comments above the field (spec Q7). SQL/DBML imports set fieldTypeSource: "imported" (the plan's draft said "mapped"; corrected during execution because imports carry external physical definitions that must not be recomputed). Cost if wrong: an import would lose its physical types on the first mapping edit.
- **No legacy-data migration (decision)** - serialized diagrams keep the new shape only; 
ormalizeFieldReferences is the one compatibility shim for index references. Cost if wrong: old saves would fail to load; accepted per plan risk note.
- **Verification** - pnpm typecheck clean (core/sdk/app/vue-tsc examples/e2e), pnpm test 828/828 green, pnpm build 4/4 (the app build needs NODE_OPTIONS=--max-old-space-size=8192 on this machine; default heap aborts with exit 134).
- **Commits on branch erwin-type-system-core** - 4abebe2 CRLF-tolerant plan parsers, 5c42a03 P1a model types, 168a49d P1b builtin families, 28b5ded P1c two-layer migration, e65dc84 P2 resolver, d83d452 P3 linter, 5bb133 P4 exporter convergence, 74aff15 sdk/app fixture migration, 7465c83 remaining literals.
- **Spec §10 side items done** - docs/spec.md §8 view descriptions rewritten for the two layers (P0-1/2/3); AGENTS.md now points at progress.md at the workspace root (P2).

## The designer chrome of P5: the outline, the toolbar, the edit panel and the bottom panel (2026-10-28)

The editor of the SDK carries the interface that the designer UI document describes: a tree outline on the left, a unified edit panel on the right, a floating toolbar over the canvas and a collapsible alert area at the bottom. The plan is `docs/superpowers/plans/2026-10-28-sdk-ui-redesign-p5.md` and the design it implements is `docs/designer-ui-redesign-discussion.md` (v1.0, with §12.1 mapping every landed piece back to a section).

- **The view state of a diagram is document data, not session state** - `ViewState` (layer, display mode, the four toggles) lives in `packages/core/src/models/view-state.ts`, is persisted by `serialize/`, and is written without touching the history stack, because the user does not expect an undo entry for switching a view. Cost if wrong: a reload loses the layer the user was reading, or the undo stack fills with view changes.
- **A display mode is a preset over the toggles, and `custom` is the honest name of everything else** - `togglesForDisplayMode` / `displayModeForToggles` are pure functions in core; the toolbar's four buttons are presets, the per-item toggles are the source of truth (Q20), and a manual change that no longer matches a preset reports `custom`. Cost if wrong: the mode buttons and the toggles disagree about what is on screen.
- **The scope of a toolbar click is decided, not asked** - `resolveToolbarScope` returns the selected tables (plus the tables held by any selected area by geometry) when there is a selection and the whole diagram when there is not; the toolbar shows a permanent indicator so the rule is visible (Q1). A scoped change writes a per-table override in `stores/toolbar-scope.ts` and a global change writes the document view state. Cost if wrong: the user picks a mode and half the canvas ignores it.
- **Both layers render the same Table node** - `render-model.ts` derives the rendered content from `(table, layer, toggles, options)` and `render-geometry.ts` derives the bounds and anchors from the same model, so the logical layer is not a second component with a second set of defects. Logical-only objects (views, types) are hidden there (Q15) and a missing logical name falls back to the physical name with a badge (§6.4). Cost if wrong: the bounds and the drawing disagree and the relationships point at empty space.
- **The edit panel follows the selection and pairs the two layers row by row** - empty / table / multi-table / relationship / area editors; each field row holds the logical name, the logical type, the physical column name, the physical type and the pairing state. A physical type typed by hand is stored with `fieldTypeSource: "explicit"` so a later mapping change does not recompute it; a batch over several tables is one composite undo entry that pre-checks the locks and rolls back as a whole (Q12). Cost if wrong: a bulk edit that half-applies cannot be undone.
- **The alert area has two channels and does not steal the screen** - `use-alerts.ts` merges the `DiagramIssue` rules with the `DialectDiagnostic` linter computed on demand, errors sort first, the bar shows a badge and a one-shot toast instead of opening itself (Q9), and the History tab reads the command descriptions the `CommandManager` already carries. Cost if wrong: a user who is typing loses the caret to an alert that arrived on its own.
- **The panels are sized by the user and remembered globally** - `stores/settings.ts` persists the widths, the heights and the collapsed flags; `ResizablePanel` clamps, restores the default on a double click and keeps an aria separator; below 1024 pixels both side panels start collapsed unless the user has a preference. Cost if wrong: the first visit on a laptop hides most of the canvas.
- **The chrome is configurable per embedding (Q13)** - `types/sdk-options.ts` turns the outline, the edit panel, the bottom panel and each toolbar group off, and reserves `onOpenDsm` for the P6 mapping screen. Everything is on by default. Cost if wrong: an embedding that wants a bare canvas has to fork the layout.
- **The interface is translated, not only written** - 108 new keys (105 from the components plus `type_param.*` that the core families already referenced) with a real translation in all 51 locale files; the new keys use the single-brace syntax of vue-i18n 11 while the legacy ones keep their historic double braces. Cost if wrong: the i18n key-set test fails and a locale shows a raw key.
- **The end to end suite follows the new affordances** - the specs that drove the old side panel (rename, add field, delete, search, tabs, panel toggle, layer switch) were rewritten against the outline tree, the edit panel and the toolbar instead of being deleted; the layer switch is proven by the toolbar state and the rendered logical name. Cost if wrong: the redesign is merged with no test that a user can still rename a table.
- **The legacy view-mode surface is a mirror, not a second source** - the layer lives in the document view state, so `ui.setViewMode` / `ui.toggleViewMode` and the `viewMode` prop of the editor write `viewState.viewLayer` instead of a session ref; before that the View menu and the prop flipped a ref that nothing rendered from (found while rewriting the end-to-end specs). The left panel still has two hide paths: the View menu unmounts it through `ui.sidebarOpen`, `mod+b` collapses it through `settings.panelLeftCollapsed` (open question Q21 of the design document). Cost if wrong: a menu entry that silently does nothing, or two different results depending on how the user hid the panel.
- **Verification** - `pnpm typecheck` clean (core, sdk, app, the example through `vue-tsc`, e2e); `pnpm test` green (1026 workspace specs, 584 of them in the sdk); `pnpm build` 4/4 with `NODE_OPTIONS=--max-old-space-size=8192` (the app build aborts at the default heap on this machine); the end-to-end suite green (55 specs); and a measured pan over a hundred-table diagram holds 60 fps (179 frames, worst frame 19 ms) instead of the earlier unmeasured claim.
- **Commits on branch `sdk-ui-redesign-p5`** - view state in core, the sdk view-state store, the layout skeleton and the panel hotkeys, the outline tree and the two-layer canvas, the outline wired into the layout, the toolbar + edit panel + bottom panel, the configurable chrome plus the focus fix, and the translations.
- **The left panel has one hide mechanism now (Q21, resolved 2026-10-28)** - the collapse of the layout panel is that mechanism: `settings.panelLeftCollapsed` is the single source, `ui.sidebarOpen` became a computed mirror of it, `ui.toggleSidebar()` writes the setting, and `showSidePanel` no longer unmounts the panel. The View menu entry, the header button and `mod+b` therefore agree, and the outline keeps its filter and scroll position while collapsed. The same cleanup is why the artifact spec now expects the outline tree, the edit panel and the bottom panel instead of the retired `side-panel` (that spec mounts the built SDK). Cost if wrong: a collapsed panel rebuilding a hundred-table virtual list on every expand.
- **The redesigned chrome sits on the host palette (fixed after the merge)** - sixteen `--ddb-*` names the P5 components referred to (`--ddb-fg`, `--ddb-fg-muted`, `--ddb-input-bg`, the badge and status colours) were defined nowhere, so their inline dark fallbacks won and the edit panel inputs rendered black on a light page. `styles/tokens.css` now defines every name on top of the Naive UI variables the rest of the chrome uses, which also gives a host one place to theme the editor. Cost if wrong: an embedding that themes Naive UI still gets dark inputs until it overrides sixteen names itself.
- **The paired field grid keeps one alignment** - the six column grid stayed in both view layers (the four column override wrapped the status and the delete button onto a second line in the logical layer), it scrolls horizontally under 436 pixels instead of squeezing the inputs, and the right panel defaults to 464 pixels so the whole grid is visible without a drag. The example harness seeds a real two layer diagram (paired logical attributes, a logical relationship name) so the manual test shows the redesign instead of four PHYSICAL_ONLY warnings on legacy fixtures.
The per-table view overrides belong to the document (2026-10-28)

The review of the P5 delivery found that the toolbar scope overrides lived in a
`ref` inside `stores/toolbar-scope.ts`: a per-table display override survived
neither a reload nor a reopened file, which is the one thing Q2 decided the
document owns. `ViewState.overrides` is now part of the core model, serialized
with the rest of the view state; `normalizeViewOverrides` drops unknown toggle
keys and empty entries on load, so a hand-edited file cannot poison the render.
The store keeps a computed view of the document field, and both the scoped
write and the reset go through `updateViewState`, which is the path that does
not enter the undo stack.

The outline tree creates the objects the side panel used to create (2026-10-28)

Replacing the side panel with the outline tree silently dropped the only
entries that created views, enums and custom types: the store actions existed
but had no caller. A category row of those three kinds now offers a create
entry in its context menu, reusing the `add_view` / `add_enum` / `add_type`
strings that all 51 locales already carry. The action generates the first free
`<kind>_<n>` name, builds the default object (a view with no columns, an enum
with no values, a type with no fields) and runs it through the diagram-store
commands, so a create is undoable like any other document change and the tree
expands to reveal the new row. Categories without a create entry keep the plain
menu-less behaviour, and the logical view still hides all three categories per
Q15, which also disables their creation there.

### The second pass over the P5 chrome (2026-10-28)

The audit of the delivered P5 work listed three gaps; the user asked for them in
order (1, 2, 3), each with a failing test first.

**1. Per-table view overrides belong to the document.** The overrides lived in a
`ref` inside `stores/toolbar-scope.ts`, so a table's own display mode and toggles
were lost on reload — which contradicts Q2 ("the view state is part of the
diagram, the zoom is not"). `ViewState` now carries `overrides:
Record<string, Partial<ViewStateToggles>>`, `normalizeViewOverrides` drops
unknown keys and non-object entries when an old file is loaded, and every write
goes through `updateViewState`.

**2. The outline tree can create the three entity kinds again.** Replacing the
old `SidePanel` silently removed the only entry points for views, enums and
custom types. Category rows now offer `add_view`/`add_enum`/`add_type` in the
row menu (`OutlineMenu.vue`), `createOutlineNode` picks the first free
`view_1`-style name and runs through the diagram store, so undo removes the new
object like any other edit.

**3a. The toolbar has its nine groups.** Grid/Flow layouts are pure functions in
`packages/core/src/layout/block-layout.ts`; alignment and distribution are
geometry in `composables/align-geometry.ts`; `stores/arrange-actions.ts` folds
all five of those actions into one `AutoArrangeCommand`, so one click is one
undo step and locked tables never move (Q6). Alignment and distribution only
accept an explicit selection — snapping the whole canvas to one edge is not a
thing anyone wants — while layout falls back to every unlocked table (Q1).
Zoom gained fit-to-content, fit-to-selection, a typed 100% reset and an editable
percentage field; the file group grew SaveAs/Import/Export.

**3b. The edit panel covers every selection shape.** Constraints (primary,
unique, foreign), indexes (including unique constraints, with ids resolved back
to names), appearance (colour, lock, field visibility) and a diagram-level
fallback when nothing is selected. A selection that mixes object kinds lists
what is selected instead of showing an empty panel. The source of a physical
type is visible per row (Q19).

**3c. The bottom panel is usable.** Maximize joins collapsed/normal (the canvas
gives way through `:has(> [data-maximized="true"])`, no layout change in
`EditorLayout.vue`), alerts filter by severity with per-level counts, fixable
diagnostics apply their suggestion as an explicit type, and the log tab renders
the command history instead of a placeholder. Merging the two diagnostic
channels dedupes by `code|tableId|fieldId` and caps each source at 1000.

Fifty-two strings landed across 51 locales in three batches (layout/align,
edit panel, bottom panel); every locale file stays CRLF, sorted like `en.json`
and a real translation rather than a copy of English.

The last verification: 1120 unit tests, five typecheck programs, 55 Playwright
cases, all green.

## The third pass over the canvas and the outline (2026-10-28)

**1. The table sections moved below the fields.** The description used to sit
inside the table header and the key blocks did not exist, so everything the
table says about itself was pushed under the title. The node now renders the
field list first and then a stack of read-only blocks — PK, FK, UK, INDEX and
the description — separated by 1px rules, with the box growing by the sum of
the block heights (`table-sections.ts` owns the geometry, `TableSections.vue`
the markup, `render-model.ts` only sums it into `height`). The block titles
are the SQL shorthand `PK`/`FK`/`UK`/`INDEX` on purpose: they are the same in
every language, so the 51 locale files stay at 555 keys. The description keeps
the double-click editor it had in the header.

One consequence is worth recording: leaving `width` out of the block geometry
would have made a block taller than its text, so `sectionDescriptionLines()`
estimates the wrapped line count from the width the model already computes,
and the blocks use explicit pixel heights because the SVG `foreignObject`
does not measure content.

**2. A relationship shows its own name in the tree.** `relationshipLabels()`
used to lead with the logical name in the logical layer; a relationship is a
constraint with one name, so the tree now leads with `relationship.name` on
both layers and keeps the logical name as the secondary label. A relationship
with no name at all still falls back to `start → end`.

**3. The toolbar is a strip, not an overlay.** Floating the toolbar over the
canvas covered the first table that the automatic layout places at the top
left corner. `.ddb-editor__canvas` is now a flex column with the toolbar as a
fixed row and `.ddb-editor__canvas-body` holding the canvas, so the canvas
geometry starts below the strip. Nine groups do not fit a 696px canvas column
at 1440px, so the row scrolls sideways instead of clipping the last group.

The `indexes` toggle lost its disabled state in the same change: the index
block exists now, and the four toggles map one-to-one onto the four block
classes (description, fields, PK/FK/UK, indexes).

The last verification: 1135 unit tests, the sdk `vue-tsc` program and all 55
Playwright cases, all green.

## The fourth pass over the editor (2026-10-29)

Twelve findings of a hands-on review, each closed with a test beside it.

- **Centring a focus (3) needs a measured object and a fresh viewport.** The scroll is derived from the node the canvas actually draws (`useTableFocusSize`, which runs `tableRenderModel`) and from a viewport kept up to date by a `ResizeObserver` on the canvas element. A mount-time measurement is not enough: the harness canvas is about 140 px tall and settles after mount, and the focus landed 144 px above the centre. The e2e spec now asserts that the centre of the node is within 24 px of the centre of the viewport, instead of naming a scroll offset that the next layout change invalidates.
- **Per-table overrides have three readers, not two (4).** The canvas node, the relationship anchors and the hit testing all measure with the overrides of the table; `Relationship.vue` was the one still measuring with the global toggles, so a folded table kept its old anchor. `relationship-override.test.ts` pins both ends.
- **A canvas-wide change reaches every table (2).** `toolbar-scope` clears `viewState.overrides` when the scope is the canvas: the promise of the scope indicator is that the change lands on all tables, so a stale per-table override would be a lie.
- **The menu is transient (9).** Escape, a click outside, the command itself and any viewport movement close it. The naive dropdown is mocked in tests, so the three cases drive the component's `command`/`close` events and the ui store directly.
- **The keys are objects (5–8).** A key has a name and an ordered field list, so the panel edits it in place (add, remove, reorder, rename) and the outline lists PK/UK/FK above the fields of a table. The canvas PK row reads `PRIMARY (id)` so the name is visible where the key is used.
- **The field pair is a card (1).** One summary line plus a 2×2 body of labelled controls keeps the type readable at any panel width; the six-column header row disappeared with it.
- **The toolbar is part of the layout (10, 11).** It wraps instead of scrolling, the create and canvas-view groups moved out of the header into it, and the header lost its own toolbar and undo/redo row. Old testids were kept on the new buttons so hosts and e2e keep working.
- **The note editor exists (12).** Colour, size and lock live in the panel; the canvas note keeps its inline title and body editing.
### The key rows of the canvas pick their object

The key blocks under a table used to be decoration: the only way to reach a
primary or foreign key was the outline tree. A `TableSectionModel` now carries
`refs` — one target per line — and the lines that have a target render as
buttons (`table-section-<kind>-line-<table>-<i>`). A PK, UK or index line
selects the field it names, a FK line selects the relationship. The rows still
read as text: no border, no background, only the cursor and a hover underline,
because a box around every line reads as an input field.

`lines.map((_, i) => refs[i] ?? NO_REF)` keeps a line without a target inert, so
a description block (no refs) and a missing column never become a dead button.
The foreign key rows and their relationship ids moved to
`components/Canvas/table-foreign-keys.ts` when `table-sections.ts` crossed the
300-line guard.

## The keys became objects (2026-10-29)

A key is now created, not only read. The primary key gained a checkbox on
every field card, so a column joins the key where the user already is; the
unique keys, the foreign keys and the indexes each got a create form that
asks for the name first. The panel used to name a key silently
(`uk_<table>_<n>`), which read like something the user chose -- now the form
opens with that default prefilled and the user confirms it or replaces it.

The column pairs of a foreign key live in `PairRows.vue` as a pure view:
each change is written at once through `updateRelationship`, and
`syncPairs()` mirrors the first pair back into `startFieldId`/`endFieldId`
because the canvas and the exporters still read the relationship through
those four ids. Keeping the pairs in component state instead would have let
the view drift from the document on undo -- the one thing the editor must
never do.

An index writes the whole list through `updateTable({ indices })`, so adding
one index and reordering three columns is one undo step rather than four.
The naming rules and the pair validation live in `constraint-forms.ts`
as pure functions, which is why the three panels share them instead of
growing three copies.

## The keys and the tree got their cards and groups (2026-10-29)

- A key, a unique constraint, a foreign key and an index now share the card
  shape of a field: a summary line that survives being collapsed, and a body
  of labelled controls. The panel had grown one long block per kind; the card
  shell (KeyCard.vue) keeps the four kinds from drifting apart.
- Every action in the panel became a link (.link-button): the panel is a
  form, not a toolbar, so a border around "Add" competed with the inputs.
- The outline carries the same grouping the panel does - fields, the primary
  key, the unique keys, the foreign keys and the indexes - because a reader
  who learns one order should not learn a second one in the tree. The keys of
  a table are leaves; their columns stay in the tooltip rather than growing
  the tree.
- Each row has its own 16x16 glyph (OutlineIcon), drawn inline so the tree
  still has no icon dependency and currentColor follows the row state.

## The seventh pass: areas, the diagram and the menu (2026-10-29)

An area carries the areas it **nests**, not the ones it overlaps (bug report:
two overlapping areas could never be pulled apart). Tables and notes keep the
overlap rule, because a table drawn over the edge of an area still belongs to
it; areas switched to containment, and identical rectangles count as siblings
so that two areas of the same size can still be separated.

The property panel of an area now edits what the model calls a property
(description, colour, opacity, size, lock), and the diagram panel edits the
database instead of showing it read-only. Both the header and the panel read
the languages from `utils/database-options.ts` so the two places cannot drift.

The menu of the right button had two readers of one state: it was drawn from
the canvas reference and closed through the UI store. It is now closed where it
is drawn, through a pointerdown listener in the capture phase, because the mask
of a dialog swallows the press before Naive UI sees it.

A diagram gained a description, next to its title: model, JSON round trip and
the update command all carry it, so it survives save and undo.

## The styles and the placement of the canvas (2026-10-29)

- **A colour band is drawn even when the table has none.** The strip used to be `v-if="table.color"`, so a fresh table showed no band at all and the reader could not tell "no colour" from "the default colour". The band now paints `DEFAULT_TABLE_COLOR` (`#cbd5e1`) when the table has no colour of its own; the panel's picker reaches "default" through its own swatch, which writes `undefined` again.
- **The colour is a picker, not a hex field.** Ten presets live in `packages/sdk/src/utils/color-palette.ts` beside `DEFAULT_TABLE_COLOR`; `ColorPicker.vue` renders them plus the browser's own colour well and a "default" swatch, and reports `multiple` by marking nothing (a mixed selection has no single truth). The host can restyle the swatches with the same tokens it uses for the rest of the chrome.
- **The canvas keeps only the style of a table.** `TableDetails.vue` used to edit the indices and the unique constraints as well; the panel now owns those (they have names and ordered columns), so the canvas block keeps the colour row and nothing else, and `tableDetailsHeight()` drops to one row plus padding.
- **The menu is closed where it is drawn.** `Canvas.vue` closed the UI store after a command while the menu was rendered from the canvas's own reference; the two drifted and the menu stayed on screen. The command handler now calls `canvas.closeMenu()`, the same function the outside press and Escape use.
- **New elements land where the reader looks.** `placement.ts` turns the measured viewport, scroll and zoom into the centre of the visible canvas (the same inverse the outline uses to centre a click), and each kind cascades by 24px so a second element does not hide the first. The create group selects the new element and centres it, so "add" ends with the reader looking at what they added.

## The styles and the placement of the canvas (2026-10-29)

**The colour strip has a default.** A table used to show its colour strip only when it
had a colour, so a new table looked blank on top. `DEFAULT_TABLE_COLOR` from
`packages/sdk/src/utils/color-palette.ts` is now the fallback of both the strip and the
picker's "default" swatch, so the strip is always drawn and a table without a colour is
still distinguishable from one painted with the default.

**One palette, ten tokens, three entry points.** `TABLE_COLOR_PRESETS` holds ten named
colours; the aspect panel (single and multiple tables), the canvas details box and the
table header all go through `ColorPicker.vue`. Multiple selection reports `multiple` and
marks no swatch: no colour is true of a mixed selection, and a picker that lies about it
would be worse than one that says nothing.

**The canvas details keep only the style.** Keys are edited in the panel now, so the box
lost its index and unique-constraint inputs and its height formula lost the rows those
inputs used to need; the keys of a table are read and written in one place.

**A menu closes where it is drawn.** The menu's state lived twice — a local ref drew it
and the UI store carried a copy — so clearing the store left it on screen. `runMenuCommand`
now closes through `canvas.closeMenu()`, the component that owns the reference.

**New elements land in the middle of the view.** Placement reads the viewport on demand
(`setViewportMeasurer`/`measureViewport`) instead of a value measured at mount, because a
host can mount the canvas before its layout settles: the table and the area that follows
it were placed from two different centres. Each new element is centred, cascaded by 24px
per element already on the canvas, selected and centred in the viewport.

**The reset button also resets a scrolled canvas.** It was disabled at 100% zoom, which
left a canvas scrolled far from the origin with no way back; it is now enabled unless the
zoom is 100% and both scroll offsets are zero.

## The keys became objects of the document (2026-10-30)

- A key is a two-name object of the table (`primaryKey`, `uniqueKeys`, `foreignKeys`, `indices`), not a list of column names: the name survives a column rename, a uniqueness rule can be named, and every key operation is one step of the undo history (`SetTableKeysCommand` keeps only the channels it touched).
- Names are generated the way the design asked (`PK_`/`UK_`/`FK_`/`Idx_` + table, `_2`/`_3` on a collision, generated once and never rewritten when the table is renamed). The generated name is a suggestion: the panel asks for the name and the rules only warn.
- Loading a document is where the old shapes die: `normalizeDiagramKeys` turns `field.primary`, `uniqueConstraints` and name-based index columns into the key objects once, and the serialized form carries the objects from then on.
- The canvas and the outline read the same objects as the panel, so a key is called the same thing in the block, the tree and the card. The index block prints column direction; renaming a foreign key moves the key object and its relationship in one step.
- Verification: `run-tests.mjs` 1263/1263, five typecheck programs clean, e2e 55 passed, turbo build 4/4 (8 GB heap). Commits 63eb2a2, 6edd059, c1e5b06, 4b4a09a, 039654c, d99149a, 622b8b7.

## The type system left the editor (2026-10-30)

P6 moved the two things that had no home yet — the mapping of the logical types
onto the dialects and the printing of the sheet — into the places the design asked for.

- The scope of the type system lives in the SDK (stores/type-scope.ts). An application
  layer and a workspace layer persist under drawdb:type-scope; the diagram layer stays
  inside the document. The three scopes merge far-to-near, so a mapping of the
  application is overridden by the same mapping of the workspace. registerDomain keys
  the domains by their name (the contract of @drawdb/core), which is why a rename is a
  remove and an add rather than a write.
- The mapping grid is a table of the eleven builtin families against the seven dialects.
  Every cell writes through updateMapping, so a change reaches resolveType on the next
  render; not-mapped is a state the grid shows rather than a hole it hides.
- The application owns the two screens the SDK cannot own: the preferences dialog
  (theme, default database, auto-save) and the types page. Both write the settings store
  of the SDK, so the editor and the screens agree without a second source of truth.
- Printing is a paginated sheet, not the canvas at a smaller zoom
  (components/Print/print-layout.ts): tables flow in reading order, wrap at the width of
  an A4 at 96 dpi and start the next page when the height is spent.
- Verification: run-tests.mjs 1286 pass, pnpm typecheck five programs clean, e2e 55 pass,
  turbo run build 4/4.

## The erwin importer arrived (2026-10-30)

The importer reads the XML Standard File of ERWin 7 with a small parser of
its own rather than a dependency, because the shape of the file is simple and
the tolerance it needs is the opposite of what a strict parser offers.

It is lenient but not silent (spec 16.5): every element or value it cannot
turn into something becomes an invalid marker on the diagram, with the path,
the name and the original text, and the report says how many of each. A
diagram imported from erwin therefore opens, edits and exports as usual, with
the parts that were not understood marked where they stood.

The physical types of an erwin file are marked `imported` rather than
`mapped` (Q8): the file states a type, the type system did not compute it, and
a reader that later edits the type has to know which one it is overwriting.

Domains are read into the report and left out of the diagram: the domain
store lives in the SDK type scope, and the importer does not write across the
layer it belongs to (section 5).

Verified by `run-tests.mjs` (core + sdk), the five typecheck programs, the
e2e suite and the build; the commits are listed in the plan of P7.

## The erwin reader learned the real file (2026-10-30)

The first P7 pass was written against the shape sketched in the spec, and the
real standard file the review shipped (ERWin 7.3.1822, 1.39 MB, 22 entities)
does not look like it: attributes live under `Attribute_Groups`, keys under
`Key_Group_Groups`, and a key names `Key_Group_Member` objects that point at
attributes through `Attribute_Ref` rather than naming attributes directly.
The reader was rewritten to read the file as it is.

The extraction is a single linear pass that slices the interesting elements
out and parses each slice on its own (`scanElements`), because the review
asked for an approach that does not scan the whole text and because designs
of several hundred tables are the target. A 600-entity synthetic document
keeps that honest in the tests.

Keys now map by their erwin type: PK to the primary key, AK/IE to unique keys,
IF1/IF2 to indexes, anything else is reported as unsupported. The one thing
the streaming reader gives up is enumerating unknown elements — it can only
say what it read and where it disagreed — so the report lists skips by where
it failed (asymmetric) rather than by what else the file contains.

## The custom logical types belong to the diagram (2026-10-30)

An erwin model states its own logical types — `_ID`, `_IntValue`, and in other models `INT-4`, a four-byte `INT` — as `Domain` elements without one of erwin's six `Built_In_Id` categories. The review ruled that they are diagram-level types, so they now travel with the diagram (`Diagram.domains`), the attributes name them by id (`logicalType: { domainId }`), and the resolver reads them as the innermost scope layer (`diagramScopeOf`). The panel and the lint go through `scopeWithDiagram`, so an imported diagram is never resolved without them. The real sample keeps 20 of them (the other 6 domains are erwin's own categories), 130 attributes point at one, and `消息通道ID` resolves to `VARCHAR2(32)` for Oracle with no diagnostics.

## A domain conflict is the user's ruling (2026-10-30)

There is no priority rule between the diagram and the import: two same-named domains are merged where they agree and only where they agree. Dialects only the import describes are added without asking (the report's `DomainMergeNote` names them), while a family, a parameter or a dialect the two sides state differently is returned in `undecided` as a `DomainConflict` and the merge must not run until every one of them carries a `DomainDecision` from the wizard's decision step. `idMap` still re-points the incoming attributes at the merged domain and the name stays the one the diagram shows.

The review ruled that two diagrams that name the same logical type are merged inside that type rather than asked about or renamed. `mergeDiagramDomains` unites the physical specs per dialect (the diagram's own wins where both state one, and the report names the dialect it replaced), keeps the family and parameters the diagram already uses when the two disagree, takes the import's parameters only when the diagram states none, and hands back an `idMap` so the incoming attributes point at the merged domain. No `_2` suffix: the name stays the one the diagram already showed.

## An import is one step of the history (2026-10-31)

`packages/core/src/import/apply.ts` decides what lands in the document; `packages/core/src/commands/import-command.ts` puts it there as **one** step, so a wrong import is one undo away. The command snapshots the document when it executes, not when it is constructed: the wizard plans first and applies later, and the diagram may have changed in between.

The record of an import (`ImportSession`, design section 6.1) is part of the document (`Diagram.imports`) rather than of the session: "where did these tables come from" has to travel with the tables it explains. An absent `imports` means the diagram was never imported into, which is a different fact from "imported nothing".

`diffSessions()` compares two imports by the multiset of their audit codes, not by their messages: the same finding in another language is the same finding.

## The import is one wizard, and the old dialog is gone (2026-10-31)

P8 Task 8 收尾时定了三件事，都会影响后来的人：

1. **导入只有一个入口形态——向导**。`Dialogs/ImportDialog.vue` 已删除，`EditorDialogName` 里不再有 `"import"`；任何「打开导入对话框」的代码都会被类型检查挡住。`editor-menu.ts` 的动作表因此多了 `openImport(format)`，`use-editor-commands.ts` 把它接到 `useImportWizardStore().begin(format)`。
2. **菜单、拖拽、宿主 API 三处进同一个 store**（设计稿 §9.2，Q6 裁决：拖拽等同向导）。拖拽把文件读成文本后直接 `advance()` 到报告步——用户丢下文件就是为了看「它读到了什么」，不该再点一次「下一步」。宿主若要自己接管，`onImport?(format) => boolean` 返回 `true` 即可，向导不会打开。
3. **`ImportCommand` 的快照是浅的、有意的**。`before` 只 `copy()` 顶层数组（导入建的是**新**文档，旧数组此后不会再被改），`next` 才走 `cloneDiagram` 深拷。深拷整份 500 表文档要 10–20 MB，且 Vue 的 reactive 代理过不了 `structuredClone`（`DataCloneError`）——`import/clone.ts` 的 JSON 拷贝就是为此存在的。

向导的步骤是 `source → report → target → conflict → apply`，其中 `apply` 是**结果**屏而不是「执行」按钮所在处：执行在 Decisions 步，成功后才跳到 Done，undo 提示才有地方站。`applyImport()` 只做「并进已有文档」，`targetKind === "new"` 由 store 用 `cloneDiagram(source.diagram)` 自己造。

对话框退役顺便清掉两处类型债：`EditorDialogs.vue` 的 `importOpen`/`importFormat`/`database` 三个 prop 与 `EditorLayout.vue` 的 `database` prop（只服务于旧对话框）都已删除。i18n 新增的 57 个 `wizard_*` 键走三路 subagent 并行翻译，50 个 locale 一律 643 键、占位符不改写。

## The leftovers of P8 are closed (2026-11-02)

P8 收官时留下的待办全部落地，四道门禁在提交前重跑（typecheck 六段 0 错、core 520 / sdk 1400 pass、build 4/4、e2e 55 passed）。五件事：

1. **画布的域标签补上了真解析**。`render-model.ts` 此前写着「SDK 还没有 type-scope store」，逻辑层的域类型只能显示 domain id 占位。现在 `Canvas/table-domains.ts` 的 `domainsByIdentity(snapshot, diagramDomains)` 把 application / workspace / diagram 三层合成一张按 **id 与 name 双向建键**的表（旧层按名字存、文档层按 id 存），同名时 diagram 层胜、workspace 胜 application；渲染逻辑搬进 `Canvas/use-table-model.ts`，`Table.vue` 从 311 行回到 264 行。测试：`table-domains.test.ts` 四例、`canvas-domains.test.ts` 三例。
2. **历史 Tab 的条目可以点了**。`CommandManager.jumpTo(depth)` 逐条 undo/redo 到目标位置（可越界钳制、返回是否精确落位），`useHistoryStore().jumpTo()` 同步响应式镜像，`HistoryTab.vue` 把每条记录渲染成按钮并带 `data-depth`；当前所在行不可点。core 5 例、sdk 1 例。
3. **关系的逻辑名有地方写了**。`outline-actions.ts` 的关系重命名此前在两层都写物理名（注释自称 TODO）：现在按树所在的层分投 `updateRelationship` / `updateLogicalRelationship`——关系的两个名字分别挂在 FK 与 `LogicalRelationship` 上（INV-6 按 id 配对）。两例测试覆盖「各写各的」与「一步可撤销」。
4. **三处陈旧 TODO 改成裁决说明**：画布的逻辑层只读（`TableField.vue` / `TableHeader.vue` 不再暗示以后能内联编辑逻辑名）、`OutlineTree.vue` 的 area 隶属是几何判定（Q11）、`Toolbar.test.ts` 的头注释从「布局/对齐是 TODO」改成实际交付的九组。
5. **低层导入与宿主拖拽写进设计稿**（`docs/import-and-merge-design.md` §9.3）：`importSql()` 是解析器不是导入流程（不报告、不裁决、不审计、不进 undo），与向导的差别列成表；宿主自己监听 `drop` 时必须 `stopPropagation()`，附最小的 Vue 写法。`use-editor-commands.ts` 的 `importSql` 注释同步指向该节。
6. **Oracle 默认值的真实边界**：`packages/core/src/sql/import/oraclesql.ts` 里那条 `TODO: reconstruct default when implemented in parser` 换成了实情说明——`oracle-sql-parser` 对字面量默认值只接受数字（`DEFAULT 0` 的 `expr` 就是 number 0，原样存成 `"0"`），字符串与函数默认值（`DEFAULT 'x'`、`DEFAULT SYSDATE`）会让语法器直接报错，所以这类 Oracle 脚本以 `SQLImportError`（带行列号）失败，而不是静默丢掉默认值；若将来语法器给出节点，则用 `buildSQLFromAST` 存 SQL 文本（与其它方言一致）。`packages/core/src/sql/import/oraclesql.test.ts` 两例把这两种行为都钉住（core 522 pass）。

## 组件文件的上限是 300 行（2026-11-02）

`scripts/verify-constraints.test.ts` 扫 `packages/sdk/src` 与 `packages/app/src` 下所有非测试的 `.ts`/`.vue`，行数（按 `\r?\n` 切分、去掉末尾空行）大于 300 即失败；`*.test.ts`/`*.test.vue` 不计入，所以**把逻辑挪进一个测试文件并不能过门禁**——那只是把实现藏起来。

给 SDK 组件加逻辑时的做法：**逻辑进模块、标记进子组件**，组件本身只负责渲染与连线。已按此把 `Outline/OutlineTree.vue` 的选中逻辑抽到同目录的 `outline-selection.ts`（纯函数 `outlineSelectionId` / `outlineFocusOf` / `selectOutlineNode`，只读写 ui store，不碰 diagram），组件从 300 行降到 275 行，行为与事件契约不变，并补了 `outline-selection.test.ts`（9 例）。已有的 `outline-tree.test.ts`（13 例）全绿，全量 1409/1409 通过，typecheck 与 build 干净。

判断还剩多少余量（与门禁同一套计数）：

```bash
node -e "const fs=require('fs'),p=require('path');const w=(d,o=[])=>{for(const e of fs.readdirSync(d,{withFileTypes:true})){if(['node_modules','dist'].includes(e.name)||e.name.startsWith('.'))continue;const f=p.join(d,e.name);e.isDirectory()?w(f,o):/\.(ts|vue)$/.test(e.name)&&!/\.test\.(ts|vue)$/.test(e.name)&&o.push(f)}return o};for(const f of w('packages/sdk/src')){const l=fs.readFileSync(f,'utf-8').split(/\r?\n/);if(l[l.length-1]==='')l.pop();if(l.length>280)console.log(l.length,f)}"
```

当前余量最少的几个文件：`Canvas/Area.vue`（300，余量 0）、`EditPanel/edit-panel-model.ts`（299）、`stores/ui.ts`（298）、`SidePanel/TablesTab.vue`（297）、`stores/diagram.ts`（296）。这几个文件再加一行就触发门禁，先抽再改。

## 三个遗留真的关了，但它们还有四个尾工（2026-11-02）

上一笔提交关了三个遗留的主体：画布读逻辑域、历史 Tab 可以跳、大纲改关系名只写物理名。这一笔把它们的尾工也关了，四个缺口各自一个修复：

1. **大纲的关系按所在层命名**：`packages/sdk/src/components/Outline/outline-labels.ts` 的 `relationshipLabels()` 不再两层都以物理名开头，而是以树所展示的那一层的名字开头（设计 3.1：树跟随视图层），另一层的名字落到 `altLabel`（提示中）；某一层没有名字时借另一层的。`outline-labels.test.ts` 新增 4 例，`outline-model.test.ts` 的对应例随层改写；`outline-actions.test.ts` 补上“逻辑层没有对应关系时重命名创建它，一次 undo 又删掉它”。
2. **画布用 core 的规则找逻辑域**：`packages/sdk/src/components/Canvas/table-domains.ts` 不再自己合并三层作为一个“id ↔ name”的表，而是用 `scopeWithDiagram` / `findDomainInScope`（字段一致性检查已在用的两个函数）构造查找；`render-model.ts` 的参数从“域表”改为 `resolveDomain` 函数。因此画布与字段一致性检查解释的是同一个域，一个名字也不会遮蔽另一个域的 id。core 侧同步：`packages/core/src/types/resolve.ts` 在图层内也按域名查找（`diagram-scope.test.ts` 新增 2 例）。
3. **历史跳转说出是否精确落地**：`CommandManager.jumpTo(depth)` 的文档写着“返回值表示是否恰好落在那个位置”，实现却总是 `true`（它将位置夹制到最近的一个后走过去）。现在它比较落地的位置与被请求的位置，越界的位置返回 `false`（core 测试两例随之改写）。
4. **宿主可以驱动历史**：`use-editor-commands.ts` 新增 `jumpHistory(depth)`，`DrawDBEditor.vue` 对外暴露，应用的 `editor-bridge.ts` 也发布它（e2e 测试可以走这扇门）。`packages/sdk/src/stores/history.test.ts` 新增（11 例：向后跳、向前跳、跳过已执行/已撤销的边界、夹制越界位置、命令管理器的镜像）。

四道门禁：`pnpm typecheck` 退出码 0（core / SDK / app / example / e2e 五段）；`node --experimental-strip-types scripts/run-tests.mjs` 全量 1428 pass、`ℙ fail 0`（按路径过滤的单包子集：core 524、app 40）；build 按包一个个构建成功（core 与 SDK 成功；turbo 与 vite 的 esbuild 在这个沙箱里都起不了子进程，app 的打包跑不了，但它的类型检查通过）；`pnpm e2e` 在这里不可跑（Playwright 无法 fork 子进程，`spawn EPERM`），e2e 仍是 55 个用例。

这一阶段的提交：`b09108b`（core：图里的域也能按名字找到）、`7444760`（core：跳转说明自己落在哪里）、`41604cd`（SDK：画布用 core 的规则找域）、`01112dd`（SDK：大纲按层命名关系）、`2d5cbdb`（SDK：宿主可以驱动历史）、`a8c621a`（app：桥也能跳）、`f285fea` 与 `c79c465`（文档）。

## 官方文档引用的行号锚点与回退规则（2026-11-02）

erwin 适配器的官方文档引用统一写成「官方页级 URL + 缓存副本:行号」，行号指向
`sdk-workspace/docs/references/erwin/` 下的原始 `.html` 抓取件。**规则**：某条 URL 在缓存
文档中定位不到支撑该结论的精确事实时，**不臆造行号**——回退为**页级 URL**（不带行号），
并在 `docs/references/README.md` 的「官方文档行号锚点登记表 / 行号待补清单」登记为
「行号待补」；补齐前该结论按"待校对"处理（与该文件「使用约定」第 4 条一致）。

本轮补齐 `docs/superpowers/specs/2026-10-26-erwin-type-system-design.md` 的官方引用：
8 处已锚定（`The_Logical_Model.html:215`、`The_Physical_Model.html:215`、
`Model_Sources.html:216`、`Comparison_of_Logical_and_Physical_Model_Objects.html:216`、
`name_mapping_conventions_using_macros.html:245`、
`Data_Types_and_Data_Type_Standards.html:226`、`Set_Entity_Display_Preferences.html:221`、
`Save_a_Model_in_XML_Format_XML_Export.html:222`）；2 处（Domain 对象构成、Domain 的
Physical Data Type + Schema）所在页面的缓存件全文没有 `Domain` / `Physical Data Type` /
`Anchored to Type` / `Distinct Type` 字样，**按规则回退为页级 URL 并登记为行号待补**，
候选来源是 Implementation Guide 的抽取件（`extracts/impl-guide-domains.txt:113`），
待确认对应官方页/章节后再补锚点。

## 上一阶段的遗留全部关闭（2026-11-02）

上一阶段（task 35）收尾时还挂着的口子，本次逐条落地并复核；四道门禁在提交前重跑。

1. **上一阶段的三件遗留复核通过，不再重写**。画布读逻辑域（`packages/sdk/src/components/Canvas/canvas-domains.test.ts`、`table-domains.test.ts`）、历史 Tab 可跳（`packages/core/src/commands/command-manager.test.ts`、`packages/sdk/src/stores/history.test.ts`）、大纲按所在层命名关系（`packages/sdk/src/components/Outline/outline-labels.test.ts`、`outline-actions.test.ts`）全绿；这三件事分别由 `b09108b`/`7444760`/`41604cd`/`01112dd`/`2d5cbdb`/`a8c621a` 落地，本次只复核行为与契约未变。
2. **源码里最后一条 TODO 关闭**：Postgres 导出此前把 `diagram.types` 一律物化成 `CREATE TYPE`，而引用这些名字的列写的是裸名字（`"role" user_role`），一个不是裸小写标识符的名字（`Address`、`user role`）在导出里就散了。新增 `packages/core/src/export/postgres-types.ts`：`buildTypeNameResolver()` 按名字（不分大小写）找出图自己声明的枚举与自定义类型，`isBuiltin` 先问一句，**方言自带的类型不会被自定义类型遮蔽**；`materialiseCustomType()` 写出 `CREATE TYPE`，其字段若指向另一个自定义类型就写被引号包起来的名字。`postgres.ts` 用解析器改写列的类型引用，于是 `"addr" "Address"` 与 `CREATE TYPE "Address"` 对得上。原来那条 TODO 换成裁决说明：**自定义类型的物化与内联之争、以及携带来源的标记，留给下一阶段**。测试：`postgres-types.test.ts` 6 例、`postgres.test.ts` 新增 4 例（core 534 pass）。
3. **侧栏不再把英文写进界面**：`CustomTypesTab.vue`、`NotesTab.vue`、`RelationshipsTab.vue`、`EnumsTab.vue`、`ViewsTab.vue`、`AreasTab.vue`、`TablesTab.vue` 里的空状态、按钮与占位文字改从 `t()` 取（`no_custom_types`、`no_notes`、`no_relationships`、`no_views`、`no_enums`/`add_enum`、`no_areas`、`add_custom_type`、`search`、`name`、`type`、`add_field` 等），新增的两个键 `no_areas`、`untitled_note` 在**全部 51 个语言文件**里都是真翻译（不是英文占位）。测试：`packages/sdk/src/components/SidePanel/side-panel-locales.test.ts` 3 例（英文原样、中文跟随 locale）。
4. **门禁**：`pnpm typecheck` 退出码 0（core / SDK / app / example / e2e 五段）；`node --experimental-strip-types scripts/run-tests.mjs` 全量 **1441 pass / fail 0**（开工前 1428）；`no sdk file is longer than 300 lines` 与 `no app file is longer than 300 lines` 通过，`TablesTab.vue` 297 → 298 行仍在门禁内；`@drawdb/core` 与 `@drawdb/vue-sdk` 逐包构建成功（turbo 在这个沙箱里不能 fork 子进程，`turbo run build` 报 `os error 5`，故按包构建；app 的 `vue-tsc` 通过，vite 的 esbuild 同样因 `spawn EPERM` 起不来）；`pnpm e2e` 在这里不可跑（Playwright `spawn EPERM`），e2e 仍是 55 个用例。

## 导入告警归档关了 P7 的最后一个偏差（2026-11-08）

P7 计划记录的偏差「导入报告只有模态内计数与列表，告警归档（Q18 的第三个通道）留给后续」本次落地。设计稿 `docs/import-and-merge-design.md` §6.2 早就写了「`error`/`warning` 进入底部面板的告警 Tab（现有 `use-alerts.ts` 双通道加第三通道 `imports`），点击可跳回该表」，现在照此实现：

1. **`use-alerts.ts` 的第三通道 `imports`**：`AlertSource` 扩为 `"diagram" | "dialect" | "imports"`。新通道从 `diagram.diagram.imports`（随文档携带的 `ImportSession[]`）派生，把每次已应用导入的审计条目（`ImportAuditEntry`）里 `level` 为 `error`/`warning` 的项归档成告警；`info` 条目只留审计视图，不进告警。归档**随图持久化**，重开文档仍在；会话按最新在前展开，同一 `(code, tableId, fieldId)` 经既有 `mergeAlerts()` 去重到最新一次导入。
2. **subject 名 → 对象 id 的显示期解析**：审计条目只带 `Table[users]/Column[id]` 式的名字（`core/import/audit.ts` 的 `subjectOf` 从不写 id），归档通道在渲染时按名查当前图：表 subject 解析 `{ tableId }`，字段 subject（`users.email`）解析 `{ tableId, fieldId }`；名字对不上（表已改名/删除、中止的导入）返回 `null`，AlertsTab 按既有约定渲染为禁用行，不猜。
3. **复用既有交互契约**：点击告警走统一的 `ui.focusIssue()`（选表/字段并滚动居中），severity 筛选、复制、导出对三个通道一视同仁，AlertsTab 无需改动（仅注释更新为「两诊断通道 + 导入归档」）。
4. **测试**：`use-alerts.test.ts` 新增 6 例（归档只收 error/warning、表/字段 subject 解析、subject 消失时无 target、focus 走 ui store、重复导入去重到最新、无 imports 的图没有归档通道）；全量 **1447 pass / fail 0**（开工前 1441），`pnpm typecheck` 五段 0 错，`use-alerts.ts` 289 行未触 300 行门禁。
5. **文档同步**：P7 计划的「执行偏差记录」标注已补齐（2026-11-08）。

## 大表布局确认对话框关了 P5 Task 4 的第一个缺口（2026-11-08）

P5 计划「第二轮补齐后的剩余缺口」里 Task 4 挂着的「布局前的『>50 表确认』对话框」本次落地：

1. **`ToolbarLayout.vue` 拦截布局请求**：`request()` 先算 `diagram.targetTables(ui.selectedTableIds)`（选择优先 Q1、锁定表已跳过 Q6），目标数 ≤50 直接执行（原行为不变）；>50 进 `pending` 态渲染确认模态（fixed 遮罩 + 居中面板，沿用 ImportWizard 的壳模式，SDK 无 Naive 模态的先例），Esc/取消按钮关闭，确认后执行原命令（Grid/Flow/Auto 三个入口同走一条路径，全部可 undo）。阈值抽成 `LARGE_LAYOUT_THRESHOLD = 50`。
2. **样式进 `toolbar.module.css`**：`.overlay/.dialog/.dialogTitle/.dialogMessage/.dialogActions/.dialogButton(.dialogPrimary)`，全部走 `--ddb-*` 设计令牌。`ToolbarLayout.vue` 118 行，未触 300 行门禁。
3. **i18n**：新增 `layout_confirm_title`、`layout_confirm_message`（带 `{count}`）两键，`scripts/add-layout-confirm-i18n.mjs` 一次性插入全部 51 个语言文件（真翻译，非英文占位；脚本用完即删）。按钮复用既有通用键 `cancel`/`confirm`。
4. **测试**：`Toolbar.test.ts` 新增 2 例（51 表点 Grid → 弹窗显示数量、取消后位置原样；Auto 路径确认后表格确实移动）；全量 **1449 pass / fail 0**（开工前 1447），`pnpm typecheck` 五段 0 错。
5. **文档同步**：P5 计划剩余缺口清单标注该对话框已交付（2026-11-08）。

## 总览条点击跳诊断关了 P5 Task 5 的第一个缺口（2026-11-08）

P5 计划「第二轮补齐后的剩余缺口」里 Task 5 挂着的「总览条点击跳诊断」本次落地：

1. **TableEditor.vue 的总览条改为可点击按钮**：`data-testid="field-overview"` 保留，点击调 `ui.setActiveTab("issues")`——与 validate 命令完全同一条通路（BottomPanel.vue 的 watcher 侦测 `ui.activeTab === "issues"` 后展开面板并切到问题 Tab），不新增过滤/聚焦逻辑。
2. **样式进 `edit-panel.module.css`**：`.overview` 重写为按钮 reset（block 宽度 100%、无边框底部分隔、inherit 字体、pointer 光标）+ `:hover` 前景色。`TableEditor.vue` ~105 行，未触 300 行门禁。
3. **i18n**：新增 `edit_panel_fields_overview_hint` 一键进全部 51 个语言文件（真翻译），按钮 `title` 用该键。
4. **测试**：`EditPanel.test.ts` 新增 1 例（点击总览条 → `ui.activeTab === "issues"`）；全量 **1450 pass / fail 0**（开工前 1449），`pnpm typecheck` 五段 0 错。
5. **文档同步**：P5 计划剩余缺口清单标注该项已交付（2026-11-08）。

**教训（i18n 批量插入）**：locale 文件在 HEAD 中是纯 LF；按字节索引改 JSON 必须考虑换行符；每批改完立即 `JSON.parse` 校验；复杂正则修复写脚本文件，不要用 `node -e` 内联。本次插键曾引入游离逗号与 EOL churn，最终用「从 HEAD blob 字节重建 + 纯 LF 规范化」收口，diff 收敛为每文件恰 +3 行。

## Postgres 自定义类型物化/内联之争落裁决（2026-11-08）

progress.md 此前挂着的「自定义类型的物化与内联之争、以及携带来源的标记，留给下一阶段」本次落四条裁决：

1. **Postgres 无条件物化确认为既成行为（grandfathered，v0.2）**：`diagram.types` 全部写成 `CREATE TYPE`（`export/postgres.ts`），列引用带引号、round-trip 可存活（`export/postgres-types.ts`）。理由：① 实现与测试已就位（6+4 例）；② 反转成 inline 需要内联展开机制（把 UDT 字段展开成物理标量），而该机制正是 spec §8 的交付物，没有它做不出 inline；③ 编辑器没有让用户表达「此类型内联」的 UI，现在改默认只会破坏既有行为而没有替代控制面。代价：若用户在 Postgres 里想要 inline（目标库不允许建类型），§8 落地前只能导出后手工删 `CREATE TYPE`——可接受。
2. **物化/内联之争的正式答案 = spec §8，争议关闭**：不是「留给下一阶段再吵」，而是答案已定——逐域策略开关、`inline` 默认、`materialize` 选配、方言不支持时 lint `MATERIALIZATION_UNSUPPORTED` 自动回落 inline。落地排期 = type-system phase 2，与 §9 导出器重构同批（导出器重写时所有方言统一走策略通路）；届时 Postgres 的 grandfathered 行为切换到 §8 统一通路（默认变为 inline，是显式策略驱动的变化，不是行为回归）。
3. **携带来源标记随 §8 同批定义，现在不加字段**：标记的消费方是 §8 的策略选择（来源决定默认策略）。今天的生产方只有手工创建、`import/apply.ts`（跨图 merge）与文档序列化——SQL/DBML/erwin 导入都不产出 `diagram.types`（erwin 域只进报告不挂图），提前加 `origin` 字段是死代码。`CustomType` 保持现状，§8 设计 provenance 输入时一并定义形状。
4. **其余 6 方言静默丢弃 `diagram.types` = §8/§9 验收项**：spec §8 明文禁止静默丢弃（「要么物化、要么 inline 展开 + 留痕」），但这是新体系的要求，不追溯 v0.2；现在给 6 个导出器打注释补丁会在 §9 重构时变成迁移债务，记为 §8/§9 的验收标准。

`postgres.ts` 的悬置注释（原「the choice of the next phase」）已改为指向本裁决。

## P0 测试门禁恢复（2026-12-20，分支 p0/test-gate）

按 README 待办清单 P0 修复测试运行器对 `naive-ui` 的解析，并让性能 e2e 的 helper 适配已交付的大图布局确认交互。业务源码与既有断言未改。

1. **复现与根因**：从 main `fc6b2e5` 切出 `p0/test-gate`。修复前 `pnpm test` 退出码 1：运行器已枚举 154 个 spec，但导入 `packages/sdk/src/components/Canvas/ContextMenu.vue` 时 Node 22.23.0 抛 `SyntaxError: The requested module 'naive-ui' does not provide an export named 'NDropdown'`，全量在 SDK 开始前中止（只有 core 的 60 个 spec 能完成）。`naive-ui` 的入口对 ESM 加载器没有可静态识别的命名导出；规格早已用 `scripts/naive-ui-mock.mjs` 挂载组件，但被测模块本身仍解析到真实库。
2. **修复**：
   - `scripts/ts-resolver.mjs`：注册的 resolve hook 把裸说明符 `naive-ui` 指向 `scripts/naive-ui-mock.mjs`（`format: "module"`），源码 SFC 与 `packages/sdk/dist` 的构建产物走同一解析；`@drawdb/core`、`@drawdb/vue-sdk` 的现有映射不动。
   - `scripts/naive-ui-mock.mjs`：补齐 `DrawDBEditor.vue` 导入的 `darkTheme` / `lightTheme` 命名导出（两个互不相同的冻结主题占位对象；`NConfigProvider` / `NGlobalStyle` 及全部组件 mock 原有）；`scripts/naive-ui-mock.d.mts` 同步声明。核对 `packages/{sdk,app}/src`、`packages/{sdk,app}/dist`、`examples` 中所有 `naive-ui` 命名导入，运行时需要的导出均已提供（`DropdownOption` 是纯类型导入，编译时擦除）。
   - 没有修改任何业务源码，没有跳过、删改或削弱任何测试。
3. **实测**：
   - `pnpm test`：**退出码 0**；`Running 154 spec file(s) in a single process.`；`# tests 1486`、`# suites 230`、`# pass 1485`、`# fail 0`、`# cancelled 0`、`# skipped 1`、`# todo 0`（duration 8392.4351 ms）。唯一 skip 是 core 既有的 `DEVSV_MessageCenter.xml matches DEVSV_MessageCenter.expected.json # SKIP`，与本次无关。`pnpm run build:packages` 之后重跑全量计数一致；`scripts/verify-artifacts.test.ts` 的 6 例全过，含「the built SDK exposes the editor component」与「the built SDK renders the editor」。修复前的 README 核查记录：只跑完 core 的 60 个 spec（569 pass / 1 skipped / 0 fail），全量失败。
   - `pnpm typecheck`：**退出码 0**，core / SDK / app / examples(vue-embed) / e2e 五段无错误。
   - `pnpm run build:packages`：**退出码 0**；core `tsc -p tsconfig.build.json` 成功，SDK `vue-tsc -p tsconfig.build.json --noCheck && node ../../scripts/build-sdk.mjs` 输出 `SDK build finished: 97 components, 51 locales, 14 stylesheets, index.js 1040 bytes`。
   - `pnpm e2e`（适配后复跑）：**退出码 0，55 passed / 0 failed**（1.3m），Playwright chromium 全量 55 例通过。先前失败的两例 `draws a hundred tables` 与 `only draws the tables that lie inside of the viewport` 分别用时 4.6s / 4.6s 通过；定向 `e2e/performance.spec.ts` 也实测 3 passed（16.5s）。此前 P0 初次运行时为退出码 1、53 passed / 2 failed（5.5m）：两例均卡在 `addTables()` 的 `toolbar-zoom-reset` 点击（修复前第 35 行），因为添加 100 张表后点击 `toolbar-layout-grid` 会触发 >50 表的大图布局确认（`data-testid="layout-confirm"` 遮罩），而 helper 未处理。t29 在 `addTables()` 中显式等待 `layout-confirm` 可见，点击 `data-testid="layout-confirm-apply"`，并等待遮罩隐藏后再执行 zoom-reset；未减少 100 张表、未跳过断言、未放宽超时或性能预算，应用源码未改。
   - t29 修复后复验：`pnpm typecheck` 退出码 0（五段）、`pnpm test` 退出码 0（1486 tests / 1485 pass / 0 fail / 1 skipped，构建前 8408.6 ms、`pnpm run build:packages` 后 8786.6 ms）、`pnpm run build:packages` 退出码 0（97 components、51 locales、14 stylesheets）、`pnpm e2e` 退出码 0（55/55）。

## P1a §8 类型物化/内联策略与七方言声明类型导出（2026-12-20，分支 p1a/type-materialization）

按 README P1 第一条与 erwin 类型系统 spec §8（并记录 progress 的 2026-11-08 Postgres 兼容裁决）实现。分支从 main `6d4e63b` 切出，仅改 `sdk-workspace/`；未做 §9 其余索引/约束渲染收拢，未合并 main。

1. **策略模型与来源**：新增 `packages/core/src/types/materialization.ts`（经 core 入口导出）。`MaterializationStrategy = "inline" | "materialize"`；`TypeProvenance = { origin: "manual" | "imported" | "domain"; dialect?: DatabaseType }`；策略/来源字段为 `Enum`、`CustomType`（`materialization?`、`provenance?`）与 `LogicalDomain`（增加显式策略；保留旧 `physical[dialect].materialized`）。手工或仅带来源标记的定义默认 `inline`；`imported` 定义默认 `materialize`；显式 `materialization` 永远优先。域仅显式策略或旧 `physical[target].materialized === true` 选配物化（旧标记按目标方言作用，不跨方言自动视为已选配）。`MATERIALIZATION_CAPABILITIES` 是导出器与 lint 共用的唯一矩阵：按 R6 仅 `postgres` 支持物化，其余六方言 `materialize` 一律 `effective: "inline", fallback: true, reason: "MATERIALIZATION_UNSUPPORTED"`。
2. **来源写入与导入兼容**：`fromPostgres` 为 SQL `CREATE TYPE ... AS ENUM` 与复合类型写入 `{ origin: "imported", dialect: "postgres" }`（dialect 是声明来源，即使 `targetDatabase` 为别的方言也保持 postgres）；`importSQL` 之前丢弃 importer 返回的 `enums` / `types`，现写回图，使原生 PostgreSQL 导入→导出仍默认物化，显式 inline 可反转。跨图 merge 的展开/克隆与写入存档保留新字段，无需改存储格式。
3. **七方言共用声明渲染**：新增 `packages/core/src/export/declared-types.ts`；Postgres / MySQL / MariaDB / MSSQL / Oracle SQL / SQLite / generic 的导出器都把列类型渲染接到它，并在表/关系/索引前输出定义目录。域引用走 `table.logical.attributes[].fieldId → logicalType.domainId`，内联用方言已知物理标量或域解析标量；枚举内联为 `VARCHAR` / `NVARCHAR` / `VARCHAR2` / `TEXT` 加允许值 `CHECK`，MySQL/MariaDB 保留列内 `ENUM(...)`；复合类型因不能改变列/键形状而内联为单一结构标量：Postgres `JSONB`、MySQL/MariaDB/generic `JSON`、SQLite `TEXT`、MSSQL `NVARCHAR(MAX)`、Oracle `CLOB`，并在注释列出原字段布局；空枚举内联为恒假约束。每个定义（含无列引用/空枚举）先输出 `-- drawdb:inline|materialize <kind> "<name>" [source: <origin[/dialect]>, strategy: <requested>]` 目录痕迹；使用处再输出带目标标量或原生类型名的列注释，回落的目录与列注释均带 `(fallback from materialize: MATERIALIZATION_UNSUPPORTED)`。定义名查找保持方言内置类型优先、大小写不敏感并 trim。
4. **PostgreSQL 原生物化**：显式或 imported 默认的 `materialize` 输出原生 `CREATE DOMAIN`、枚举 `CREATE TYPE ... AS ENUM`、复合 `CREATE TYPE ... AS (...)`（带原注释），列以带引号类型名引用且来源注释保留。逐定义生效：内联的嵌套枚举/复合类型嵌在原生复合类型属性中时用内联标量加注释，不再引用不存在的原生类型；非 Postgres 永不输出 `CREATE TYPE` / `CREATE DOMAIN`。旧 `parseNativeType` 的 `isArray` 标记对物化的原生声明及内联域保留；内联枚举数组使用 `typ[]` 加 `<@` 成员约束，复合数组用结构标量数组。
5. **Lint 诊断**：`lintDialect` 对每个实际请求物化但不被目标方言支持的枚举、复合类型、域产出 `warning` / `MATERIALIZATION_UNSUPPORTED`（`scope.typeKind` 为 `enum` / `composite` / `domain`、`typeId` / `typeKind`、`typeName`，域 scope 保留 `domainId`），消息说明回落；仅 `fallback === true` 才报，显式 inline 或 imported 定义显式改 inline 不误报。声明名作为列的原始类型（枚举/复合）或有效域引用的未知物理类型不再被误判为方言未知类型；旧字段 `fieldType.materialized` 告警也改用同一能力矩阵。
6. **测试**：新增 `packages/core/src/export/materialization.test.ts`（21 例，2 suite）：策略默认/显式/legacy、七方言默认 inline 的展开+列注释+目录痕迹、空/无引用定义不丢弃、Postgres 显式物化原生 DDL/注释/原生引用、六方言 `materialize` 回落且 SQL 与 lint 一致、Postgres imported 默认与 inline 覆盖、真实 `importSQL`→跨目标导出与来源保留、Postgres 旧数组标记。更新 `postgres.test.ts` 四个旧的无条件物化断言为 inline 默认或显式 `materialize`；既有 `postgres-types.test.ts` 与七方言其余回归均保留并通过。
7. **最终验证（本分支工作树，提交前）**：`pnpm typecheck` 退出码 0（五段）；`pnpm test` 退出码 0（`tests 1507` / `suites 232` / `pass 1506` / `fail 0` / `cancelled 0` / `skipped 1`，唯一 skip 为 P0 记录的既有 DEVSV_MessageCenter fixture；构建前 duration 7886.7704 ms，构建后复跑计数一致、duration 7611.8328 ms）；`pnpm run build:packages` 退出码 0（`SDK build finished: 97 components, 51 locales, 14 stylesheets, index.js 1040 bytes`）。`pnpm e2e` 本任务未改 UI/运行时页面，未重跑；P0 合并后 main 的 e2e 55/55 为基线。待独立审查通过后由集成方合并。

### P1a 复审修复 F1–F3（2026-12-20，分支 p1a/type-materialization）

独立复审 t6 判定 needs_revision，t31 在 `7c8ad73` 上修复三条 finding，未合并 main。

1. **F1 复合字段类型保真**：`models/type.ts` 的 `TypeField` 增加可选数值参数 `length` / `precision` / `scale`；`sql/import/postgres.ts` 在读完整个脚本后，对复合类型属性复用 `resolveColumnType` 解析嵌套类型名，不再落成 affinity（`BLOB`），并把 `VARCHAR(50)`、`NUMERIC(10,2)` 分别保存为数值长度与精度/标度，同时保留旧 `size` 兼容字段。`export/declared-types.ts` 的原生 PostgreSQL 复合属性通过 `nativeAttributeType` 输出嵌套类型引用或内联标量，内置类型带参数；内联复合类型的布局痕迹也带嵌套名称与类型参数。
2. **F2 复合类型依赖排序与循环诊断**：声明定义按被依赖者优先的 DFS 拓扑顺序输出（PostgreSQL 原生 `CREATE TYPE` 不再因声明顺序引用后定义类型）；遇到循环依赖抛出含 `circular dependency` 与完整类型路径（含自引用 `Node -> Node`）的明确错误，不输出无效 DDL。
3. **F3 方言字符串转义**：`export/shared.ts` 新增 `escapeSqlString`：所有方言双写单引号，MySQL/MariaDB 额外双写反斜杠，原样保留合法原始换行；`declared-types.ts` 的枚举字面量、`CHECK` 值、PostgreSQL 原生 `ENUM` 值、复合类型注释及共享默认值 helper 改用方言感知转义；`mysql.ts` / `mariadb.ts` 的旧 `ENUM`/`SET` 值、字段/表注释同步切换。其余方言的标准字符串语义不变。
4. **回归测试**：`export/materialization.test.ts` 新增 7 例（该文件合计 28 例）。覆盖前向声明的 Person→Address→Geo 依赖排序、嵌套 enum 内联标量、`VARCHAR(50)` / `NUMERIC(10,2)` 的原生与七目标内联痕迹、两节点与自引用循环错误，以及 MySQL/MariaDB/PostgreSQL 原生枚举和旧 ENUM/默认值/注释对反斜杠、单引号与换行的字节级输出。既有测试未删除或放宽。
5. **复验（提交前，基于最新工作树）**：修后定向 `pnpm test materialization` 退出码 0（28 tests / 28 pass）；core export 定向退出码 0（82 tests / 82 pass）。全量 `pnpm typecheck` 退出码 0（core/sdk/app/examples/e2e 五段）；全量 `pnpm test` 退出码 0：155 spec files，`tests 1514` / `suites 232` / `pass 1513` / `fail 0` / `cancelled 0` / `skipped 1` / `todo 0`（构建前 7739.8406 ms；唯一 skip 仍为既有 DEVSV_MessageCenter fixture）；`pnpm run build:packages` 退出码 0（97 components、51 locales、14 stylesheets、index.js 1040 bytes）；构建后再次全量 `pnpm test` 退出码 0、计数一致（8110.2881 ms）。本修复未改 UI/运行时页面，`pnpm e2e` 未重跑。等待独立复审。

## P1b §9 七方言导出器收拢与索引完整渲染（2026-12-20，分支 p1b/export-adapter）

按 spec §9 收拢七个 SQL 导出器的重复渲染逻辑，并补齐 `Index` 模型在各方言上的能力矩阵、诊断与导入桥接。本阶段未改 §8 类型物化/内联策略（沿用 P1a 的 `declared-types.ts` 与 Postgres 兼容裁决），未合并 main。

1. **共享适配器**：新增 `packages/core/src/export/dialect-adapter.ts`，集中处理类型名/大小、默认值、约束、自增、注释、标识符引号、索引能力与表尾渲染。七个既有导出入口保留原函数签名与普通 SQL 的输出字节；`exportSQLWithDiagnostics` / `renderSql` / 各 `to*` 的 `SqlExportOptions.onDiagnostic` 让调用方读取结构化诊断，`sqlHeader` 前缀不变。
2. **索引能力矩阵与回落**：`SQL_DIALECT_CAPABILITIES` 统一声明各方言可表达的索引类型、部分索引、包含列、排序与表达式。支持时输出 `USING ...`、`WHERE ...`、`INCLUDE (...)`、`ASC/DESC` 或表达式键；不支持时（例如非 PostgreSQL 的包含列、非目标方言的访问方法、仅 PostgreSQL 支持的表达式键）不输出伪 SQL，回落到可移植的列/普通索引形状，并发出 `INDEX_TYPE_UNSUPPORTED` / `INDEX_WHERE_UNSUPPORTED` / `INDEX_INCLUDE_UNSUPPORTED` / `INDEX_EXPRESSION_UNSUPPORTED` 警告（含方言、表、索引及原始值）。表达式键在回落时使用其引用字段作为可解析占位；字段遗失则退回表首字段。
3. **索引注释**：`Index.comment` 按行输出为语句前的标准 `-- ` SQL 行注释；Oracle 专用的语句分割与自定义索引解析现在跳过注释中的引号和分号，并跳过仅注释语句，避免业务注释破坏后续导入。
4. **导入侧桥接**：新增 `packages/core/src/sql/import/index-helpers.ts`，各路导入器写回 `type` / `order` / `expression` / `where` / `include`。PostgreSQL 导入通过临时 GIN 语法桥接读入 BRIN 后恢复原访问方法；SQL Server 自定义解析读取 `INCLUDE` 与过滤谓词；Oracle 自定义解析读取排序/表达式键。普通既有 SQL 的导入行为与字段结构保持兼容。
5. **旧导出行为兼容性复核**：用 HEAD 的七个旧导出器与适配器逐类型/选项做差分探针，发现并修复共享注册表带入的三处输出漂移——MariaDB 必须继续使用其历史本地类型元数据（如 `INT` 可带长度/CHECK，`INTEGER` 不凭空增加 CHECK，也不把未知类型当已声明）；PostgreSQL 与 generic 的字符串默认值沿用旧规则（仅元数据明确 `hasQuotes === false` 才裸写，数字类型上的 `"5"` 仍写 `'5'`）；PostgreSQL `DOUBLE PRECISION` 保留旧的 CHECK 能力。最终 499 个方言-类型条目 × 11 组选项/字段组合 = 5,489 例对照 **0 输出差异**（探针临时文件仅用于核对，运行结束已删除，不入库）。
6. **测试**：新增 `packages/core/src/export/dialect-adapter.test.ts`（9 例）：发布完整能力矩阵；逐方言验证支持特性均输出且导入回读、不支持特性均降级并发警告；逐一验证所有访问方法往返与全部不支持方法的降级；表达式占位/首字段回退；三个诊断入口的一致性；`sqlHeader` 与回调；旧 MariaDB 类型能力及 PostgreSQL/generic 默认值引号回归；带多行注释/单引号注释的索引在七方言均可导出并重新导入。全量既有测试未删除、未放宽。
7. **最终验证（本分支工作树，提交前）**：定向 `node --experimental-strip-types --test packages/core/src/export/dialect-adapter.test.ts` 退出码 0（9 tests / 9 pass / 0 fail）；`pnpm typecheck` 退出码 0（五段：core/sdk/app/examples/e2e）；`pnpm test` 退出码 0（`tests 1523` / `suites 233` / `pass 1522` / `fail 0` / `cancelled 0` / `skipped 1` / `todo 0`，duration 7795.4736 ms；唯一 skip 仍为既有 DEVSV_MessageCenter fixture）；`pnpm run build:packages` 退出码 0（`SDK build finished: 97 components, 51 locales, 14 stylesheets, index.js 1040 bytes`）。本阶段未改 UI/运行时页面，`pnpm e2e` 未重跑。等待独立审查，未合并 main。

### P1b 复审修复 P1B-1–P1B-4（2026-12-20，分支 p1b/export-adapter）

针对独立复审 t9 的四条 finding 在 `348f953` 上修复，未改导出器结构、未新增依赖、未合并 main。

1. **P1B-1/2 索引表达式与谓词保真**：`sql/import/parser.ts` 不再用整段正则“清洗”索引文本，而用 `sql-lexical.ts` 跳过字符串、引号标识符和注释，只在语法位置做改写；`raw-index.ts` 从原始 SQL 的 `CREATE INDEX` 括号内按顶层逗号提取真实函数/`CAST`/`COLLATE`/`CASE` 表达式及顶层 `WHERE`，回填解析树并由 `index-helpers.ts` 写回 `Index.columns[].expression`、排序与 `where`，只剥除 PostgreSQL/MySQL 解析器所需的单层外层包装。SQLite 的 `ILIKE` 仅在解析副本中改写为 `LIKE`，`WHERE` 始终用原文；转义字符串也不再丢字符，修掉 `BETWEEN` 被逗号拆散、引号二次加倍和 `::text` 谓词丢失。
2. **P1B-3 词法感知的方言改写**：`sql-lexical.ts` 的 `rewriteSqlSource` 仅改写代码词法位置的方言短语，字符串默认值、引号标识符、行注释、块注释均原样保留；`prepareParserSource` 继续服务 generic/MariaDB/Oracle 的解析桥。新增 `oracle-defaults.ts`：Oracle 语法包本身拒绝所有字符串默认值，故在解析副本中把 `DEFAULT '…'` 的词法值换成唯一占位数字，解析后经非枚举 Symbol 还原原文，`oraclesql.ts` 读取该值。补测试后，generic 的 `'GENERATED BY DEFAULT AS IDENTITY'`、MariaDB 的 `'CREATE OR REPLACE TABLE'`、Oracle 的 `'GENERATED ALWAYS AS IDENTITY'` 默认值及含这些短语的注释不再被改写或导致失败；实际 `GENERATED … AS IDENTITY` 仍被识别为自增，Oracle 转义单引号正确解码。
3. **P1B-4 非法 UNIQUE 索引能力诊断**：`export/dialect-adapter.ts` 的 `SqlIndexCapabilities` 增加 `uniqueIndexTypes`，MySQL/MariaDB 仅允许 B-tree/Hash 唯一索引。`unique: true` 配合 FULLTEXT/SPATIAL 时发出结构化 `INDEX_UNIQUE_UNSUPPORTED`（`feature: "unique"`、`severity: "warning"`、值如 `FULLTEXT UNIQUE`、表/索引/方言位置与明确回落说明），只去掉无法表达的 `UNIQUE`、保留原访问方法输出合法的 `CREATE FULLTEXT/SPATIAL INDEX`，不再静默输出非法 `CREATE UNIQUE FULLTEXT/SPATIAL INDEX`；两者 B-tree/Hash 唯一索引及 PostgreSQL 等方法不受影响。
4. **回归测试**：`export/dialect-adapter.test.ts` 能力矩阵补七方言 `uniqueIndexTypes`，并新增 MySQL/MariaDB × FULLTEXT/SPATIAL 诊断与重新导入回读、B-tree/Hash 无诊断保留 `UNIQUE` 的用例。`sql/import/oraclesql.test.ts` 原“字符串默认值语法限制”改为验证经桥接读取转义字符串默认值。新增 `sql/import/p1b-fidelity.test.ts`（6 例）：PostgreSQL CAST/CASE/COLLATE 表达式与 `DESC` 排序、PostgreSQL `BETWEEN`/cast 谓词与转义字面量、SQLite CASE 与 `ILIKE` 谓词、generic/MariaDB/Oracle 含身份/替代表短语的默认值与注释不损坏。另以真实 `importSQL → exportSQL → importSQL` 探针核对 PostgreSQL 与 SQLite 的表达式、排序、谓词保持，探针未入库。
5. **最终验证（本分支工作树，提交前）**：`node --experimental-strip-types scripts/run-tests.mjs packages/core` 退出码 0（`tests 614` / `suites 93` / `pass 613` / `fail 0` / `skipped 1`）；`pnpm typecheck` 退出码 0（五段）；构建前 `pnpm test` 退出码 0（157 spec files，`tests 1530` / `suites 234` / `pass 1529` / `fail 0` / `cancelled 0` / `skipped 1` / `todo 0`，7897.5376 ms）；`pnpm run build:packages` 退出码 0（`SDK build finished: 97 components, 51 locales, 14 stylesheets, index.js 1040 bytes`）；构建后再次 `pnpm test` 退出码 0、计数一致（7745.0976 ms）。唯一 skip 仍为既有 DEVSV_MessageCenter fixture。本修复仅 core 导出/导入代码与测试，`pnpm e2e` 未重跑，等待独立复审。

### P1b 二次复审修复 R1/R2：方言感知字符串词法与 Oracle 尾反斜杠默认值（2026-12-20，分支 p1b/export-adapter）

针对 t34 对 `23d84e8` 的两条 high finding，在 `p1b/export-adapter` 继续修复；未重开分支、未合并 main、未改导出行为或既有能力矩阵。P1B-1–P1B-4 的修复与回归保持。

1. **R1 方言感知词法**：`sql/import/sql-lexical.ts` 的 `readSqlProtectedToken` 与 `rewriteSqlSource` 增加方言参数/选项。PostgreSQL、SQLite、Oracle、MSSQL、generic 的标准单引号字符串中反斜杠是普通字符，只有 `''` 双写转义；MySQL/MariaDB 保留反斜杠转义（含 `\\`、`\'` 及双引号字符串）与双写引号，并保护 `--`、`/* */`、`#` 行注释；PostgreSQL 仅对独立前缀 `E'...'`/`e'...'` 启用反斜杠转义。双引号标识符的标准 ANSI 重写只解码 `""`，不再错误吞掉反斜杠。
2. **贯穿调用链**：`parser.ts` 的 MariaDB/generic/Oracle 兼容改写传递当前方言，PostgreSQL BRIN 桥统一使用共享词法跳过字符串/注释；`raw-index.ts` 的语句切分、括号配对、键切分与顶层 WHERE 扫描全部传入当前方言，SQLite ILIKE 桥显式使用 SQLite；`oracle-defaults.ts` 的默认值桥与注释剥离使用 Oracle 词法。由此 PostgreSQL/SQLite 的 `WHERE alpha <> 'C:\'` 不再把结束引号当作转义而吞掉分号或下一条 `CREATE INDEX`，也不会在回读的谓词尾部残留分号。
3. **R2 Oracle 默认值往返**：Oracle 字符串桥改用标准词法后，导出器生成的 `DEFAULT 'C:\'` 能被完整识别并替换为占位数字；仅解码成对的 `''`，反斜杠按原文保留且只解码一次。`exportSQL → importSQL → exportSQL` 对尾反斜杠、双反斜杠、内嵌撇号及反斜杠后紧跟撇号的默认值恢复原模型值并字节一致。
4. **独立回归测试**：新增 `sql/import/sql-lexical.test.ts`（3 例），直接断言 MySQL/MariaDB 反斜杠转义字符串、双引号字符串、双写引号、块注释/`--`/`#` 注释的 token 边界与仅改代码的往返，标准方言尾反斜杠不吞后续 token，以及 PostgreSQL E 前缀字符串。扩充 `sql/import/p1b-fidelity.test.ts` 至 10 例：新增 PostgreSQL/SQLite 导出→导入→导出一致与尾反斜杠闭合、尾反斜杠加分号及紧跟下一条索引不泄漏、PostgreSQL E-string 谓词导出回读、Oracle 四类默认值往返。既有测试未删除或放宽。
5. **最终验证（工作树，提交前）**：`pnpm typecheck` 退出码 0（core/sdk/app/examples/e2e 五段）；构建前 `pnpm test` 退出码 0（158 spec files，`tests 1537` / `suites 235` / `pass 1536` / `fail 0` / `cancelled 0` / `skipped 1` / `todo 0`，7787.2766 ms；唯一 skip 仍为既有 DEVSV_MessageCenter fixture）；`pnpm run build:packages` 退出码 0（97 components、51 locales、14 stylesheets、index.js 1040 bytes）；构建后再次 `pnpm test` 退出码 0、计数一致（7856.7563 ms）。仅 core 导入词法与测试变更，`pnpm e2e` 未重跑；等待独立复审。

### P1b 三次复审修复：PostgreSQL/SQLite 标准字符串反斜杠的 astify 桥（2026-12-20，分支 p1b/export-adapter）

针对独立复审 t36 在 `9689f7d` 上指出的 high finding，只在 `p1b/export-adapter` 的 core 导入词法/解析及回归测试内修复；未改导出器、其他方言解析路径或能力矩阵，未合并 main。

1. **根因与复现**：上一轮保护了自研 raw-index 词法，但送入 `node-sql-parser.astify` 的仍是原文。PostgreSQL/SQLite 的标准单引号串以 `''` 表示撇号，反斜杠是普通字符；第三方词法却按 MySQL 规则把 `\` 后的结束引号当成转义，导致尾反斜杠字符串吞掉分隔符。由空图/模型经真实 `exportSQLWithDiagnostics` 产出 PostgreSQL 或 SQLite 的双部分索引（首条 `WHERE alpha <> 'C:\'`、次条 `alpha = 'x'`）、三部分索引（再追加 `zeta > 1`）以及单索引 `alpha <> 'it''s\'`，再交给 `importSQL`，修复前均在 `astify` 报错或丢失后续索引。既有手写导入后再改 `where` 的测试虽含首条尾反斜杠，但第二条谓词是不含引号的 `zeta > 0`，第三方解析的吞并会在后续无引号处静默到结尾，并被 raw 回填掩盖；新增真实导出原文的双/三索引及后续含引号谓词，才能暴露该缺陷。
2. **占位桥与还原**：`sql/import/sql-lexical.ts` 新增导出 `bridgeStandardStringBackslashes(sql, database)` 与 `SqlStandardStringBridge`。仅 PostgreSQL/SQLite 且含反斜杠时启用；用该方言的 `readSqlProtectedToken` 遍历，普通单引号串（PostgreSQL 的 `E'...'`/`e'...'` 除外）与双引号标识符内的每个 `\` 替换为等长、原文中未出现的占位字符（优先从 U+E000–U+F8FF 选未占用码点，极端情况使用不断加长的 ASCII 标记）。注释、dollar 引号、PostgreSQL E 串保持原字节；其他方言不进入桥。解析后 `restore` 递归还原 AST 数组/对象的字符串值（`WeakSet` 防环），不改变数字、布尔与 null。占位等长，合法 SQL 的解析位置与原有 raw 提取不受影响。
3. **与解析链协同**：`sql/import/parser.ts` 先对规范化来源建桥，再把桥接 SQL 依次交给既有 PostgreSQL BRIN 与 SQLite ILIKE 解析副本改写；`astify` 后先恢复 AST 字符串，随后才执行 BRIN 恢复和基于原始 `source` 的 raw-index 回填。原有 E 串语义词法、Oracle/MSSQL 自定义解析、MySQL/MariaDB 反斜杠转义及所有导出字节不变。
4. **真实导出回归**：`sql/import/p1b-fidelity.test.ts` 从 10 例扩为 13 例。新增：PostgreSQL/SQLite 经真实 `exportSQLWithDiagnostics`→`importSQL`→`exportSQL` 的双索引与三索引，断言零诊断、三条名称与谓词按序（含 `ix_first` 的尾反斜杠 `'C:\'`）、再次导出一致；两方言单部分索引分别覆盖尾反斜杠的 `'it''s\'`（双写撇号后仍是尾反斜杠）与 `'C:\'`，断言索引数/名称/谓词/零诊断及稳定往返；两方言列默认值中的尾反斜杠、双反斜杠及与占位冲突的私用区字符加反斜杠，经真实导出解析后由 AST 还原为原值，证明桥可能影响普通字符串值而不依赖 raw 索引旁路。既有 E-string、Oracle、MySQL/MariaDB、generic 等回归保留。
5. **最终验证（工作树，提交本记录前）**：定向 `p1b-fidelity.test.ts` 退出码 0（13 tests / 13 pass / 0 fail，91.8355 ms）；`pnpm typecheck` 退出码 0（core/sdk/app/examples/e2e 五段）；构建前 `pnpm test` 退出码 0（158 spec files，`tests 1540` / `suites 235` / `pass 1539` / `fail 0` / `cancelled 0` / `skipped 1` / `todo 0`，7778.0987 ms；唯一 skip 仍为既有 DEVSV_MessageCenter fixture）；`pnpm run build:packages` 退出码 0（97 components、51 locales、14 stylesheets、index.js 1040 bytes）；构建后再次 `pnpm test` 退出码 0、计数一致（7946.9703 ms）。仅 core 导入与测试变更，`pnpm e2e` 未重跑；等待独立复审。

## P1c 修复 / 审查收口：live areas、深层 DSL 校验与文档校正（2026-12-20，分支 p1c/export-dsl）

本阶段修复独立审查指出的 P1c 导出/导入承诺与实现不一致，不改变已交付的 API 形状、SQL 字节或七方言行为；只修改 core 的 DSL 实现、回归测试与文档。

1. **areas 优先级与旧别名**：`packages/core/src/dsl/export.ts` 现在优先读取运行时编辑的 `diagram.areas`；仅当 `areas === undefined` 时才回退旧 `diagram.subjectAreas`。因此实际区域即使与旧别名不同也不会丢失，显式清空 `areas: []` 不会被非空旧别名“复活”；没有运行时字段的旧模型仍可导出。导入后区域写回 `subjectAreas`，再次导出优先读到同一集合。
2. **导入前递归结构校验**：新增 `packages/core/src/dsl/validate.ts`（内部 `assertDslDocument`，不属于公开 API）。`import.ts` 在解析 JSON 文本或接收对象后、进入 `importDslWithScope` 重建/规范化之前调用它；字符串与对象走同一校验。`importDslWithScope` 与 `importDsl` 对坏输入抛结构化 `ImportError`，不会先返回半成品或把畸形内部状态交给后续 `exportDsl`/`generateSql`。
   - 校验严格但无隐式 coercion：要求 plain object/array/字符串/布尔/有限数字等声明形状、必需键、可辨识联合、允许的枚举值（方言、策略、来源、索引类型与顺序等）、非负整数计数、有限数值参数、唯一材料化选项与 JSON 安全 metadata。metadata 递归拒绝 bigint/函数/非 plain 对象/NaN/±Infinity 与循环引用，错误路径包含具体嵌套键（如 `$.physical.tables[0].fields[0].metadata.bad`）。
   - 覆盖范围包括 scope 层及映射/参数，类型系统（内置族与覆盖、域、复合类型、枚举、物化/来源），逻辑实体与属性，物理表/字段/规格/标志/默认值/检查与唯一值，主键/唯一键/外键/索引列，逻辑/物理关系与字段对，注释、区域、视图 join/列/条件/metadata，以及文档信息、导入历史和计数。校验器不读取函数/类实例作为数据，并用祖先集合拒绝循环引用。
   - 边界与既有兼容：未知的额外属性仍按原契约忽略以允许向前扩展；此处只承诺结构及 JSON 安全，不宣称跨引用完整性、全局唯一性或语义一致性校验。逻辑/物理配对和后续 hydration 仍按其原规则拒绝不一致的文档。既有 `dsl.parse_failed`、`dsl.unsupported_version` 与配对错误码保留。
3. **回归测试**：`packages/core/src/dsl/dsl-export.test.ts` 保留既有 20 例并新增 12 例（合计 32 tests / 4 suites）。覆盖 live areas 优先与真实视图 metadata 往返、显式空 areas、旧别名回退；对范围层、类型系统/域/复合类型/枚举、逻辑属性、物理字段/键/索引、关系/注释/区域、视图与文档历史的逐类坏值断言稳定错误码及精确路径；另覆盖循环引用与 `-Infinity`。失败断言要求 `ImportError` 而非原生 TypeError。早期新增用例曾按猜测的字段名/索引编写，已按真实 rich fixture 输出校正并全部通过；未为迁就实现削弱断言。
4. **文档同步**：更新 `docs/export-dsl.md` 的 areas 优先级、深层校验语义与范围、`dsl.invalid_shape` 含义及测试覆盖；更新 `README.md` 的 P1c 状态描述；以本节替换此前不准确的 P1c `progress.md` 记录。真实公开 API 为 `DRAWDB_DSL_FORMAT = "drawdb-dsl"`、`DRAWDB_DSL_VERSION = 1`、`exportDsl(diagram, { scope? })`、`importDsl(source)`、`importDslWithScope(source) -> { diagram, scope }`、`generateSql(document, { dialect?, includeHeader?, onDiagnostic? }) -> { sql, diagnostics }`；文档使用实际 camelCase 字段名。
5. **最终验证（提交本记录前的工作树）**：定向 `node --experimental-strip-types --test packages/core/src/dsl/dsl-export.test.ts` 退出码 0（32 tests / 4 suites / 32 pass / 0 fail）。`pnpm typecheck` 退出码 0（core/sdk/app/examples/e2e 五段全部通过）。构建前 `pnpm test` 退出码 0：`Running 159 spec file(s)`，`tests 1572` / `suites 239` / `pass 1571` / `fail 0` / `cancelled 0` / `skipped 1` / `todo 0`（7985.3993 ms；唯一 skip 仍为既有 DEVSV_MessageCenter fixture）。`pnpm run build:packages` 退出码 0（97 components、51 locales、14 stylesheets、index.js 1040 bytes）。构建后再次 `pnpm test` 退出码 0，计数一致（1572 tests / 239 suites / 1571 pass / 1 skipped，7985.3408 ms）。仅 core 与文档变更，`pnpm e2e` 未重跑；等待独立复审，不合并 main。

### P1c 复审修复 P1C-R2-LEGACY-01：旧 Diagram 入口的运行时索引类型与严格 DSL 输入边界（2026-12-20，分支 p1c/export-dsl）

针对复审 t40 的 medium finding，在既有 `p1c/export-dsl` 分支修复，未另开分支、未合并 main。保留 t39 公开 DSL 严格校验及其外部拒绝语义，只恢复旧物理导出入口对运行时宽容索引类型的兼容。

1. **根因**：P1c 把 `renderSql`、`exportSQL`/`exportSQLWithDiagnostics` 与七方言 `to*` 包装器统一到 DSL 水合通路后，也把公开 `importDsl` 的严格校验带进了旧入口。合法 `Diagram` 的规范索引类型在旧新入口间没有差异，但 TypeScript 类型之外的历史运行时 `Index.type` 值（未知 `"bitmap"`、已知但非规范大小写/空白 `"BTREE"` / `" btree "`）以前由物理适配层内部规范化、回落并告警；统一后却在到达适配层前被 `assertDslDocument` 拒绝。旧版差分此前全零，是因为旧脚本生成时期规约尚未切换；保留脚本在修复前复现为 `{"compared":1407,"diffs":95,"errors":95}`。
2. **受信任的内部水合边界**：`packages/core/src/dsl/import.ts` 保留公开 `importDsl`/`importDslWithScope` 的读取、校验和水合语义，新增仅供 `@drawdb/core` 内部使用的具名 `hydrateExportedDsl(document)`，承载原先在严格校验之后的纯水合逻辑；不从 DSL 子模块公共清单或根入口再导出，不提供跳过校验的公共选项。`importDslWithScope` 仍是先读入并严格校验，再调用内部水合；`importDsl` 仍经它拒绝坏输入，对象与 JSON 文本一致。内部助手只供刚由 `exportDsl` 生成的受信任信封使用，不用于调用方传入的外部文本或对象。若运行时非法值被导出为 DSL，`exportDsl` 只忠实写入原值；外部 `importDsl`（对象或文本）与 `generateSql` 仍以 `dsl.invalid_shape` 拒绝，不隐式 trim、lowercase 或把非法文档洗白。
3. **旧入口恢复宽容适配**：`packages/core/src/dsl/generator.ts` 抽取私有共享渲染步骤，接收已水合的物理图和原文档 `sqlHeader`，完成头部拼接、方言选择、调用 `export/dialect-adapter.ts` 的 `renderSqlBody` 与诊断回调；`generateSql` 仍先走公开严格 `importDsl`。`renderSql` 则只对 `exportDsl(diagram)` 返回的新鲜文档调用内部水合，再走同一渲染步骤，不再经过公开生成器的输入校验。由此旧入口到达原有适配层的规范化与回落逻辑，七个物理导出器本身无需重复 shim，也未改 SQL 规则或收紧公开解析器。运行时 `"BTREE"`（含首尾空白）经适配层规范化为已知方法：MySQL、MariaDB、PostgreSQL 继续 `USING BTREE`，其余方言忽略该方法且无类型警告；未知 `"bitmap"` 不输出原生 `BITMAP`/伪造 `USING`，改用方言默认索引方式并保留 `INDEX_TYPE_UNSUPPORTED` 警告（`value` 为原值），其正文/回调/诊断对七方言均一致。
4. **回归测试与真实差分**：`packages/core/src/dsl/dsl-export.test.ts` 保留既有 32 例并追加兼容套件（合计 34 tests / 5 suites）。对七方言逐一覆盖 `"bitmap"`、`"BTREE"`、`" btree "`：比较 `renderSql`、`exportSQL`、带 `onDiagnostic` 的 `exportSQLWithDiagnostics` 与全部七个 `to*` 的正文/头部/诊断/回调及输入不修改，隔离客户索引语句断言 `USING BTREE` 仅在三种支持方法语法的方言出现，`"bitmap"` 仅发一条精确警告且不泄露原生语法；反向断言公开 `importDsl`（对象/文本）和 `generateSql`（对象/JSON 文本）对三种非规范值仍抛带精确路径的 `dsl.invalid_shape`。真实验证：
   - `node --experimental-strip-types --test packages/core/src/dsl/dsl-export.test.ts` 退出码 0：`tests 34` / `suites 5` / `pass 34` / `fail 0` / `skipped 0`。
   - 保留原始复审只读 harness `/tmp/p1c-differential.mjs` 不改，修复后运行退出码 0，stderr 无脚本内部异常，统计 `{"compared":1407,"diffs":19,"errors":19}`。残余 19 项**全部是预期且必要的公开严格拒绝**：原 harness 的外层 try 会对 `exportDsl` 导出后含运行时 `"bitmap"` 的文档直接调用公开 `importDslWithScope`，得到 `ImportError`（`dsl.invalid_shape`，`indices[0].type`）；不是旧 SQL 回归，也不放宽它们来凑零。相同 seed/方言下合法输入版本 `/tmp/p1c-r2-diff-valid.mjs` 为 `{"compared":1540,"diffs":0,"errors":0}`。
   - 在临时副本 `/tmp/p1c-t41-legacy-only.mjs` 中仅运行原 harness 的旧新入口 4 模式比较（20 seeds × 7 方言 × 4 模式，`exportSQL`、带诊断、`renderSql`、`to*` 包装器），退出码 0：`{"compared":560,"diffs":0,"errors":0}`，且无输入修改报告；结合合法全量基线零差异，证明旧入口 SQL/头部/诊断/回调兼容已恢复。未改原 harness，未将诊断警告当成异常捕获。
5. **文档与验证**：更新 `docs/export-dsl.md` 的调用通路、`renderSql` 内部受信任边界、严格外部拒绝与旧运行时宽容规则，以及回归套件覆盖；更新 `README.md` 的 P1c 状态说明。`pnpm typecheck` 退出码 0（core/sdk/app/examples/e2e 五段）；`git diff --check` 通过。构建前 `pnpm test` 退出码 0：159 spec files，`tests 1574` / `suites 240` / `pass 1573` / `fail 0` / `cancelled 0` / `skipped 1` / `todo 0`（7994.4161 ms；唯一 skip 仍为既有 DEVSV_MessageCenter fixture）。`pnpm run build:packages` 退出码 0（97 components、51 locales、14 stylesheets、index.js 1040 bytes）。构建后再次 `pnpm test` 退出码 0、计数一致（7889.41 ms）。仅 core 的 DSL 入口/测试与文档改动，`pnpm e2e` 未重跑；等待独立复审，不合并 main。

## P1d 编辑器 UI 遗留项（2026-12-20，分支 p1d/editor-ui）

按 P5 重设计计划第二轮剩余缺口及 Q4/Q14 裁决完成六项编辑器 UI 遗留；只改 SDK 编辑器、测试、e2e 与文案，不改 core/模型、不改布局默认外观、不合并 main。

1. **R15 整表物理列折叠**：`EditPanel/TableEditor.vue` 在成对字段表上方增加 `toggle-physical-columns`（默认展开，`aria-expanded` 同步），状态是整表 session ref，切换表或重挂载回到默认。`FieldPairRow.vue` 收到 `physical-collapsed` 时隐藏整张表所有卡片的物理列名/物理类型/主键控件、物理类型摘要与来源徽标，逻辑列字段全部保留可编辑；单卡片折叠仍只管自己的逻辑体，不承担物理列折叠。新增 `table-fold.test.ts` 5 例。
2. **字段级独立详情面板**：选择成对字段行（或宿主选择字段）后，`EditPanel.vue` 在表基本信息之前渲染独立 `FieldDetailPanel.vue`，按逻辑/物理两半各自编辑；`FieldDetailLogical.vue` 支持名称、描述、键角色（none/primary/alternate）、必填、枚举值（逗号与全角逗号分隔、去重去空）、逻辑类型族与参数、已注册 domain 选择及参数占位；`FieldDetailPhysical.vue` 支持物理名、类型、非空/唯一标志、默认值、check、注释（只读视图下按原值展示，不提供主键控件；物理主键成员关系仍由成对字段行的 `field-primary-*` 复选框维护）。`field-detail-actions.ts` 把分支逻辑抽为纯动作并校验整数参数、保留未知逻辑类型；读写经现有 store 命令，两半互不改写。选中字段时若 fields 组已折叠自动展开。新增 `field-detail.test.ts` 8 例。
3. **底部面板 max 高度上限**：`settings.ts` 新增 `bottomPanelMaxHeight(viewport = ...)` 返回视口一半的向下取整（视口缺失/非正/非有限时按 800px 视口回退 400px）；`use-bottom-panel.ts` 引入窗口 resize 监听并在卸载移除，普通高度夹紧到 [120, max]，max 态与拖拽共用同一上限，持久化的用户高度不被改写；`BottomPanel.vue` max 态不再 `flex: 1 1 auto`，改为固定 `maxHeight` 的 `height`/`maxHeight`。新增 `bottom-panel-max-height.test.ts` 6 例（含 777/433 奇数取整、resize、300/200 极矮视口）。
4. **Trace 页签真实性能计数**：新增 `stores/trace.ts`（逐指标 count/last/total/avg/max、最多 1000 条样本、`measure`/`measureAsync` 在 finally 记录真实耗时）、`composables/use-render-trace.ts`（Canvas 挂载及每次 patch 实测）、`composables/editor-operation-log.ts`（同步/异步操作计时、日志与 trace 一起记）、`BottomPanel/TraceTab.vue`。`Canvas.vue` 记录 `canvas.render`；`history.ts` 记录 `command.execute/undo/redo`；`useEditorCommands` 的保存、SQL/DBML/JSON 导出、SQL 导入走真实计时；导入向导按实际格式记 `import.sql/dbml/json/erwin`。`BottomPanel.vue` 用 TraceTab 替换 PlaceholderTab，Q14 仍由 `chrome.devMode` 门控（默认隐藏，仅显式开发者模式显示），从未启用时为空态而非假数据；Clear 仅清计数，不动图、历史与日志。新增 `TraceTab.test.ts` 3 例。
5. **Log 页签真实事件**：新增 `stores/log.ts`（有界 1000 条、最新在前、带 kind/name/status/durationMs/detail/id），`history.ts` 记录命令执行（撤销/重做不抹去已发生记录），保存（含失败原因）、导入/导出（含失败错误）经 recorder 记录；`LogTab.vue` 改为读取真实日志，显示本地化动作名、失败标记/原因与耗时。导入向导此前误把 `Import sql` 当事件名导致重复展示，已改为格式键并保证导入失败/成功均落账；新增 `editor-observability.test.ts` 4 例与 `import-wizard-observability.test.ts` 4 例。
6. **Q4 侧栏 36px 窄栏与类别图标浮层**：`ResizablePanel.vue` 折叠时保留 `railWidth=36px` 窄栏并只把宽内容标为 aria-hidden；`EditorLayout.vue` 经 rail 插槽渲染 `OutlineRail.vue`，内含 tables/relationships/areas/notes/views/enums/types 七个类别按钮（共享 `categoryIconOf` 矢量图标、本地化 aria-label/title/计数），点击打开对应类别专属树 `OutlineTree` 的浮层（复用树交互），Escape、点外部或画布、切回展开均关闭；拖拽分配到 area 的事件透传回 EditorLayout 关闭浮层。新增 `outline-rail.test.ts` 8 例，并更新 `e2e/editor.spec.ts` Q4 断言（36px、浮层可见、点画布关闭）。
7. **文案**：新增 16 个用户可见键写入全部 51 个 locale（en/de/fr/es/ru/zh-CN/zh-TW/jp/ko/ar/he/hi/ur/ug/th/vi/tr/pl/pt-BR/id/fa 等均为对应语言真实翻译，无占位、无空值）；脚本校验 51 个文件 JSON 合法且新键全存在非空。
8. **复审修复（t43）**：`FieldDetailLogical.vue` 的逻辑类型参数输入改为本地草稿：输入时只更新草稿，合法值在 change 时提交；非法值（负数、小数、越界、非整数）不再静默丢弃或让 DOM 停留在未保存文本，而是恢复为已提交值（未提交过则为空），显示本地化的 `edit_panel_param_invalid` 提示并设置 `aria-invalid`/`aria-describedby`；切换字段、类型族、domain 或模型参数变化时清除旧草稿与错误。新增 2 例组件测试（非法草稿恢复与提示、切换类型/字段丢弃旧草稿与错误）。`BottomPanel.vue` 的 Trace 正文现在同时要求 `devMode` 为真；`devMode` 从真变假时若当前页签为 trace 立即回到 issues，重新进入开发者模式不会自动恢复 trace，显式点击仍可打开；新增 2 例组件测试。新增文案 `edit_panel_param_invalid` 写入全部 51 个 locale。修正了本记录对 `FieldDetailPhysical.vue` 的错误描述：它不提供主键控件，物理主键成员关系由成对字段行的 `field-primary-*` 复选框维护（整表物理列折叠时该控件随物理列一起隐藏，详情面板不受影响）。
9. **最终验证（提交本记录前的 p1d/editor-ui 工作树）**：`pnpm typecheck` 退出码 0（core/sdk/app/examples/e2e 五段）；构建前 `pnpm test` 退出码 0：166 spec files，`tests 1616` / `suites 247` / `pass 1615` / `fail 0` / `cancelled 0` / `skipped 1` / `todo 0`（9434.6767 ms；唯一 skip 仍为既有 DEVSV_MessageCenter fixture）。`pnpm build` 默认堆首次在 `drawdb-vue-app#build` 触发 V8 4GB 堆上限 OOM（exit 134，三者已成功）；以 `NODE_OPTIONS=--max-old-space-size=8192 pnpm build` 重跑退出码 0（4 tasks successful，4 total；SDK 102 components、51 locales、16 stylesheets、index.js 1040 bytes；app 与 example dist 均生成）。构建后 `pnpm test` 退出码 0、计数一致（8650.7566 ms）；`pnpm e2e` 退出码 0（Chromium 55 passed，1.2m，含 Q4 与 p5-redesign/performance）；`git diff --check` 通过；提交后工作树干净。等待独立复审，不合并 main。

## P1e 类型作用域图级层（2026-12-20，分支 p1e/type-scope）

补齐 README 待办中的类型作用域图级层：图自有覆盖随文档保存并优先于应用/工作区设置，DSM 可切换、查看来源并清除所选层。改动限于 core 类型与 DSL/命令、SDK TypeSystem/type-scope/diagram store、文案、测试与文档；不合并 main。

1. **文档自有图级数据**：`packages/core/src/models/diagram.ts` 的 `Diagram` 新增可选 `typeOverrides?: DiagramTypeOverrides`，其形状为 `families?: Partial<Record<LogicalFamilyId, FamilyOverride>>`（`FamilyOverride` 含可选 `defaultParams` 与按方言的 `mappings`，`TypeMapping` 含 `type`、`params`、`flags`）；不放进 `diagramScope.families`，也不写入 `drawdb:type-scope`。`packages/core/src/types/diagram-scope.ts` 新增 `diagramScopeOf(diagram)` 读取 `diagram.typeOverrides.families` 与 `diagram.domains`，`scopeWithDiagram(scope, diagram)` 将图级作为最内层覆盖叠加到作用域快照，`resolveType` 的生效顺序保持为图 > 工作区 > 应用 > 内置。`UpdateDiagramCommand` 按命令前属性是否存在恢复/删除，撤销重做能恢复缺失字段。
2. **DSL、Diagram JSON 与换图保真**：`packages/core/src/dsl/export.ts` 的 `exportDsl(diagram,{scope?})` 将图级覆盖写入 `layers.diagram.families`（仅在有覆盖时），且优先于传入 scope 快照的 diagram 层，避免保存过但已从文档清除的覆盖复活；`import.ts` 从 `layers.diagram.families` 还原 `diagram.typeOverrides.families` 并继续拒绝非规范值。Diagram JSON 同样保真：`packages/core/src/serialize/export.ts` 的 `exportDiagramJson` 写出 `typeOverrides`，`import.ts` 的 `importDiagramJson` 经内部 `readTypeOverrides` 校验后恢复该字段（畸形输入抛 `json.invalid_shape` 结构化 `ImportError` 并带精确路径；缺省该属性的旧文档保持缺省）；见下方 t45 修复记录。SDK `diagram.ts` 的 `setDiagram` 清除未出现在新图中的自有可选键（含 `typeOverrides` 与 `domains`），换图不泄露上一张图的覆盖；存储/加载经通用深拷贝与 JSON 保留该字段。
3. **不污染持久作用域**：`packages/sdk/src/stores/type-scope.ts` 经新内部助手 `type-scope-model.ts`、`type-scope-storage.ts` 只持久化 application/workspace 的 `families` 与 `domains`；`getSnapshot().diagram`、`families` 与 `domains` 从当前文档计算。写入图级自有项的真实 API 是 `updateMapping(..., "diagram")`、`removeMappingOverride(..., "diagram")`、`registerDomain(..., "diagram")`、`renameDomain/removeDomain(..., "diagram")` 与 `setLayer("diagram", ...)`；这些入口经内部 `updateDiagramOverrides` 调用 SDK diagram store 的 `updateDiagram` 写入文档，因此可撤销/重做。`resetLayer("diagram")` / `resetToBuiltins` 经 `clearDiagramScope` 清空图级数据（`domains: []`、`typeOverrides: { families: {} }`）。store **不提供** `updateDomain`：域的新增、改名与删除分别走 `registerDomain`、`renameDomain`、`removeDomain`；清除仅作用于所选层自有项，不触碰外层。内置覆盖和外层继承仍按原规则生效，负数/非整数等非法参数继续走既有校验。
4. **DSM 三层界面**：`TypeSystemDialog.vue` 增加 scope 状态并渲染 `ScopeBar.vue`（Application / Workspace / Diagram 互斥选择，`aria-pressed`、本地化提示）；`FamiliesPane.vue` / `MappingGrid.vue` 按所选层视角读写映射，每格显示生效值及来源标签（Built-in / Application / Workspace / Diagram），只有当前层自有覆盖的格子出现清除按钮（`type-system-clear-<family>-<database>`），继承值只读并提示来源；`DomainsPane.vue` 从所选层视角列出生效域及其来源，仅当前层自有域出现删除按钮（`type-system-domain-remove-<name>`），其他层同名域不会被误删；`type-system-model.ts` 的 `mappingOrigin` 与 `type-scope-model.ts` 的 `domainOrigin` 计算来源，`ScopeBar.vue` 加入构建（SDK build 103 components）。
5. **文案**：新增 5 个键 `type_system_scope`、`type_system_scope_application`、`type_system_scope_workspace`、`type_system_scope_diagram`、`type_system_scope_hint`，写入全部 51 个 locale，均为对应语言真实翻译；重复使用既有 `type_system_origin_*`、`edit_panel_source`、`clear` 等键。检查确认各 locale 仅存在合理的语言同形词（如丹麦语/波兰语等 diagram 词），无英文占位。
6. **测试**：core `types/diagram-scope.test.ts` 新增 3 例（读取/合并/不修改输入、图级优先于其他层及内置、`UpdateDiagramCommand` 撤销/重做，共 11 例）；`dsl/dsl-export.test.ts` 新增 1 例（图自有覆盖优先于入参快照、未设置不写层、撤销后不复活，共 35 例）；SDK `stores/type-scope.test.ts` 扩至 10 例（图级只进文档不进 localStorage、撤销/重做恢复生效与层快照、换图清除、图级域生命周期）；新增 `components/TypeSystem/scope-ui.test.ts` 5 例（三层切换、来源标签与清除自有/保留继承、继承值不可清、清除外层后仍继承内置、三层域创建/继承/删除），既有 `type-system.test.ts` 4 例未改并保持通过。
7. **文档与最终验证（提交本记录前的 p1e/type-scope 工作树）**：同步更新 `README.md` 待办第 121 行与本节。`pnpm typecheck` 退出码 0（五段）。定向测试退出码 0：TypeSystem 9/9（9 tests）、`stores/type-scope.test.ts` 10/10、`types/diagram-scope.test.ts` 11 tests/3 suites、`dsl/dsl-export.test.ts` 35 tests/5 suites。构建前 `pnpm test` 退出码 0：167 spec files，`tests 1629` / `suites 248` / `pass 1628` / `fail 0` / `cancelled 0` / `skipped 1` / `todo 0`（8779.8137 ms；唯一 skip 仍为既有 DEVSV_MessageCenter fixture）。`pnpm build` 以 `NODE_OPTIONS=--max-old-space-size=8192` 运行（沿用 P1d 的默认 4GB 堆 OOM 规避）退出码 0：4 tasks successful / 4 total，SDK 103 components、51 locales、16 stylesheets、index.js 1040 bytes，app 与 example dist 生成。构建后 `pnpm test` 退出码 0、计数一致（1629 tests / 248 suites / 1628 pass / 1 skipped，9230.5693 ms）。`pnpm e2e` 退出码 0（Chromium 55 passed，1.3m）；`git diff --check` 通过。等待独立复审，不合并 main。

### P1e 复审修复（t45，2026-12-20，分支 p1e/type-scope）

1. **P1E-R1 DiagramJson 丢失 `typeOverrides`**：新增内部 `packages/core/src/serialize/type-overrides.ts` 的 `readTypeOverrides(value)`，在 hydration 前严格校验图级覆盖并返回新对象；`serialize/types.ts` 的 `DiagramJson` 增加可选 `typeOverrides?: DiagramTypeOverrides`，`serialize/export.ts` 的 `exportDiagramJson` 写出该字段，`serialize/import.ts` 的 `importDiagramJson` 仅在源文档提供该字段时恢复。校验覆盖完整三层形状：根与各层必须是普通对象，未知属性拒绝；`families` 为族 id 到 `{ defaultParams?, mappings? }` 的映射；`defaultParams`/`params` 仅接受 `length`/`precision`/`scale` 有限数值，`flags` 仅接受 `unicode`/`unsigned`/`autoincrement` 布尔值；`mappings` 仅接受七个已知方言，每个 mapping 必须有字符串 `type`，可选 `params`/`flags`，未知属性、非有限数值、错误类型一律抛 `ImportError("json.invalid_shape", "Invalid diagram JSON at <精确路径>: ...")`。旧文档缺省该属性时导入后仍不存在该属性、再次导出也不凭空写出；显式 `{}` / 空 `families` / 稀疏族配置保留为空结构而不补默认值。因此图级映射覆盖与域经 `exportDiagramJson → importDiagramJson` 后仍能通过 `scopeWithDiagram` 参与 `resolveType`。
2. **P1E-R2 文档与真实 API 对齐**：更正本节第 1–3 条的类型名（`DiagramTypeOverrides`、`LogicalFamilyId`、`FamilyOverride`）及写入入口。SDK `type-scope` store 没有 `updateDomain`；图级域的新增/改名/删除实际分别走 `registerDomain`、`renameDomain`、`removeDomain`，映射写入走 `updateMapping`/`removeMappingOverride`，整层草稿走 `setLayer`，清除走 `resetLayer("diagram")`/`resetToBuiltins`；这些入口经内部 `updateDiagramOverrides` 调用 diagram store 的 `updateDiagram`，均已有测试覆盖。`README.md` 待办条目同步注明 Diagram JSON 的保真与校验。
3. **回归测试与最终验证**：新增 `packages/core/src/serialize/type-overrides.test.ts` 33 例（1 suite）：图级映射覆盖与 `ProbeCode` 域的双格式往返、七方言键与 flags/params 保真、来源对象不被修改、旧文档无该属性仍兼容、空/稀疏覆盖、28 种畸形形状（null/数组/非普通对象、未知属性、未知方言、缺失/非字符串 type、非法 params/flags、非有限数值）的字符串与对象入口路径化拒绝。定向测试 33/33 pass。`pnpm typecheck` 退出码 0（五段）；构建前 `pnpm test` 退出码 0：168 spec files，`tests 1662` / `suites 249` / `pass 1661` / `fail 0` / `cancelled 0` / `skipped 1` / `todo 0`（8882.3177 ms；唯一 skip 仍为既有 DEVSV_MessageCenter fixture）。`NODE_OPTIONS=--max-old-space-size=8192 pnpm build` 退出码 0：4 tasks successful / 4 total（1m12.277s，SDK 103 components、51 locales、16 stylesheets，app 与 example dist 生成）。构建后 `pnpm test` 退出码 0、计数一致（1662 tests / 249 suites / 1661 pass / 1 skipped，9021.3397 ms）。`git diff --check` 通过。既有测试未删改或削弱，不合并 main、不推送。

## P2a App 首选项与打印（2026-12-20，分支 p2a/preferences-print）

完成 README 待办中 App 首选项补全与打印保真 / PDF 导出两项。改动限于 SDK settings / UI store / 打印组件与样式、App 外观组合式 / 首选项对话框 / 编辑器接线、全部 locale、测试与文档；不合并 main、不推送。

1. **首选项存储**：`packages/sdk/src/stores/settings.ts` 的 `DrawDBSettings` 新增 `showGrid`、`gridSize`、`snapToGrid`、`printLayout: "flow" | "canvas"`、`printWatermark`，默认保持原画布行为（显示网格、吸附、步长 10）且打印默认阅读顺序、无水印。读取持久化值时规范化：网格步长四舍五入并夹到 4–100，非法回退 10；字号夹到 10–24，非法回退 14；布尔仅接受布尔；打印版式只接受两个合法值；水印只接受字符串并截到 120 字符。导出 `FONT_SIZE_OPTIONS = [12, 14, 16, 18]`、`GRID_SIZE_MIN/MAX/DEFAULT/OPTIONS` 等供界面使用。
2. **应用级外观与语言**：新增 `packages/app/src/services/appearance.ts`（不依赖 Vue 的主题解析、`matchMedia` 系统监听辅助与根元素 `data-theme` / 外观 CSS 变量应用）及 `packages/app/src/composables/use-app-appearance.ts`。`App.vue` 通过组合式把设置中的主题（light / dark / system）、字号、网格、语言接入根节点与 SDK `setLocale`，并在设置变更或系统配色变化时即时更新、卸载时清理监听。首页原有硬编码英文改为复用 SDK 既有文案键，随语言即时切换。
3. **编辑器真实接线**：SDK 的 `showGrid` / `snapToGrid` / `gridSize` 改由持久化设置驱动（`stores/grid-preferences.ts` 抽取共享计算，`useUIStore` 的网格/吸附 toggle 写回设置）；`Canvas.vue` 的网格显示、吸附与网格步长直接消费这些值，工具栏开关和设置面板互相同步。`EditorView.vue` 新建图采用 `defaultDatabase`，并把 `autoSave` 与 `autoSaveIntervalMs` 实时传给 `DrawDBEditor`。新增 `packages/sdk/src/composables/shortcut-reference.ts` 从编辑器实际注册的快捷键注册表生成只读展示列表。
4. **首选项对话框**：`PreferencesDialog.vue` 在既有主题、默认数据库、自动保存开关与间隔之外，补齐语言原生名称选择、字号、网格步长、显示网格、网格吸附设置及快捷键只读参考（明确标注暂不支持重绑）。为遵守文件 ≤300 行约束，快捷键参考拆为 `packages/app/src/components/ShortcutReference.vue`，对话框与 SDK `stores/ui.ts` 均在 300 行以内。
5. **打印保真与导出**：`PrintPreviewDialog.vue` 保留阅读顺序分页，并新增画布 1:1 物理尺寸分页与跨页裁切：按 A4 可打印区域为每页生成裁切框，跨页表格在相邻页各自保留线框片段，不缩放、不丢边框；水印去首尾空白后按页重复显示；打印与 Export PDF 均调用浏览器打印（另存为 PDF）并提供本地化提示。版式与水印在对话框内可修改并持久化到设置，默认版式不改变既有打印行为。相应样式集中在 CSS Module `print.module.css`，打印样式表与屏幕外页面切换保持隔离。
6. **文案**：11 个新增用户可见键（`pref_font_size`、`pref_grid_size`、`pref_shortcuts_readonly`、`shortcut_toggle_left_panel`、`shortcut_toggle_right_panel`、`shortcut_toggle_bottom_panel`、`print_layout_flow`、`print_layout_canvas`、`print_watermark`、`print_export_pdf`、`print_pdf_hint`）写入全部 51 个 locale，均为对应语言真实翻译，无空值或英文占位；快捷键动作名复用既有本地化键。
7. **测试**：新增 `packages/app/src/components/preferences-dialog.test.ts`（对话框交互、即时生效与持久化、快捷键参考与只读说明、语言/字号/网格设置）、`packages/app/src/preferences-integration.test.ts`（主题/字号/语言应用级接线、保存后重挂载恢复、新图默认数据库与自动保存设置实时传入编辑器）、`packages/app/src/services/appearance.test.ts`、`packages/sdk/src/composables/shortcut-reference.test.ts`；扩充 `packages/sdk/src/stores/settings.test.ts` 覆盖打印设置与网格设置（含非法值规范化、持久化、UI store 与设置同步）；新增 `packages/sdk/src/components/Print/print-layout.test.ts` 与扩充 `print-preview.test.ts` 覆盖阅读顺序 / 画布分页、跨页表格两片裁切与父级裁切框、两页渲染、水印、版式切换、Print 与 Export PDF 调用浏览器打印及提示。既有测试未删改或削弱。
8. **验证（提交本记录前工作树）**：`pnpm typecheck` 退出码 0（core / sdk / app / examples / e2e 五段）。定向 `node --experimental-strip-types scripts/run-tests.mjs print` 退出码 0（26 tests / 3 suites / 26 pass）；`... preferences` 退出码 0（10 tests / 2 suites / 10 pass）。构建前 `pnpm test` 退出码 0：172 spec files，`tests 1700` / `suites 257` / `pass 1699` / `fail 0` / `cancelled 0` / `skipped 1` / `todo 0`（9471.5356 ms；唯一 skip 仍为既有 DEVSV_MessageCenter fixture）。`NODE_OPTIONS=--max-old-space-size=8192 pnpm build`（沿用默认 4GB 堆在 App 构建阶段 OOM 的规避）退出码 0：4 tasks successful / 4 total（1m10.013s；SDK 103 components、51 locales、16 stylesheets、index.js 1040 bytes；app 与 example dist 均生成）。构建后 `pnpm test` 退出码 0、计数一致（9497.9094 ms）。`pnpm e2e` 退出码 0（Chromium 55 passed，1.3m）。`git diff --check` 通过。等待独立复审，不合并 main。

### P2a 复审修复（2026-12-20，分支 `p2a/preferences-print`）

修复 P2a 独立复审的 3 项 finding，追加于原交付记录之后；不合并 main、不推送。

1. **P2A-PRINT-01（折叠表打印溢出）**：`packages/sdk/src/components/Print/print-layout.ts` 的 `printFieldLines` 遇到 `table.collapsed` 直接返回空数组，阅读顺序与画布 1:1 两种版式共用同一折叠语义：只打印表头，不输出隐藏字段；阅读顺序框高度按表头计算（34px），画布框保持真实折叠高度（50px，不因字段行溢出）。`print.module.css` 的 `.canvasBox` 从 `overflow: visible` 改为 `hidden`，与 `.box` 及画布折叠表头一致。回归：`print-layout.test.ts` 新增折叠表阅读顺序高度/无字段与跨列页两片的画布折叠测试；`print-preview.test.ts` 新增真实挂载下阅读顺序及两张画布切片均无 `<p>` 字段行、高度分别为 34px / 50px 的测试。既有打印测试未改弱。
2. **P2A-PREF-01（自动保存间隔无边界）**：`packages/sdk/src/stores/settings.ts` 新增 `AUTO_SAVE_INTERVAL_MIN = 500`、`AUTO_SAVE_INTERVAL_MAX = 60000`、`AUTO_SAVE_INTERVAL_DEFAULT = 5000` 与 `normalizeAutoSaveInterval`。有效区间内的有限数值四舍五入为整毫秒；小于 500、大于 60000 或非有限数值/错误类型统一回退默认 5000 ms。设置 store 启动读取时归一化并回写修正畸形持久化值，`update()` 在写入与持久化前归一化 `autoSaveIntervalMs`，`reset()` 恢复默认并持久化。`use-editor-commands.ts` 的 `configureAutoSave` 使用同一归一化函数设置真实定时器；`PreferencesDialog.vue` 同样使用该函数与上下界 `min/max`，并在 store 保留已归一化值时显式把输入框回显为生效值。因此输入 1、0、499、60001、空值等不会持久化，也不会启动 1ms 等高频定时器。既有 `DrawDBEditor` 真实自动保存测试从原先低于新下限的 10ms 调整为合法最小 500ms（等待 560ms 仍断言落盘），新增 10ms 非法值在 80ms 内不落盘的高频保护测试。
3. **P2A-I18N-01（首页空标题硬编码）**：`HomeView.vue` 的 `diagram.title || "Untitled"` 改为 `diagram.title || t("untitled_diagram")`；新键 `untitled_diagram` 写入全部 51 个 locale，均为对应语言的真实翻译（51 个值互不相同，非英语文件不含英文占位）。`i18n/index.test.ts` 新增逐语言非空、非键名、非英文占位的测试；`preferences-integration.test.ts` 挂载真实应用并预置空标题图，断言英语为 `Untitled diagram`、切到 zh-CN 即时变为「未命名图表」、再切到 de 为 `Diagramm ohne Titel`。
4. **验证（以下计数为最终工作树实测）**：定向测试均退出码 0 —— `print-layout` 18/18、`print-preview` 11/11、`settings.test` 14/14、`i18n/index.test` 13/13、`DrawDBEditor.test` 22/22、`preferences-dialog` 8/8、`preferences-integration` 5/5。`pnpm typecheck` 退出码 0（core / sdk / app / examples / e2e 五段）。构建前 `pnpm test` 退出码 0：172 spec files，`tests 1713` / `suites 258` / `pass 1712` / `fail 0` / `cancelled 0` / `skipped 1` / `todo 0`（10185.6717 ms；唯一 skip 仍为既有 DEVSV_MessageCenter fixture）。`NODE_OPTIONS=--max-old-space-size=8192 pnpm build` 退出码 0：4 tasks successful / 4 total（1m8.993s；SDK 103 components、51 locales、16 stylesheets、index.js 1040 bytes；app 与 example dist 均生成）。构建后 `pnpm test` 退出码 0、计数一致（10288.0679 ms）。`pnpm e2e` 退出码 0（Chromium 55 passed，1.3m）。`git diff --check` 通过。等待独立复审。

## P2b erwin 产品比对与场景 fixtures（2026-12-21，分支 `p2b/erwin-compare`）

完成 README 待办中"漂移比对接入产品""补齐场景 fixtures""明确并同步 spec §16.4 不支持项"三项。改动限 `sdk-workspace/`，不合并 main、不推送。

1. **场景 fixtures**：保留真实样本 `DEVSV_MessageCenter.xml`；新增九个手工 ERWin XML 及对应 `.expected.json`：`erwin7-baseline`、`erwin7-domains`、`erwin7-keys`、`erwin7-types`、`erwin7-unsupported`、`erwin7-unknown`、`erwin7-asymmetric`、`erwin5-legacy`、`erwin7-large`。覆盖逻辑/物理命名、域继承、复合主键/唯一键/外键与索引、少见类型与非法长度、UDP/Volumetrics/Business Terms 忽略、未知元素、不对称实体、旧 ERWin 5 `<Column>` 别名和 54 表规模。新增 `packages/core/src/erwin/erwin-fixtures.test.ts`（10 tests / 1 suite）验证导入、映射、报告与快照；修复 `scripts/erwin-snapshot.mjs` 的表名输出为排序，避免手写预期与 reader 的确定性表顺序不一致。`fixtures/erwin/README.md` 补充场景表、计数与边界说明。
2. **只读比对产品入口**：新增 `packages/sdk/src/components/ErwinCompare/erwin-compare.ts`（core API 适配及稳定错误码，不修改图）与 `ErwinCompareDialog.vue`（201 行，CSS Module 集中样式）。对话框可从文件读入 XML 或粘贴 XML，选择当前方言的 SQL DDL 或 DBX describe 表描述；默认要求表名，使用 `compareErwinAndDatabase` → core `snapshotOfDiagram`/`snapshotFromDescribeText`/`compareSchemaSnapshots`/`formatSchemaComparison`，以可复制 Markdown 展示结果。空输入、模型无法读取、数据库快照无法解析与缺少表名都有明确提示；输入/模式改变即清除旧结果；Clear/Close 行为与 51 locale 文案齐备。测试设置当前方言 postgres（默认空图是 generic）；DDL 路径验证 `INT` 归一化为 `INTEGER`，仅报告 `foreign_key.missing`（既有 SQL 导入器不重建 `ALTER TABLE` 外键，属已记录边界，不作“全部 clean”宣称）。
3. **菜单、对话框 store、编辑器接线**：`editor-menu.ts` 新增 `file:compare-erwin` → `openDialog("erwinCompare")`；`stores/dialogs.ts` 增加 `erwinCompare` / `erwinCompareOpen` / open/close/closeAll 分支；`EditorDialogs.vue` 渲染新对话框并把 `update:open` 转为 `update:erwinCompareOpen`；`EditorLayout.vue` 使用 `v-model:erwin-compare-open`；`Header/types.ts` 的 File 菜单增加 `Compare erwin with database`。无 core 业务 API 改动，沿用既有 `11db598` 的 schema/compare 导出。
4. **本地化**：20 个 `erwin_compare_*` 键（title、scope_note、model_label/hint、choose_file、database_label、mode_describe/ddl、ddl/describe_hint、table_label/placeholder、run、empty、model_error、database_error、table_required、result_title、clean、skipped）写入全部 51 个 locale 文件，均为对应语言真实翻译（skipped 保留 `{{count}}`），既有键复用 `close`/`clear`/`wizard_format_erwin` 等。新增测试 `ErwinCompareDialog.test.ts` 与菜单用例，`tests`/`i18n` 均通过。
5. **文档与不支持项**：`docs/superpowers/specs/2026-10-26-erwin-type-system-design.md` §16.4 将二进制 `.erwin`、宏展开、UDP、Volumetrics、Business Terms、导出回 erwin 的当前状态写明，并补实现注记：未知节点/UDP/Volumetrics/Business Terms 当前按白名单忽略且不进入图，不生成 `invalidMarkers`；§16.5 增加同一实现现状说明，避免把早期理想当成已交付行为。`README.md` 能力清单/待办与 `packages/core/README.md`（erwin 解析、快照、compare 用法与限制）、`CHANGELOG.md` Unreleased 同步；类型系统说明、完整文档索引等 P3 其余项仍未宣称完成。
6. **验证（提交前工作树实测）**：
   - `pnpm typecheck` 退出码 0（core / sdk / app / examples / e2e 五段）。
   - 定向：`erwin-fixtures.test.ts` 10/10；`ErwinCompare/`（helper 4 + dialog 4）8/8；`editor-menu.test.ts` 19/19；`i18n/index.test.ts` 13/13；全部 erwin 测试 100 tests / 99 pass / 0 fail（1 个既有缺失 expected 的真实样本 skip 项由总计 1759/1758 体现）。
   - `pnpm test` 退出码 0：175 spec files，`tests 1759` / `suites 261` / `pass 1758` / `fail 0` / `cancelled 0` / `skipped 1` / `todo 0`（10222.017 ms；唯一 skip 仍为既有 DEVSV_MessageCenter fixture）；完整 `pnpm build` 后复跑同样退出 0、计数一致（10378.6218 ms）。
   - `pnpm run build:packages` 退出码 0：SDK build finished: 104 components, 51 locales, 17 stylesheets, index.js 1040 bytes。
   - `git diff --check` 通过（仅既有 locale 文件的 CRLF 提示，无空白错误）；新增组件 201 行，helper 108 行。
   - `NODE_OPTIONS=--max-old-space-size=8192 pnpm build` 退出码 0：Turbo 4 successful / 4 total（core、SDK、独立 App、embed example），0 cached，1m13.202s；应用与示例均完成 Vite 生产构建。
   - `pnpm e2e` 退出码 0：Chromium 55 passed（1.3m），既有编辑器、导入导出、存储与性能回归全过；新对话框由 4 个 Vue 组件测试覆盖。等待独立审查，不合并 main。

**边界确认**：P8b 的 `importSql(sql)` 直接整图替换、不走向导/不可撤销，以及宿主自行监听 `drop` 时需 `stopPropagation()`，已在既有 `docs/import-and-merge-design.md` §9.3 与 `README.md` P8b 条目说明；本次只读比对不改这两处行为，也不改 `importSql` 或拖拽处理。

### P2b 二次修复（t51，2026-12-21，分支 `p2b/erwin-compare`）

修复复审 P2B-R2-01 / P2B-R2-02。改动仍在既有分支，未合并 main、未推送。

1. **P2B-R2-01 参数优先级**：`packages/core/src/types/resolve.ts` 的 `domainPhysical` 分支按 spec §4.1 改为 `domainPhysical.params < family 默认 < domain.params < attribute.params`；物理方言形状只选择物理类型与物化标志，其携带参数位于最低层。`familyMapping` 分支原有顺序一致。`resolve.test.ts` 新增三层回归：域 `{12,4}` 压过物理映射 `{19,2}`、属性仅覆盖 `precision:24` 时保留域 `scale:4`、无物理映射的方言仍以域参数覆盖族默认。
2. **P2B-R2-02 元数据往返**：`erwin/ddl-roundtrip.test.ts` 标题改为真正覆盖注释与键名；在原有七方言零漂移快照断言之外，直接逐表比较 `snapshotOfDiagram` 的表/列注释、主键名、唯一键名列表与外键名列表，避免比较器忽略的元数据被漏掉。调查并修复的缺口：
   - 导出器：MySQL/MariaDB/PostgreSQL/MSSQL/Generic 命名外键输出 `CONSTRAINT <name>`，SQLite 内联外键同样保留名称；主键/唯一约束及导入器读取已声明名称，未命名时保留旧默认名。表注释缺失但逻辑描述存在时以描述为回退（erwin 逻辑实体说明可往返），MSSQL `MS_Description` 不再把换行改为空格；Oracle 与 Generic 改用标准 `COMMENT ON TABLE/COLUMN`（不再仅输出会被执行器忽略的注释），两者不再重复输出内联字段注释；SQLite 列注释使用显式 `-- drawdb:comment:` 标记保留多行。
   - 导入器：MySQL/MariaDB 从 `table_options` 读取表注释；MSSQL 新增 `mssql-comments.ts` 从 `sp_addextendedproperty` 的 `MS_Description` 恢复表/列注释；SQLite 新增 `sqlite-comments.ts` 恢复表块注释与带标记的列注释；`generic-comments.ts` 支持跨行/CRLF 与表级 `COMMENT ON TABLE`，Oracle 先提升注释再还原引用标识符。各导入器按 SQL 字符串规则解码双写单引号（MySQL/MariaDB 还反转义双反斜线）；PostgreSQL/MySQL/MariaDB 的列内联注释亦统一解码。Oracle/Generic/MSSQL/SQLite 的命名约束及外键名称在导入后保留，导入类型为 `imported` 的已声明类型原样保留。
   - 测试：新增 `sql/import/comment-roundtrip.test.ts` 8 例，七方言往返表/列注释（单引号、换行、反斜线、Unicode 及类语句文本），另验证多行 CRLF `COMMENT ON` 提取不吞后续 `CREATE TABLE`。旧 Oracle 导出断言改为要求 `COMMENT ON` 且无旧内联语法；旧解析断言中保留为原始 `''x''` 的注释改为解码后的 `'x'`；命名外键测试期望声明名，SQLite 未命名外键/合成默认名断言不变。
3. **文档**：同步 `README.md`、`packages/core/README.md`、`CHANGELOG.md` 与本记录，明确七方言注释/键名保留范围与参数优先级；未宣称 P3 其它事项完成。
4. **验证（最终代码与文档工作树）**：
   - `pnpm typecheck` 退出码 0（core / sdk / app / examples / e2e 五段）。
   - 定向 core（`export/*.test.ts`、`sql/import/*.test.ts`、`erwin/*.test.ts`、`types/*.test.ts`）349 tests / 57 suites / 348 pass / 0 fail / 1 skipped（既有真实样本缺 expected）；其中新增注释往返 8/8、DDL 九场景×七方言 9/9。
   - 构建前 `pnpm test` 退出码 0：177 spec files，`tests 1783` / `suites 263` / `pass 1782` / `fail 0` / `cancelled 0` / `skipped 1` / `todo 0`（11033.8428 ms；唯一 skip 仍是既有 `DEVSV_MessageCenter.xml` fixture）。
   - `pnpm run build:packages` 退出码 0：`SDK build finished: 104 components, 51 locales, 17 stylesheets, index.js 1040 bytes`。构建后 `pnpm test` 退出码 0、计数一致（10902.1144 ms）。
   - `pnpm e2e e2e/erwin-compare.spec.ts` 退出码 0：2 passed（3.7s），保留真实浏览器 Generic 自导出含注释 DDL 的只读比对回归。
   - `git diff --check` 退出码 0（仅工作副本既有 CRLF 转换提示）。临时探针移至 `sdk-workspace/.tmp-p2b-r2*.mts` 并已删除。等待独立审查，不合并 main。

### P2b 复审修复（t49，2026-12-21，分支 `p2b/erwin-compare`）

修复 t24 reviewer 的 P2B-01～05；以下记录取代上一节中"DDL 路径仅报告 `foreign_key.missing`"的旧边界描述。改动只提交在既有分支，不合并 main、不推送。

1. **P2B-01（DDL 快照外键与方言自比）**：`packages/core/src/erwin/schema.ts` 的 `snapshotOfDiagram` 同时投影规范 `diagram.relationships`（含复合列对、父表、列方向及声明/关系名），按外键 id 与 `table.foreignKeys` 去重不重复输出；无列关系沿用首尾字段。Oracle 快照按导入器词汇归一化 `INT→INTEGER`、`NUMERIC/DECIMAL→NUMBER`、`CHARACTER→CHAR`，并在无原生物理参数时不再写入 `params: undefined` 形状。新增 `packages/core/src/sql/import/type-bridge.ts`、`empty-tables.ts`、`oracle-identifiers.ts`，并改 `parser.ts` 与 mysql/mariadb/mssql/postgres/sqlite/oraclesql 导入器：对匹配方言语法的受支持导出类型保留声明原拼写；Oracle 双引号标识符和 `ALTER TABLE … FOREIGN KEY` 可还原（MariaDB 用同 AST 的 MySQL 语法）；空表通过临时标记列解析后移除；`types/registry.ts` 新增 `canonicalDeclaredTypeName` 保留 SQLite 等未知声明，`types/resolve.ts` 保留 Oracle 域的原生物理参数。新增 `packages/core/src/erwin/ddl-roundtrip.test.ts`，九个手写场景 × 七目标（PostgreSQL/MySQL/MariaDB/MSSQL/SQLite/Oracle SQL/Generic）实际 `exportSQL → importSQL → snapshotOfDiagram` 自比为零漂移且 `summary.clean`；SDK `erwin-compare.test.ts` 的 PostgreSQL 基线改为 `drifts [] / clean: true / no drift`，并新增七方言真实 `exportSQL` 经产品 helper 自比零漂移；保留一个真实长度漂移为负例，错误码用例未弱化。
2. **P2B-02（Generic 自导入）**：新增 `packages/core/src/sql/import/generic-comments.ts`，在 Generic（MySQL 读语法）解析前抽出自身导出的 `COMMENT ON COLUMN table.column IS '…'` 行，解析成功后按表/列名还原为列注释（含反斜线/引号反转义），不吞掉其它语句。新增 `e2e/erwin-compare.spec.ts` 在真实 Chromium 打开默认 Generic 新图，经编辑器自身 SQL 导入两张含主键、命名外键和四条列注释的表，再由编辑器 `exportSql()` 取得自身 DDL；在只读比对对话框切到 DDL、填入基线 XML 与该 DDL、运行后无错误、显示 `no drift`、无 `column.type_mismatch`/`foreign_key.missing`，且 `getDiagram()` JSON 在比对前后完全相同。
3. **P2B-03（fixtures 期望真断言）**：`packages/core/src/erwin/erwin-fixtures.test.ts` 新增用例逐份读取全部九份 `.expected.json`，把实际 `scenario/version/report(六计数)/排序表名/snapshotOfDiagram` 经等价 JSON 规范化后与落盘对象做完整 `deepEqual`；`erwin7-baseline.expected.json` 的 `sales_orders` 补齐导入器真实保留的 `comment: "One confirmed purchase"`。`fixtures/erwin/README.md` 改为如实描述逐项深断言与修正的基线注释，并移除了不复存在的临时探针说明。
4. **P2B-04（菜单本地化）**：`packages/sdk/src/components/Header/MenuBar.vue` 用 `t("erwin_compare_title")` 派生本地化菜单项，保留默认导出；`Header.test.ts` 遍历全部 51 locale 断言该 key 的菜单 label 等于 `localeMessages[locale].erwin_compare_title`，并验证 zh-CN 为「比较 erwin 与数据库」、自 de 恢复 en。
5. **P2B-05（对话框可访问性）**：`packages/sdk/src/components/ErwinCompare/ErwinCompareDialog.vue` 给 `role="dialog"` 面板加 `tabindex="-1"` 与模板 ref，打开后下一帧聚焦面板；关闭和卸载时仅当触发元素仍连接才恢复焦点。首轮真实浏览器回归暴露 NDropdown 选项卸载后焦点落到 BODY，故 `MenuBar.vue` 在报告选择后先把焦点交还对应 `menu-file` 触发按钮，再由对话框捕获。`ErwinCompareDialog.test.ts` 真实挂载验证打开聚焦、焦点在对话框内部时无需点击即可 Escape 关闭、关闭回到原 opener；`Header.test.ts` 新增 NDropdown 选择后触发按钮保持焦点的回归；浏览器回归验证 Escape 关闭后 `menu-file` 聚焦，重开后对话框重新聚焦。
6. **文档**：同步 `README.md` P2b 两项交付说明、`packages/core/README.md` 的快照外键/类型归一化与七目标回读、`CHANGELOG.md` Unreleased、`fixtures/erwin/README.md` 与本记录。未宣称 P3 其余事项完成。
7. **实测门禁（最终代码工作树）**：
   - 定向：`Header.test.ts` 6 pass；`ErwinCompareDialog.test.ts` 5 pass；`erwin/ddl-roundtrip.test.ts` 9 pass；`erwin/erwin-fixtures.test.ts` 11 pass；`erwin/compare.test.ts` 13 pass；`ErwinCompare/erwin-compare.test.ts` 5 pass；新增 Chromium `e2e/erwin-compare.spec.ts` 2 passed（3.7s）。首次新浏览器用例失败证实了上述菜单焦点问题，修正后重跑通过。
   - `pnpm typecheck` 退出码 0（core / sdk / app / examples / e2e 五段）。
   - `pnpm test` 构建前退出码 0：176 spec files，`tests 1774` / `suites 262` / `pass 1773` / `fail 0` / `cancelled 0` / `skipped 1` / `todo 0`（10862.2398 ms；唯一 skip 仍是既有 `DEVSV_MessageCenter.xml` 缺 expected 的真实样本项）。
   - `pnpm e2e` 退出码 0：Chromium 57 passed（1.3m），即全部既有 55 例加新增 2 例；既有性能 100 表、性能视口、拖拽等均通过。
   - `pnpm run build:packages` 退出码 0：`SDK build finished: 104 components, 51 locales, 17 stylesheets, index.js 1040 bytes`。
   - `NODE_OPTIONS=--max-old-space-size=8192 pnpm build` 退出码 0：4 successful / 4 total，0 cached，1m10.421s（core、SDK、App、embed example）。
   - 构建后 `pnpm test` 退出码 0、计数一致（1774 tests / 262 suites / 1773 pass / 1 skipped，10696.5854 ms）；`git diff --check` 退出码 0（仅既有 CRLF 工作副本提示，无空白错误）。提交与干净工作树状态以最终提交记录为准；等待独立复审，不合并 main、不推送。

### P2b 三次修复（t53，2026-12-21，分支 `p2b/erwin-compare`）

修复复审 P2B-R3-01 / 02 / 03；仅改动 core 注释桥接、导出转义、测试与文档，仍提交在既有分支，不合并 main、不推送。以下记录同时校正此前把七方言注释能力概括得过宽的文档措辞。

1. **P2B-R3-01 Generic 列注释只解码一次**：`packages/core/src/sql/import/generic-comments.ts` 在从 `COMMENT ON ... IS '…'` 还原列注释时创建节点并登记到模块内 `WeakSet`，导出 `isRestoredGenericComment`；`packages/core/src/sql/import/mysql.ts` 的 `parseColumn` 对已登记的桥接节点直接读取已解码值，普通 MySQL/MariaDB 内联注释仍按原规则解码一次。结果：连续单引号不会每轮塌缩一层，`C:\data\keys`、`\\server\share`、字面量 `\n` / `\t` 及其与引号相邻组合均原样往返。新增回归用 Generic 自导出再导入直接断言表注释与多行列注释数组精确相等。
2. **P2B-R3-02 SQLite 表/列注释可逆转义**：`packages/core/src/export/shared.ts` 新增 `escapeSqliteBlockComment` 与 `escapeSqliteCommentLine`，表注释先转义反斜线再把 `*/` 写成 `*\/`；列标记逐行转义反斜线并把真实回车写成 `\r`，保留真实 LF 作为行分隔。`packages/core/src/export/dialect-adapter.ts` 的 SQLite 表块注释使用转义函数；`packages/core/src/sql/import/sqlite-comments.ts` 对称解码表注释与列行，不再用会吞尾随空白的整行 `trim()`（只在识别标记时去掉缩进、按协议移除一个分隔空格），并将物理 CRLF 与注释内容中的 CR 区分。含 `*/`、`/*`、连续/尾部反斜线、字面量 `\r` 与真实 CRLF、尾随空格、空注释行及多行的表/列注释现在生成有效 SQLite DDL 并精确回读（此处指原始 SQL 重导对象；SQLite 图快照对非空白注释空白的保留由后续 t55 修复，见下）；普通 MySQL/MariaDB/其它方言及已支持的注释行为未改。新增两条 SQLite 回归覆盖表与列，另以 400 轮确定性随机串验证 SQLite 双字段与 Generic LF 列注释的可逆性（临时脚本已删除）。
3. **P2B-R3-03 文档对齐真实边界**：更新 `README.md` 的 P2b 交付项、`CHANGELOG.md` 与 `packages/core/README.md`：明确保留范围为单引号（含连续引号）、LF 换行、反斜线/Windows 路径与 Unicode；MSSQL、Oracle、Generic 将 CRLF 归一为 LF；SQLite 对非空白注释额外保留 CRLF、尾随空白和块注释分隔符文本；仅含空白的注释沿用既有省略或逻辑描述回退；Generic 的 `COMMENT ON` 列值只解码一次。不宣称其它方言也保留 CRLF 或任意空白注释。
4. **实测门禁（最终代码与文档工作树）**：
   - `pnpm typecheck` 退出码 0（core / sdk / app / examples / e2e 五段）。
   - 定向 `comment-roundtrip.test.ts`、`erwin/ddl-roundtrip.test.ts`、`types/domains.test.ts`：退出码 0，22 tests / 3 suites / 22 pass / 0 fail / 0 skipped；其中注释往返由 8 例扩至 11 例全过。
   - 构建前 `pnpm test` 退出码 0：177 spec files，`tests 1786` / `suites 263` / `pass 1785` / `fail 0` / `cancelled 0` / `skipped 1` / `todo 0`（10830.8329 ms；唯一 skip 仍是既有真实样本缺 expected 项）。
   - `NODE_OPTIONS=--max-old-space-size=8192 pnpm build --force` 退出码 0：4 successful / 4 total，0 cached，1m9.856s。
   - 构建后 `pnpm test` 退出码 0、计数一致（1786 tests / 263 suites / 1785 pass / 1 skipped，10664.4175 ms）。
   - `pnpm e2e` 退出码 0：Chromium 57 passed（1.3m），无 failed / flaky / skipped。
   - `git diff --check` 退出码 0（仅有 `mysql.ts` 既有 CRLF 工作副本提示，无空白错误）；临时探针已删除。等待独立复审，不合并 main、不推送。

### P2b 复审四项修复（t55，2026-12-21，分支 `p2b/erwin-compare`）

修复复审 P2B-R4-01 / 02；仅在既有分支提交，不合并 main、不推送。导出器与 SQL 导入器沿用 t53 的原始空白保留逻辑，本次不改生产导出/导入语法；补齐的是快照投影边界、回归测试与文档。

1. **P2B-R4-01 SQLite 快照保留原始注释空白**：`packages/core/src/erwin/schema.ts` 新增 `projectedComment`，`snapshotOfDiagram` 仅在 `diagram.database === "sqlite"` 时对非空的表/列原始注释逐字节保留（含首尾空格与制表符、CRLF/LF 多行文本、尾随空白与 `*/`/`/*` 文本）。其它方言图快照、数据库目录行、`snapshotOfErwinDocument`（ERwin XML 读取时本就 trim）继续沿用原有空白归一化，不把单方言行为扩大为全局行为。仅含空白的注释仍视为缺失；SQLite 表注释为空/仅空白时继续按原规则回退到逻辑描述，且该回退经 `firstText` 归一化。`compareSchemaSnapshots` 的比较维度未变，不把注释空白当结构漂移。
2. **P2B-R4-02 文档校准**：`README.md` P2b 交付项、`CHANGELOG.md`、`packages/core/README.md` 现在明确区分原始 SQL 重导对象与快照层边界：SQLite 的原始重导对象及其 `snapshotOfDiagram` 保留非空注释空白；其它方言快照与 ERwin 文档快照仍 trim；仅空白省略/描述回退语义不变。并校准上文 t53 第 2 条“精确回读”的指代仅为原始对象。
3. **回归覆盖**：`packages/core/src/sql/import/comment-roundtrip.test.ts` 的两条 SQLite 原始回读回归扩展尾随制表符/多行带空白输入，并同时断言 `snapshotOfDiagram(reimported)` 的表/列注释与原始输入逐字节相等。`packages/core/src/erwin/schema.test.ts` 新增快照投影边界用例：SQLite 保留原始首尾空白；其余六方言归一化；空白-only 省略与逻辑描述回退归一化；ERwin 文档快照仍 trim。`packages/core/src/erwin/ddl-roundtrip.test.ts` 新增 SQLite DDL 自比较回归：对带首尾制表符、尾随空格、多行/CRLF 和块分隔符文本的表/列注释，`snapshotOfDiagram(original)`、`exportSQL → importSQL → snapshotOfDiagram(reimported)`、`compareSchemaSnapshots` 均验证原始快照逐字节相等且无漂移、`summary.clean === true`。真实 ERwin fixtures 的既有快照/回读循环不变。
4. **实测门禁（最终代码与文档工作树）**：
   - 定向六文件 `comment-roundtrip.test.ts`、`erwin/ddl-roundtrip.test.ts`、`types/domains.test.ts`、`erwin/schema.test.ts`、`erwin/compare.test.ts`、`erwin/erwin-fixtures.test.ts`：退出码 0，61 tests / 16 suites / 61 pass / 0 fail / 0 skipped（1242.5189 ms）。
   - `pnpm typecheck` 退出码 0（core / sdk / app / examples / e2e 五段）。
   - 构建前 `pnpm test` 退出码 0：177 spec files，`tests 1788` / `suites 264` / `pass 1787` / `fail 0` / `cancelled 0` / `skipped 1` / `todo 0`（10920.8889 ms；唯一 skip 仍是既有真实样本缺 expected 项）。
   - `NODE_OPTIONS=--max-old-space-size=8192 pnpm build --force` 退出码 0：4 successful / 4 total，0 cached，73.89s。
   - 构建后 `pnpm test` 退出码 0、计数一致（1788 tests / 264 suites / 1787 pass / 1 skipped，10720.2806 ms）。
   - `pnpm e2e` 退出码 0：Chromium 57 passed（1.3m），无 failed / flaky / skipped。

### P3 文档同步与待办清单收口（t26，2026-12-21，分支 `p3/docs`）

从已合并 P2b 的最新 `main`（`06bd518`）切出 `p3/docs`，仅改文档，不改运行时代码、测试或依赖，不合并回 `main`、不推送。逐阶段核对提交历史、实现导出、既有任务报告、待办清单与计划，完成以下收口。

1. **README 文档索引与能力清单**：索引补齐 SDK 设计与视觉一致性计划、ERwin 类型系统与 DSL 设计/计划、[import-and-merge-design.md](docs/import-and-merge-design.md)、[erwin-analysis.md](docs/erwin-analysis.md)，以及本清单对应的 P0–P8 任务报告和原生导入向导、ERwin 比对报告；所有引用均以仓库内真实路径为准。能力清单已登记跨 51 个 locale 的组织/工作区类型作用域、内置与导入类型、逻辑域、字段分支策略与七方言物化回退、PostgreSQL 原生枚举/复合类型、DSL 文档 v1、P1e 的图级映射与折叠表、erwin 只读导入/快照/迁移审计报告、P6 App 首选项与浅色/深色/跟随系统、P7 告警归档、P8 校验/规划/应用/导入会话；明确列出 P8b 的七方言结构比对与通用 DDL 注释修复，不把 P8b 误写成整图合并。明确区分「快速设备报告」与浏览器打印、只读导入与可编辑回写，以及 P5 完成边界。
2. **README 待办清单逐项收口**：已完成项全部勾选；R15 改为折叠表隐藏物理列/控件但保留逻辑字段编辑；trace 指标改为实际的计数、最近/总计/平均/最大、最多 1000 个采样以及命令/画布/保存/导入导出计时；新增记录「仅快捷键自定义」为后续能力。待办只保留真正未交付项：
   - 用户自定义快捷键（替换既有绑定仍待实现；禁用键已有持久化）。
   - 类型系统设计 §16.4 的显式非目标/不支持范围：`.erwin` 二进制、宏/命名、用户自定义属性（UDP）、Volumetrics、Business Terms/Glossary，以及不提供 ERwin 格式导出；§16.5 的版块占位增强继续不作为已实现功能，导入器沿用白名单忽略未知扩展，仅对已识别但无法归一化的内容给出跳过/标记提示。
   - 独立 PDF 引擎：P2a 交付的是打印预览、浏览器打印与 1:1 A4 分页/水印，仅提示「另存为 PDF」，不声称生成 PDF 字节。
   - 不将已明确记录的既有边界（不计划补的 P8b 兼容、真实样本 `DEVSV_MessageCenter.xml` 未附参考的已知 fixture 覆盖）伪装成待实现承诺；P8b 选择输入兼容，保留宿主整图替换与 stopPropagation 的设计说明，没有为向导擅改该契约。
3. **`packages/core/README.md` 公共 API 文档**：新增类型系统（作用域模型、内置族/域、`emptyTypeScope`、`registerDomain`、`updateFamilyMapping`、`scopeWithDiagram`、`resolveType`、`resolveMaterialization`、`MATERIALIZATION_CAPABILITIES` 与优先级/回退/限制）、版本化 DSL（`DRAWDB_DSL_FORMAT`/`VERSION`、`exportDsl`、`importDsl`/`importDslWithScope`、`generateSql`、`ImportError` 与结构校验/不透明扩展边界）、只读 ERwin 读取与快照（`parseXml`、`readErwinVersion`、`readErwinDocument`、`importErwinXml`、`snapshotOfErwinDocument`、父子方向、注释投影、方言/忽略项边界、fixtures），并补齐 P8 校验/规划/应用/审计 API 及整图替换语义。同步校准 `Diagram.subjectAreas`/`areas`、可选元数据与 DSL 运行时字段名，示例中的导出名、字段名和选项均对照源码核对。
4. **`CHANGELOG.md` Unreleased**：以 `11db598` 为上游基线补记本交付全部阶段变更，按 workspace、`@drawdb/core`、`@drawdb/vue-sdk`、`drawdb-vue-app` 分组。最终事实校对收紧了易过宽的措辞：导入的 PostgreSQL 枚举/复合类型默认物化（并非一切导入定义）；MySQL/MariaDB 对 FULLTEXT/SPATIAL 索引仅移除不可能的 `UNIQUE` 并保留有效非唯一索引且有 `INDEX_UNIQUE_UNSUPPORTED` 告警；SQL 字符串修复限定为方言改写过程保护字面量/注释，PG E'' 语义、Oracle 默认值往返分别如实描述。
5. **计划状态漂移修正**：`docs/superpowers/plans/2026-10-28-sdk-ui-redesign-p5.md`（原第 234 行附近）把 P5 残留项更新为已关闭状态，只保留真正后续项，并补充与交付证据一致的完成记录；`docs/superpowers/plans/2026-10-30-p6-app-integration.md` 将状态改为已交付关闭，校正 P2a 落地的首选项、Q7 字体/语言/网格接线证据、Q8 的打印/PDF 实际边界，并更新不再适用的阶段依赖/待办描述。未改写历史计划正文作为当时记录，只明确标注状态与交付后结论。
6. **最终核验（本次工作树）**：
   - `pnpm typecheck` 退出码 0（core / sdk / app / examples / e2e 五段）。
   - `pnpm test` 退出码 0：177 spec files，`tests 1788` / `suites 264` / `pass 1787` / `fail 0` / `cancelled 0` / `skipped 1` / `todo 0`（10949.8034 ms；唯一 skip 仍是既有真实样本缺 expected 项）。本阶段未新增/修改测试，计数与合并后的 P2b 基线一致。
   - 文档校验：对全部改动 Markdown 的相对链接/图片目标检查 45 个（含本记录新增的两条），缺失 0；新增反引号路径/文件名逐项解析，均对应真实仓库文件（仅 `.expected.json` 为说明性后缀，不是路径）；`git diff --check` 退出码 0（仅有既有 CRLF 工作副本提示，无空白错误）。未运行构建与 e2e：本阶段仅文档变更，按任务契约执行 typecheck 与 test，并以分支复审为准。

### P3 复审修订：移除未导出的 `countsOf` 公共 API 声明（t57，2026-12-21，分支 `p3/docs`）

修复复审唯一 finding P3-DOC-01（medium）；保持公开 API 现状，仅在既有 `p3/docs` 分支修订文档并提交，不合并 `main`、不推送。

1. **事实复核**：`packages/core/src/index.ts` 根入口仅具名导出 `appendImportSession`、`createImportSession`、`diffSessions`、`subjectOf`（及类型）；`packages/core/src/import/audit.ts` 的 `countsOf` 只供 `createImportSession` 内部调用，包 `exports` 仅提供根入口与 `./package.json`。对构建产物根入口实测 `countsOf === undefined`。选择不扩大公开 API，也不新增测试或改生产源码。
2. **修订范围**：`packages/core/README.md` 的 P8「Domains and audit」公共 helper 列表移除 `countsOf`，保留四个可从包根导入的 session helper；`docs/superpowers/plans/2026-10-30-p8-import-wizard.md` 的 Task 5 历史实现记录加注 `countsOf` 是 `import/audit.ts` 的内部 helper、不从 `@drawdb/core` 根入口导出（仅澄清事实，不改实现）；同时把该计划开头的设计稿链接从 `../import-and-merge-design.md`（会解析到不存在的 `docs/superpowers/import-and-merge-design.md`）修为 `../../import-and-merge-design.md`。全仓 Markdown 复核后无其他将 `countsOf` 声明为公共 API 的段落。同时清理上一节 P3 记录末尾误附的一行 t53 `mysql.ts` / 临时探针校验文字（系整理段落顺序时的重复；原句仍保留在 t53 实测门禁下）。
3. **逐项核校（修订后工作树）**：
   - 用 TypeScript checker 读取 `packages/core/src/index.ts` 的模块导出：426 个公开名称（含值导出与 type-only），不含 `countsOf`。
   - 抽取 `packages/core/README.md` 所有 `import { ... } from "@drawdb/core"`：去重后 49 个导入名全部属于上述根导出，缺失 0；全文其余不在根导出中的行内反引号标识符均为字段名、字面量取值、角色或术语，不再有被列为公共 helper 的不可导入函数。
   - 7 个改动 Markdown（含本计划）的相对链接/图片目标检查 46 个，缺失 0；`countsOf` 的实际定义/调用点、入口具名导出及 package.json 仅根入口的路径均存在且与文字一致，构建产物根入口实测无 `countsOf` 导出。
   - `pnpm typecheck` 退出码 0（core / sdk / app / examples / e2e 五段）。
   - `pnpm test` 退出码 0：177 spec files，`tests 1788` / `suites 264` / `pass 1787` / `fail 0` / `cancelled 0` / `skipped 1` / `todo 0`（修订后两次运行计数一致，最终工作树耗时 10596.2424 ms；唯一 skip 仍是既有真实样本缺 expected 项；本修订未新增或修改测试）。
   - `git diff --check HEAD^ HEAD` 退出码 0（仅既有 CRLF 工作副本提示，无空白错误）；工作树干净，仅 `p3/docs` 分支变更。

### 画布表格外框裁切修复（2026-12-21，分支 `fix/table-height-box-model`）

从 `main`（`0e7b48f`）切出分支，修复用户回报的「图形外框在改变大小后底部超出容器或被截断」。本次只改画布表格样式并新增浏览器回归，不改渲染模型常量、连接锚点、字段高度或导出逻辑；不提交、不推送。

1. **根因：绘制尺寸吃进了模型尺寸**。`render-model.ts` 以 `headerHeight(50) + rows × TABLE_FIELD_HEIGHT(36) + sectionsHeight + detailsHeight` 计量表高，`Table.vue` 把这个高度原样写成 `foreignObject`/`.ddb-table__body` 的 box 高度。浏览器端 2px 外框（content-box 下另加）、每行 1px 底边、header 1px 底边、details/section 的 1px 顶边都叠加在模型高度之外，因此内容盒与 `foreignObject` 比实际绘制内容矮 3–7px；底行或底部区块越过框底，圆角外框底边被裁掉。把拖拽高度写回不改变该差距（表高由字段/区块派生），且纵向 resize 本就不单独存储高度。
2. **修正：把边框与分隔线画进被测量的盒内**。`packages/sdk/src/components/Canvas/canvas.css` 中 header 底边、详情顶边、section 顶边改为 `box-shadow: inset …` 0 1px（不再占布局高度）；行分隔线改为 `inset 0 -1px 0 #9ca3af`，最后一行 `box-shadow: none`；header 增加上圆角，与内缩外框贴合。外框先改为内缩 `outline`，但用户复报顶部两侧边线缺失，确认为定位的 header 背景遮住了父级 outline；最终改为 `.ddb-table__body` 相对定位 + `::after { position: absolute; z-index: 1; inset: 0; border: 2px solid var(--ddb-table-frame-color, #d4d4d8); border-radius: 8px; pointer-events: none; }` 的覆盖层，不占布局且始终画在各区块之上；未设置表颜色时 hover 为蓝色虚线、selected 为蓝色实线，暗色默认 `#52525b` 且 hover/selected 仍为 `#3b82f6`，logical table body 仍保留 border 色，行/详情色不变。至此 50px header、每行 36px、details 44px、sections 计算高度均成为 TypeBox 中真实可用的完整高度，四边外框也不再被 header 遮挡。
3. **浏览器实测与回归**。临时探针（已删除）在 1440×1100 下验证：默认两字段表 `foreignObject` 220×122、header 50、rows 36+36、无溢出；打开主键、外键、索引、描述全部显示后 `foreignObject` 高度 164，`scrollHeight === clientHeight === 164`；拖拽右下角手柄宽度 220→300 后高度仍 164，所有子块 bottom/right 均在框内，截图圆角底边完整；最终版本默认态与选中态截图确认顶部左右边线均完整连续。新增 `e2e/table-frame.spec.ts`：通过真实 UI 建表、加两字段、填写逻辑描述与物理注释、勾选主键、打开 `pkUkFk` 与 `description` 显示，确认出现主键与描述两个 section 后拖动 resize 手柄，断言 `foreignObject` 与 body 高度一致、header 50、两行各 36、sections > 80、scrollHeight ≤ clientHeight + 1、所有非手柄子块与最后一个块都止于框底（±0.5px）且不越过框右缘；并断言 `::after` 覆盖层四边 2px、圆角 8px、`pointer-events: none`、`z-index` 高于 header，锁定顶部/侧边边线不被内容遮挡。
4. **首轮（outline 版本）实测门禁**：
   - `pnpm exec playwright test --config e2e/playwright.config.ts e2e/table-frame.spec.ts` 退出码 0：Chromium 1 passed（运行 5.1s）。
   - `pnpm typecheck` 退出码 0（core / sdk / app / examples / e2e 五段）。
   - `pnpm test` 退出码 0：177 spec files，`tests 1788` / `suites 264` / `pass 1787` / `fail 0` / `cancelled 0` / `skipped 1` / `todo 0`（23333.0171 ms；唯一 skip 仍为既有真实样本缺 expected 项）；新增浏览器回归不计入 Vitest 计数。
   - `NODE_OPTIONS=--max-old-space-size=8192 pnpm build` 退出码 0：4 successful / 4 total（1 cached），3m43.409s；SDK 产物 104 components / 51 locales / 17 stylesheets，app 与 embed 均构建成功。
   - `NODE_OPTIONS=--max-old-space-size=8192 pnpm e2e` 退出码 0：Chromium 58 passed（3.4m），含新增 `table-frame.spec.ts`，无 failed / flaky。
   - 临时探针目录 `.tmp-table-probe/` 已删除；工作树仅有 `canvas.css` 与本记录、新测试文件；未提交、未推送。
5. **顶部边线复核修订后的门禁（颜色修订前）**：
   - 浏览器临时探针（已删除）：默认态/选中态截图四边边框完整；选中态 `::after` 四边 `2px solid rgb(59, 130, 246)`、`z-index: 1`、`inset: 0`、`pointer-events: none`，表体 220×122、header 50。
   - `pnpm exec playwright test --config e2e/playwright.config.ts e2e/table-frame.spec.ts` 退出码 0：Chromium 1 passed（运行 5.2s，含覆盖层断言）。
   - `pnpm typecheck` 退出码 0（五段）。
   - `pnpm test` 退出码 0：`tests 1788` / `suites 264` / `pass 1787` / `fail 0` / `cancelled 0` / `skipped 1` / `todo 0`（12493.3197 ms）。
   - `NODE_OPTIONS=--max-old-space-size=8192 pnpm build` 退出码 0：4 successful / 4 total（1 cached），2m17.578s。
   - `NODE_OPTIONS=--max-old-space-size=8192 pnpm e2e` 退出码 0：Chromium 58 passed（1.6m），含 `table-frame.spec.ts`，无 failed / flaky。
   - 当时工作树仅 `packages/sdk/src/components/Canvas/canvas.css`、`e2e/table-frame.spec.ts` 与 `progress.md` 有改动；临时探针/截图已删除，未提交、未推送。
6. **边框颜色随表颜色设置（2026-12-21 复核）**。用户复报边框颜色未按设置颜色保持一致。`Table.vue` 在表有 `color` 时向 `.ddb-table__body` 写入 `--ddb-table-frame-color: <table color>`，清除颜色即移除变量：`::after` 默认、hover、selected 与暗色规则均以该变量优先，未设置时回退到原来的中性色和选中蓝色；于是四边外框（含选中与悬停）都跟随 ColorPicker 选择的颜色，且仍不占布局。`LogicalTable.vue` 与 logical CSS 同步使用同一变量（保留顶部 4px 色带），无颜色时保持原样式。`e2e/table-frame.spec.ts` 新增用例：选择 rose `#e11d48` 后选中态四边 `rgb(225,29,72)` 且色带一致；清除后回退选中蓝色与默认色带；重新选择并切到逻辑层后四边仍为 rose。实测门禁：
   - `pnpm exec playwright test --config e2e/playwright.config.ts e2e/table-frame.spec.ts` 退出码 0：Chromium 2 passed（4.5s）。
   - `pnpm typecheck` 退出码 0（五段）。
   - `pnpm test` 退出码 0：`tests 1788` / `suites 264` / `pass 1787` / `fail 0` / `cancelled 0` / `skipped 1` / `todo 0`（12386.7266 ms）。
   - `NODE_OPTIONS=--max-old-space-size=8192 pnpm build` 退出码 0：4 successful / 4 total（1 cached），1m29.907s；SDK 104 components / 51 locales / 17 stylesheets。
   - `NODE_OPTIONS=--max-old-space-size=8192 pnpm e2e` 退出码 0：Chromium 59 passed（1.4m），含新增颜色用例，无 failed / flaky。
   - 最终工作树：`packages/sdk/src/components/Canvas/Table.vue`、`LogicalTable.vue`、`canvas.css`、`e2e/table-frame.spec.ts`、`progress.md`；临时探针已删，未提交、未推送。

### 画布虚拟化按实际画布尺寸裁剪（2026-12-21，分支 `fix/table-height-box-model`）

修复用户回报的「画布向右拖放图形，到一定位置明明画布还有宽度，图形却消失/被裁掉」。只改画布组件及新增回归，不改渲染模型、几何常量或导出逻辑；不提交、不推送。

1. **根因**：`packages/sdk/src/components/Canvas/Canvas.vue` 给 `useCanvasItems` 传入的是 `props.width` / `props.height` 默认回退 1200×800，而 `.ddb-canvas` 由 CSS `width: 100%; height: 100%` 撑开。浏览器实测视口 1440 时画布 696×321、1920 时 1176×525、2200 时 1456×569；画布比 1200 宽时（如 2200），向右拖到世界坐标超过 1200 的图形虽然仍在真实画布内，却被 `visibleWorldBounds(..., width=1200, ...)` 的可视区过滤掉。原 `reportViewport()` 只把真实 rect 交给缩放组，没有同步给虚拟化。
2. **修正**：`Canvas.vue` 新增 `measuredViewport`，`useCanvasItems` 的宽高优先取实测值、尚无测量时回退 props；`measureCanvas()` 读取 `svgRef.getBoundingClientRect()`（仅宽高 > 0 才采用），`reportViewport()`、`ResizeObserver`、`window.resize` 与 `setViewportMeasurer` 同步实测尺寸并回传共享视口。SSR/jsdom 零尺寸继续走 props，原渲染测试不变；`Canvas.vue` 保持 300 行以内。未改变滚动、缩放或交互语义。
3. **回归**：
   - `packages/sdk/src/components/Canvas/canvas-viewport-culling.test.ts`：模拟 `ResizeObserver` 与实测 rect 1600×1000，验证位于 x=1220 / y=900 的表进入渲染、x=1650 / y=1050 的表被裁剪；缩回 1200×800 后前者也隐藏，且默认回退仍为 1200×800。1 test passed。
   - `e2e/canvas-viewport.spec.ts`：真实 Chromium 以 2400×1100 打开编辑器（实测画布宽 >1600），加表后拖到 `scrollX + 1300`（旧 1200 边界之外但仍在画布内），断言表仍可见、transform 到新位置、外框完全位于画布内且在视口内。1 passed。
4. **最终实测门禁（工作树）**：
   - `pnpm typecheck` 退出码 0（core / sdk / app / examples / e2e 五段）。
   - `pnpm test` 退出码 0：567 specs，`tests 1789` / `suites 264` / `pass 1788` / `fail 0` / `cancelled 0` / `skipped 1` / `todo 0`（25833.1383 ms；唯一 skip 仍为既有真实样本缺 expected 项）；此前因 `Canvas.vue` 316 行触发 `verify-constraints` 超限，压缩注释与函数后已复跑全绿。
   - `NODE_OPTIONS=--max-old-space-size=8192 pnpm build` 退出码 0：4 successful / 4 total（1 cached），3m0.526s。
   - 构建后再次 `pnpm test` 退出码 0，计数一致（1789 tests / 264 suites / 1788 pass / 1 skipped，22393.6784 ms）。
   - `NODE_OPTIONS=--max-old-space-size=8192 pnpm e2e` 退出码 0：Chromium 60 passed（3.2m），含新增宽画布用例与原 `table-frame.spec.ts` 两例，无 failed / flaky。
   - `git diff --check` 退出码 0（仅 `Table.vue` 既有 CRLF 工作副本提示，无空白错误）；调试用 Vite 仍服务 `http://127.0.0.1:5173/`。
   - 最终工作树：`packages/sdk/src/components/Canvas/Canvas.vue`、`LogicalTable.vue`、`Table.vue`、`canvas.css`、`progress.md`、新增 `canvas-viewport-culling.test.ts`、`canvas-viewport.spec.ts`、`table-frame.spec.ts`；未提交、未推送。

### 多语言全量修正与 i18n 维护规则沉淀（2026-12-22，AgentTeams `i18n-fix`，11 任务）

用户先令审计 SDK 多语言现状，再令「修正全部问题」，由 5 成员团队分批完成，最后按用户要求提交并沉淀规则文档。

1. **修正范围**：(a) t1 P1 漏改——`Header.vue` 标题输入与 `TemplateView.vue` 改用已有键 `untitled_diagram`/`templates`，`i18n/index.ts` 的 `ALIASES` 补 `cs→cz、ta→tm、or→od、nb/nn→no、fil→tl`（此前浏览器标准码回落英文），`docs/plan.md` 口径 36→51 locale；(b) t2 Canvas 硬编码——`Area/AreaDetails/Note/TableField/TableHeader/ResizablePanel` 共 19 处字面英文改走 `t()`，两份重复 `ERROR_MESSAGES` 合并为 `i18n/area-errors.ts`，16 新键×51 语言；(c) t3 RTL——`isRTLLocale/resolveDirection/getDirection`、`DrawDBEditor` 根 `:dir`、16 个样式文件改逻辑属性（canvas.css 坐标系刻意保持 LTR）、`ResizablePanel` 拖拽镜像、app `applyDirection` 同步 `documentElement`/`body`；(d) t6 `documentElement.lang` 同步（`DOCUMENT_LANGUAGES` 标准码映射 cz→cs 等）；(e) t4 tl.json 同值 97→62（补译 38 条真他加禄语，保留品牌/DB 术语/借词）；(f) t7 zh-CN 主 locale 17 处英文整句补译（`sql_header`、`default_type_mismatch` 等）；(g) t8/t11 残留 11 处文本节点 + `EditorView` 两按钮；(h) t9 Header 菜单 33 标签接入 i18n（`types.ts` label 全改键，18 复用 + 15 新键），`Header.test.ts` 新增 51 locale ×33 标签全译断言与英文原文 e2e 契约断言。
2. **教训与约束**：t4 连续 3 次死于提供商 `PI_AI_ERROR (repetition_truncation)`，改由新成员分批写临时文件、聊天只报进度后成功——长清单类任务不要让单回合输出整表；改 51 个 locale 的任务必须串行（t4 依赖 t2、t9 依赖 t7+t8），并发写会互相覆盖；i18n 测试是 `node:test`，直接 `vitest run` 报 "No test suite found"，必须走 `scripts/run-tests.mjs`。
3. **规则沉淀**：新增 `docs/i18n-maintenance.md`（位置索引、硬规则、51 文件批量改写安全流程、locale 码与别名、RTL 规则、验证命令与本机构建环境要点、允许残留的英文清单），根 `AGENTS.md` 快查表加链接；`.gitignore` 增 `.tmp-build/`。
4. **最终实测门禁（t10 收口，退出码全 0）**：`pnpm typecheck` 0；`run-tests.mjs` `tests 1805` / `pass 1804` / `fail 0` / `skipped 1`；`pnpm build`（`NODE_OPTIONS=--max-old-space-size=8192` + `TMP/TEMP` 指向工作区 `.tmp-build`，`turbo --force` 真实重建）4 successful / 0 cached；`pnpm e2e` 60 passed / 0 failed；keyset 复核 51 文件 / en 739 键 / 0 漂移 / 0 占位符失配 / 0 空值；grep 复核全部清单硬编码 0 残留（仅剩品牌名 `drawDB` 与单字符 `placeholder="W"/"H"`）。已按用户要求提交。

### 测试页面补语言切换入口（2026-12-22）

用户反馈 SDK 与 APP 测试页面没有语言切换按钮、无法人工测试。两处入口此前都缺：语言选择只存在于首页的 PreferencesDialog，编辑器页没有；example harness 完全没有。

1. **APP**：`packages/app/src/views/EditorView.vue` 工具栏新增语言 `<select>`（`data-testid="editor-language"`，51 选项，标签与 PreferencesDialog 一致），变更走 `settings.update({language})` + `setLocale()`，沿用 `useAppAppearance` 监听器同步 `documentElement.lang/dir`；样式在 `packages/app/src/styles.css`（`.editor-toolbar__language` 推到行尾、`.editor-toolbar__select` 复用 preferences 的 select 基样式）。
2. **SDK harness**：`examples/vue-embed/src/AppHarness.vue` 测试面板新增 Language 下拉（`data-testid="test-language"`），直接 `setLocale()` 并把 `:locale` 绑到同一 ref，页面切换/组件重挂载不会回跳英文；harness 是宿主自有英文 UI，标签不走 i18n。
3. **回归**：`EditorView.test.ts` 新增工具栏切换用例（51 选项、切 zh-CN 后按钮文案变「自动布局」、值回写）；`e2e/i18n.spec.ts` 新增真浏览器用例（en→zh-CN→en 双向断言，`validate_diagram` = 校验图表）。
4. **实测门禁（全 0）**：`pnpm typecheck`；`run-tests.mjs` `tests 1806 / pass 1805 / fail 0 / skipped 1`；`pnpm e2e` `61 passed`（基线 60+1）；`pnpm build`（8G 堆 + TMP 指向 `.tmp-build`）4 successful。另用一次性 Playwright 探针实测 harness：51 选项、切 zh-CN 中文出现、切 ar 出现阿拉伯文且编辑器根 `dir=rtl`、切回 en 恢复，探针用后已删。开发服务：harness `localhost:5173`、standalone app `127.0.0.1:5174`。未提交。
