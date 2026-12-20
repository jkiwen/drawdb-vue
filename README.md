# drawDB for Vue

A Vue 3 + TypeScript rewrite of [drawDB](https://github.com/drawdb-io/drawdb), split
into a framework independent core, an embeddable SDK and a standalone application.

```
sdk-workspace
├── packages
│   ├── core        @drawdb/core        the data model, the SQL and DBML, the commands
│   ├── sdk         @drawdb/vue-sdk     the Vue components, the stores, the composables
│   └── app         drawdb-vue-app      the standalone editor
├── e2e            the Playwright specifications
├── scripts        the build and the test helpers
└── docs           the specification, the plan and the reports of the tasks
```

## The packages

| Package | Description |
| --- | --- |
| [`@drawdb/core`](packages/core/README.md) | the data model, the commands, the SQL and DBML readers and writers, the storage adapters, the metadata registry and the plugin system. No dependency on Vue. |
| [`@drawdb/vue-sdk`](packages/sdk/README.md) | the `DrawDBEditor` component, the Pinia stores and the composables that a host application embeds. |
| [`drawdb-vue-app`](packages/app/README.md) | the standalone editor with the list of the diagrams, the templates and the routing. |

## The quick start

```bash
pnpm install --ignore-scripts
pnpm --filter drawdb-vue-app dev
```

The editor is embedded into an own application with one component:

```vue
<script setup lang="ts">
import { DrawDBEditor } from "@drawdb/vue-sdk";
</script>

<template>
  <DrawDBEditor database="postgres" auto-save />
</template>
```

## What the SDK offers

- an ERD canvas with the tables, the relationships, the notes, the areas, the views and
  the enums of a diagram, a physical and a logical view and the virtualization of a
  large diagram
- the import and the export of SQL for MySQL, PostgreSQL, SQLite, MariaDB, MS SQL,
  Oracle and a generic dialect
- the import and the export of DBML
- the import of erwin XML Standard Files and a read-only drift comparison against
  SQL DDL or DBX table descriptions
- the undo and the redo of every change
- the custom properties of the entities (the metadata) and a plugin system with the
  extension points `toolbar`, `context-menu`, `panel`, `dialog`, `command`, `field-type`
  and `export-format`
- the local storage in the IndexedDB of the browser and a controlled mode for a host
  application that keeps the diagrams itself
- the 51 locales of the original drawDB

## The capabilities of 0.2.0

The second version closes the gap with the React application of drawDB:

- **the quality validation** — `validateDiagram` reports structured issues (a code,
  a severity and the parameters of the message) for the tables, the fields, the
  indices, the constraints, the types, the enums, the views and the relationships;
  the side panel has an issues panel that lists them and selects the entity of one
- **the automatic layout and the relationship inference** — `autoArrange` places the
  tables with dagre, `inferRelationships` proposes the relationships that are missing
  between the foreign keys; both are undoable as one step
- **the diagram as JSON** — `exportDiagramJson` and `importDiagramJson`, including
  the legacy `.ddb` shape of the React application and the diagnostics of a rejected
  file; the application imports and exports a file from its own toolbar
- **the canvas edited in place** — the relationships are drawn between two field
  handles, the fields are reordered by dragging, the tables are locked, the areas
  are selected, resized and dragged with the tables that sit in them, the viewport
  is zoomed and the minimap jumps the canvas around
- **the full side panel** — every editor of the React application: the views, the
  types, the enums, the custom types, the SQL header and the issues
- **the dialogs** — the SQL preview (SQL or DBML, copy to the clipboard), the import
  (SQL, DBML and JSON, with a confirmation before the diagram is replaced), the image
  export (a scale, a background colour, a PNG download) and the automatic
  relationships; plus the fullscreen mode
- **erwin model comparison** — the File menu opens a read-only dialog that reads an
  erwin 7 XML Standard File (with a limited ERwin 5 name fallback), compares it with
  SQL DDL for the current dialect or a DBX describe-table snapshot, and formats the
  drift report without modifying the diagram; the real sample and nine authored
  scenarios live in `fixtures/erwin/`

The API of these capabilities, in one place:

```ts
import {
  validateDiagram,        // core: the issues of a diagram
  autoArrange,            // core: the positions of the tables
  inferRelationships,     // core: the missing relationships
  exportDiagramJson,      // core: the diagram as JSON
  importDiagramJson,      // core: a diagram from JSON, throws ImportError
} from "@drawdb/core";

import { exportPng } from "@drawdb/vue-sdk";  // an element as a PNG data url
```

## 待办清单（2026-12-20 核查）

> 依据：源码、`docs/superpowers/plans/`、`docs/superpowers/specs/2026-10-26-erwin-type-system-design.md` 与本地门禁实测。
> 已交付项（原 20 个计划任务、P2' 索引/约束、P6 DSM、P7 erwin 导入、P8 导入向导、P5 第二轮大部分）不重复列出。

核查时的门禁实测：

- `pnpm typecheck`：通过（core / SDK / app / example / e2e 五段）。
- `pnpm run build:packages`：通过（`@drawdb/core` + `@drawdb/vue-sdk`）。
- `node --experimental-strip-types scripts/run-tests.mjs packages/core`：60 个 spec，569 pass / 1 skipped / 0 fail。
- `pnpm test` 全量：**失败**，见 P0 第 1 条；另外 `scripts` 批次 32/34 pass（2 例同因失败）。源文件行数约束测试通过。

### P0 — 先恢复测试门禁

- [ ] **修复测试运行器对 `naive-ui` 的解析**：Node 22.23.0 下 `pnpm test` 在加载 `packages/sdk/src/components/Canvas/ContextMenu.vue` 时抛出 `SyntaxError: The requested module 'naive-ui' does not provide an export named 'NDropdown'`，154 个 spec 只跑完 core 的 60 个；`scripts/verify-artifacts.test.ts` 的「built SDK exposes/renders the editor」两例同因失败。`scripts/naive-ui-mock.mjs` 已存在，但 `scripts/ts-resolver.mjs` / `scripts/run-tests.mjs` 未把 `naive-ui` 指到 mock；mock 也缺 `DrawDBEditor.vue` 使用的 `darkTheme` / `lightTheme`。修好后重跑全量，并把通过数写回 `progress.md`。
- [ ] 复跑 `pnpm e2e`（55 例）并记录结果；本次未验证。

### P1 — 类型系统与导出器收口（erwin 类型系统 spec §8 / §9）

- [x] **§8 物化/内联策略落地（已交付，2026-12-20，分支 `p1a/type-materialization`）**：`inline` 为默认、`materialize` 为选配，`Enum` / `CustomType` / `LogicalDomain` 携带策略与来源标记；PostgreSQL 导入的枚举和复合类型带 `{ origin: "imported", dialect: "postgres" }` 并默认保留原生存储，显式 `materialization: "inline"` 可覆盖。能力矩阵仅 PostgreSQL 支持物化，其余目标方言对 `materialize` 自动回落 `inline`，同时在 lint 产出 `MATERIALIZATION_UNSUPPORTED`（枚举、复合类型、域各一条）并在列注释标明 fallback。七个 SQL 导出器统一走 `export/declared-types.ts`：域按 `logical.attributes[].fieldId → domainId` 解析并内联为标量，枚举内联为方言标量/约束（MySQL、MariaDB 用列内 `ENUM`），复合类型内联为结构标量（JSONB / JSON / TEXT / NVARCHAR(MAX) / CLOB）并在痕迹中保留原字段布局；复合字段的嵌套枚举/类型引用与 `VARCHAR(n)`、`NUMERIC(p,s)` 等类型参数在导入、物化与内联痕迹中保真，未引用的定义也输出目录注释，不再静默丢弃。PostgreSQL 显式物化输出原生 `CREATE DOMAIN` / `CREATE TYPE` 与引用（含数组与嵌套字段处理），复合类型按依赖拓扑排序，循环依赖以带路径的错误明确拒绝；MySQL/MariaDB 的枚举、默认值与注释按方言转义反斜杠、单引号与换行。既有 grandfathered 行为按 spec §8 的裁决切换为策略驱动。§9 的其余渲染收拢仍未完成。
- [ ] **§9 第二步：方言 SQL 适配层**：把约束 / 自增 / 注释 / 引号 / 索引渲染从 7 个导出器的重复实现收拢。`Index` 模型已有 `type` / `where` / `include` 与按字段 id 的 `columns[].order`（`packages/core/src/models/keys.ts:16-49`），但导出器目前只用 `order`（`packages/core/src/export/shared.ts:138`），未渲染索引类型、部分索引、包含列，也没有「不支持则降级并提示」。
- [x] **§9 第三步 / P8 DSL（已交付，2026-12-20，分支 `p1c/export-dsl`）**：core 新增 `packages/core/src/dsl/`，公开 `exportDsl` / `importDsl` / `importDslWithScope` / `generateSql`。`exportDsl` 将图与生效的三层类型作用域导出为带版本号（`drawdb-dsl` v1）的纯 JSON 文档，分别保留逻辑/物理层、表与字段、关系与复合外键、键约束与索引、族/域/复合类型（含策略、来源、`parentId`）、集合项、文档信息与导入历史；areas 优先取运行时 `diagram.areas`，仅在缺失时回退 `subjectAreas`。JSON 文本/对象可反向导入，外层作用域由 `importDslWithScope` 显式携带；导入前递归校验已知字段与嵌套结构（含类型、枚举取值、有限数字、JSON 安全 metadata 与循环引用），结构或版本不合法抛出带稳定错误码与具体路径的 `ImportError`，逻辑/物理配对失败亦拒绝而非产生半成品。未知额外属性仍被忽略，跨引用完整性、唯一性与语义一致性不在结构校验范围内。`generateSql` 消费文档并产出七方言 SQL 与既有结构化诊断；`renderSql` / `exportSQL` / 各 `to*` 经 `exportDsl` 与受信任的内部水合使用同一物理渲染器，保留正文/头部/诊断及七个方言既有导出兼容，并对旧 `Diagram` 的运行时索引类型做内部规范化/回落告警而不放宽公开 DSL 的严格输入校验。详见 [`docs/export-dsl.md`](docs/export-dsl.md)。本项只交付 core 程序接口，不含 SDK/App DSL UI。
- [x] **类型作用域的图级层（已交付，2026-12-20，分支 `p1e/type-scope`）**：`Diagram` 新增可选的文档自有 `typeOverrides.families`，`diagramScopeOf` / `scopeWithDiagram` 将它和 `diagram.domains` 一起作为最内层图级作用域读取，解析时图覆盖优先于 workspace、application 与内置映射。DSM 通过作用域切换编辑并展示 application / workspace / diagram 三层：每格映射显示来源（Built-in / Application / Workspace / Diagram）并只允许清除当前层自有覆盖；域页签按所选层展示继承域、来源与当前层可删除项，清除仅作用于所选层，内层仍可继续继承或覆盖。application / workspace 继续保存在 `drawdb:type-scope`，图级数据只随文档保存并接入 `UpdateDiagramCommand` 的撤销/重做；DSL 导出/导入、Diagram JSON 导出/导入与 `setDiagram` 换图保留或清理该字段（Diagram JSON 的 `typeOverrides` 严格校验，缺省该字段的旧文档保持兼容）。新增文案写入全部 51 个 locale。

### P1 — 编辑器 UI 遗留（P5 计划「第二轮补齐后的剩余缺口」）

- [ ] R15 整表折叠物理列（EditPanel 成对字段表，默认展开、用户可整表折叠）。
- [ ] 字段级独立详情面板（当前仅行高亮定位）。
- [ ] 底部面板 max 态高度上限取 50% 视口（现为固定 `PANEL_BOTTOM_MAX_HEIGHT`，见 `packages/sdk/src/components/BottomPanel/use-bottom-panel.ts`）。
- [ ] Trace 页签真实性能计数（当前仍是 `PlaceholderTab`，`packages/sdk/src/components/BottomPanel/BottomPanel.vue:190`）。
- [ ] Log 页签记录导入 / 导出 / 保存等事件（当前只镜像 undo 栈，`packages/sdk/src/components/BottomPanel/LogTab.vue`）。
- [ ] Q4 侧栏 36px 窄栏 + 类别图标浮层。

### P2 — App 首选项与打印（P6 计划遗留）

- [x] **首选项补全（已交付，2026-12-20，分支 `p2a/preferences-print`）**：设置存储新增受校验的网格（4–100，非整/非法回退默认），语言切换即时生效并持久化；自动保存间隔统一为 500–60000 ms 的整毫秒值，非法或越界值回退 5000 ms、不持久化且不启动高频定时器，首页空标题使用当前语言翻译；应用级外观组合式把主题（含跟随系统）、字号、语言同步到根节点与 SDK locale，画布网格 / 吸附直接消费持久化设置，编辑器新建图采用默认数据库并实时应用自动保存开关与间隔；快捷键面板只读展示编辑器实际注册的绑定（快捷键自定义仍留待后续）。新增文案写入全部 51 个 locale。详见 `progress.md`。
- [x] **打印保真与 PDF 导出（已交付，2026-12-20，分支 `p2a/preferences-print`）**：`PrintPreviewDialog` 支持按阅读顺序分页与画布 1:1 物理尺寸分页两种版式，画布版按 A4 可打印区域裁切跨页表格并保留线框；折叠表在两种版式中都只打印表头、不泄漏隐藏字段或溢出；可选水印（去空、最多 120 字符）按页重复；Print 与 Export PDF 都走浏览器打印 / 另存为 PDF 并提供离线提示。打印设置持久化在 SDK settings，默认版式保持原有阅读顺序。详见 `progress.md`。

### P2 — erwin 导入、样本与比对

- [x] **漂移比对接入产品（已交付，2026-12-21，分支 `p2b/erwin-compare`）**：`File → Compare erwin with database` 打开只读对话框，可载入 XML 文件或粘贴 erwin XML，对照当前方言的 SQL DDL 或 DBX `describe` 表描述；比较经 SDK 的 `compareErwinAndDatabase` 调用既有 core 快照 API，报告以可复制的 Markdown 显示，不会修改图。DDL 快照从真实关系归一化外键（含复合键的方向与列映射），SQL 导入器补齐七方言的导出类型保留、Oracle 引用标识符与 `ALTER TABLE ... FOREIGN KEY`、空表以及 Generic `COMMENT ON` 的自导入；受支持类型、表/列注释（含单引号与连续单引号、LF 换行、反斜线 / Windows 路径与 Unicode；MSSQL / Oracle / Generic 将 CRLF 归一为 LF）及声明的主键/唯一键/外键名称可导出再导入。SQLite 注释采用可逆转义，对非空白注释额外保留 CRLF、首尾空格/制表符、尾随空白、`*/` 与 `/*` 等块注释分隔符文本：原始重导对象与 SQLite 图的 `snapshotOfDiagram` 均逐字节保留，SQLite DDL 自比较不再丢失这些空白；其它方言图快照及 erwin 文档快照仍会 trim 注释外侧空白，比较也不会把注释空白误报为结构漂移；Generic 的 `COMMENT ON` 列值只解码一次，连续反斜线不再塌缩。仅含空白的注释保持既有的省略/描述回退语义（回退描述仍归一化）。相关往返与快照/自比较测试直接断言这些元数据而非仅比较漂移。错误有稳定的空输入 / XML / 数据库快照 / 表名提示；结果随输入或模式变化清除。菜单与对话框文案本地化到全部 51 个 locale，打开时焦点移入对话框、未点击内部也可 Escape 关闭并回到触发按钮。`packages/core/README.md`、CHANGELOG 与本 README 已同步 API 和用法，详见 `progress.md`。
- [x] **补齐场景 fixtures（已交付，2026-12-21，分支 `p2b/erwin-compare`）**：保留真实样本 `DEVSV_MessageCenter.xml`，新增九个 ERWin 5/7 手工场景及其 `.expected.json`（baseline / domains / keys / types / unsupported / unknown / asymmetric / legacy / large）；`erwin-fixtures.test.ts` 逐份读取并深度断言全部九份期望的版本、报告、表名与规范化 schema 快照（含 baseline `sales_orders` 的物理注释），真实样本与既有回归不变。详见 `fixtures/erwin/README.md`。
- [x] spec §16.4 的明确不支持 / 暂不做项已按实现同步：二进制 `.erwin` 仅不做解析；UDP、Volumetrics、Business Terms / Glossary 不建模且原始内容不进入图；导出回 erwin 不在本期，产品入口保持只读；真实样本与限制见该表。
- [ ] P8b（低优先）：`importSql(sql)` 仍直接替换整图、不走向导（有意保留兼容，见 `docs/import-and-merge-design.md` §9.3）；宿主拖拽需自行 `stopPropagation`，目前只有文档示例。

### P3 — 文档同步

- [ ] README 文档索引仍停在 task-35 / 0.2.0：未列 `docs/superpowers/plans/*`（type-system、P5–P8）、`docs/import-and-merge-design.md`、`docs/erwin-analysis.md`、`docs/superpowers/specs/2026-10-26-erwin-type-system-design.md`；能力清单未覆盖类型系统、erwin 导入与 P6–P8。
- [ ] `packages/core/README.md` 已由 P2b（2026-12-21）补上 erwin 解析、快照与 compare API，但类型系统 API 说明仍待补；`CHANGELOG.md` 的 Unreleased 已记录 erwin / compare，类型系统条目仍待同步；README 的整体文档索引仍未收拢。
- [ ] 历史计划状态漂移：`docs/superpowers/plans/2026-10-28-sdk-ui-redesign-p5.md:234` 仍把「P6 的 DSM 与首选项」整体列为未做（DSM 已交付，仅图级层与首选项子项缺）；P6 计划标「已交付」但 Task 3 有缺项，建议统一标注。

## The development

| Command | Description |
| --- | --- |
| `pnpm dev` | starts the development server of the application |
| `pnpm build` | builds every package |
| `pnpm build:packages` | builds the distribution of the core and of the SDK |
| `pnpm test` | runs the specifications of the workspace in a single process |
| `pnpm test:all` | builds the two packages and runs the specifications |
| `pnpm typecheck` | checks the types of the core, of the SDK, of the application, of the example and of the e2e specifications |
| `pnpm e2e` | runs the Playwright specifications (a browser is needed) |
| `pnpm --filter @drawdb/core build` | builds the distribution of the core |
| `pnpm --filter @drawdb/vue-sdk build` | builds the distribution of the SDK |

The specifications of the workspace run with the test runner of Node
(`scripts/run-tests.mjs`), because the sandboxed Windows environment blocks the child
processes that vitest and `node --test` spawn. The specification of the artifacts
(`scripts/verify-artifacts.test.ts`) needs the distribution of the packages, so
`pnpm test` has to follow `pnpm build:packages` (`pnpm test:all` does both).

## The release

The development stage does not publish to npm. The packages are packed locally
and can be installed from the tarball:

| Command | Description |
| --- | --- |
| `pnpm run pack:packages` | packs the two packages into `.release/*.tgz` |
| `npm install ../.release/drawdb-core-0.2.0.tgz` | installs the core from the tarball |

The tag `v0.2.0` triggers `.github/workflows/release.yml`, which checks the
workspace, builds the packages, runs the tests and uploads the tarballs as an
artifact of the workflow. The publication to npm is added back when the packages
are ready for the registry. The changes of every version are written in
[CHANGELOG.md](CHANGELOG.md).

## The documentation

| Document | Description |
| --- | --- |
| [docs/spec.md](docs/spec.md) | the specification of the SDK |
| [docs/plan.md](docs/plan.md) | the plan with the 20 tasks of the implementation |
| [docs/task-N-report.md](docs) | the report of every task |
| [docs/task-33-report.md](docs/task-33-report.md) | the menu of the editor, the dialogs it opens and the end to end tests that drive it |
| [docs/task-34-report.md](docs/task-34-report.md) | the areas of the canvas: the fold, the lock, the details panel, the rule of the membership and the five defects of the user |
| [docs/visual-parity-report.md](docs/visual-parity-report.md) | the alignment of the canvas with the React reference (the styles, the marks of the fields, the colours of the types) |
| [docs/ui-ux-optimization-report.md](docs/ui-ux-optimization-report.md) | the design system of the operation areas (the header, the toolbar, the side panel) and the comparison with the state before it |
| [docs/area-interactions-report.md](docs/area-interactions-report.md) | the areas of the canvas: the selection, the resize, the drag, the fold, the lock, the details panel and the rule that says what an area holds |
| [docs/canvas-bugfix-report.md](docs/canvas-bugfix-report.md) | the defects of the canvas that were fixed: the lock of a table, the type of a field, the edit of a field and the note that was a picture |
| [docs/canvas-details-report.md](docs/canvas-details-report.md) | the details of a table: the button that opens them, the style they share with the canvas and the size the table grows to fit them |
| [docs/note-locking-report.md](docs/note-locking-report.md) | the lock of a note: the button on the canvas and the lock that a note keeps until it is unlocked again |
| [docs/relationship-creation-report.md](docs/relationship-creation-report.md) | the creation of a relationship: the link that is dragged on the canvas, the dialog that asks for its ends and the route it takes on the canvas |
| [docs/drag-follow-report.md](docs/drag-follow-report.md) | the drag that follows the pointer and the end of the drag that lands on the grid |
| [progress.md](progress.md) | the ledger with the state of the work and the decisions |
| [CHANGELOG.md](CHANGELOG.md) | the changes of every version |
| [examples/vue-embed](examples/vue-embed) | the harness that embeds the editor and the application, with the three regions of a test labelled |

## The license

The project follows the license of the original drawDB.
