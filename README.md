# drawDB for Vue

A Vue 3 + TypeScript rewrite of [drawDB](https://github.com/drawdb-io/drawdb), split
into a framework independent core, an embeddable SDK and a standalone application.

```
sdk-workspace
├── packages
│   ├── core        @drawdb/core        the data model, the types, the SQL/DBML/DSL and erwin I/O, the commands
│   ├── sdk         @drawdb/vue-sdk     the Vue components, the stores, the composables, the preferences and printing
│   └── app         drawdb-vue-app      the standalone editor and its type-system and preference screens
├── e2e            the Playwright specifications
├── scripts        the build and the test helpers
└── docs           the specification, the plan and the reports of the tasks
```

## The packages

| Package | Description |
| --- | --- |
| [`@drawdb/core`](packages/core/README.md) | the data model, the commands, the seven-dialect SQL and DBML readers and writers, the type-system resolver and type materialization, the versioned DSL, the erwin XML importer and read-only schema comparison, SQL import planning and merge, the storage adapters, the metadata registry and the plugin system. No dependency on Vue. |
| [`@drawdb/vue-sdk`](packages/sdk/README.md) | the `DrawDBEditor` component, the Pinia stores and the composables that a host application embeds, including the DSM, the import wizard, the preferences and the print preview. |
| [`drawdb-vue-app`](packages/app/README.md) | the standalone editor with the list of the diagrams, the templates, the routing, the type-system page, the preferences dialog and the print/PDF entry points. |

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
- a three-layer logical type system (application, workspace and diagram) with
  eleven builtin families, seven dialect mappings, domain resolution and
  policy-driven inline/native materialization, managed from the SDK/App DSM
- a versioned JSON DSL (`exportDsl`, `importDsl`, `importDslWithScope`,
  `generateSql`) with strict structural validation and seven dialect generators
- the import wizard with validation reports, target selection, domain-conflict
  decisions, an undoable merge and an import audit archived on the diagram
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

### Delivered after 0.2.0 (Unreleased)

- **Type system and materialization (P1a)** — eleven builtin logical families map
  to the seven SQL dialects. `resolveType` follows attribute > domain > family
  default > mapping-carried parameter priority. `inline` is the default;
  PostgreSQL can materialize enums, composite types and domains natively while
  other targets fall back to inline with `MATERIALIZATION_UNSUPPORTED`
  diagnostics. Imported PostgreSQL definitions keep their provenance and
  selected materialization policy. `Diagram.domains` and
  `Diagram.typeOverrides` travel with the document as the innermost scope.
- **Capability-driven SQL exporters (P1b)** — the seven exporters share
  dialect adapters and declared-type rendering. Index type, partial-index
  predicate, included columns, expression and order metadata are rendered where
  the target supports them; unsupported features degrade with structured
  diagnostics instead of being silently dropped. SQL import round-trips
  supported types, comments, keys and constraints per dialect (see the erwin
  comparison entry below for the comment and key boundaries).
- **Versioned DSL and generator (P1c)** — `exportDsl` captures physical and
  logical layers, the effective type scope, relationships, collections, keys,
  indexes and document metadata as `drawdb-dsl` v1. `importDslWithScope`
  reverses it after strict recursive validation and throws `ImportError` with a
  stable code and path on malformed input; `generateSql` validates a DSL
  document and returns `{ sql, diagnostics }` for any of the seven dialects.
  This phase delivers the core API only; the SDK/App dialog continues to use
  SQL/DBML/JSON. See [`docs/export-dsl.md`](docs/export-dsl.md).
- **Editor UI remainder (P1d)** — a whole-table fold for physical columns in the
  paired edit panel, a field-level detail panel, a bottom-panel maximum of 50%
  viewport height, real Trace metrics and a real bounded Log (save/import/export
  events as well as commands), and the 36px side rail with category icons and a
  flyout. Trace stays gated behind `chrome.devMode` and shows an empty state
  until measurements exist.
- **Three-layer DSM (P1e)** — application, workspace and diagram mappings and
  domains are edited through the same SDK dialog or App `/types` page. Each cell
  shows its source layer; clearing touches only the selected layer. Application
  and workspace settings persist separately, diagram-owned overrides follow
  undo/redo and diagram JSON/DSL round-trips.
- **Erwin importer, fixtures and comparison (P2b/P7)** — `importErwinXml` reads
  ERWin 7 (and limited 5) XML leniently but not silently: unsupported or
  unparsable content becomes an `InvalidMarker` and a report entry, and import
  diagnostics are archived on the diagram with a third alerts channel. Nine
  authored scenarios plus the real message-center sample live under
  [`fixtures/erwin/`](fixtures/erwin/). The read-only comparison supports SQL
  DDL for seven dialects and DBX `describe` Markdown, normalizes relationship
  foreign keys and dialect aliases, and reports table/column/type/nullability/
  key drift as Markdown without modifying the diagram. `.erwin` binaries, UDP,
  Volumetrics, Business Terms and export back to erwin are explicit
  non-goals; see spec §16.4 and the fixture README.
- **App preferences, theme, printing and PDF entry (P6/P2a)** — persisted
  language, font size, theme, default database, auto-save interval and grid
  settings drive the mounted editor live. Auto-save accepts integral
  milliseconds in 500–60000 (invalid values fall back to 5000 and do not start
  a timer); grid size is normalized to 4–100. The preferences dialog includes a
  read-only shortcut reference generated from the editor's own binding
  registry. Print preview offers reading-order flow and canvas 1:1 physical A4
  layout with clipped slices for tables crossing a page boundary, optional
  per-page watermark, and Print / Export PDF through browser printing (choose
  Save as PDF). There is no separate PDF file writer dependency.
- **Import wizard, merge and audit (P8 and follow-ups)** — File/import, drag and
  host API share one wizard: source → report → target → conflict → apply
  result. Imports append to or replace an existing diagram deliberately, merge
  domains with explicit user decisions for conflicts, apply as a single
  undoable history step, and record an `ImportSession` on `Diagram.imports`.
  Audit diagnostics remain visible in the issues panel after the wizard closes.
  The legacy low-level `importSql(sql)` remains a parser/direct replacement for
  compatibility, not the interactive workflow.

## 待办清单（2026-12-21 最终收口）

> 依据：源码、`docs/superpowers/plans/`、`docs/superpowers/specs/2026-10-26-erwin-type-system-design.md` 与本地门禁实测。
> 此前已交付的内容（原 20 个计划任务、P2' 索引/约束、P6 DSM、P7 erwin 导入、P8 导入向导、P5 第二轮）作为基线；本清单保留从 `11db598` 之后的收口过程与最终状态。开发项已全部关闭，真正留待后续或明确不做的事项集中列在文末。

核查时的基线提交为 `06bd518`（P2b 合并后的 `main`；本分支 `p3/docs` 从它切出）。

收口时的门禁实测：

- `pnpm typecheck`：通过（core / SDK / app / example / e2e 五段）。
- `pnpm run build:packages`：通过（`@drawdb/core` + `@drawdb/vue-sdk`）。
- `pnpm test` 全量：通过；177 个 spec 文件、1788 个测试、264 个 suite，1787 pass / 0 fail / 1 skipped（唯一跳过为既有真实样本缺 `.expected.json` 的 fixture），构建前后计数一致。
- `pnpm e2e`：通过，Chromium 57 passed。
- `NODE_OPTIONS=--max-old-space-size=8192 pnpm build`：通过，4/4 turbo 任务成功。

以上数字为收口分支验证记录；详细命令输出与文档同步证据见 `progress.md` 的 P3 段。

### P0 — 先恢复测试门禁

- [x] **修复测试运行器对 `naive-ui` 的解析（已交付，`6d4e63b`）**：`scripts/ts-resolver.mjs` / `scripts/run-tests.mjs` 将 `naive-ui` 解析到 `scripts/naive-ui-mock.mjs`，mock 补齐 `darkTheme` / `lightTheme`；全量单测与 artifact 测试恢复，最终为 177 个 spec、1788 个测试（1787 pass / 1 既有 skip / 0 fail）。
- [x] **复跑 `pnpm e2e`（已交付，`6d4e63b`）**：Chromium 57 passed，无失败、flaky 或跳过；P2a/P2b 分支复审与最终收口再次记录同一结果。

### P1 — 类型系统与导出器收口（erwin 类型系统 spec §8 / §9）

- [x] **§8 物化/内联策略落地（已交付，2026-12-20，分支 `p1a/type-materialization`）**：`inline` 为默认、`materialize` 为选配，`Enum` / `CustomType` / `LogicalDomain` 携带策略与来源标记；PostgreSQL 导入的枚举和复合类型带 `{ origin: "imported", dialect: "postgres" }` 并默认保留原生存储，显式 `materialization: "inline"` 可覆盖。能力矩阵仅 PostgreSQL 支持物化，其余目标方言对 `materialize` 自动回落 `inline`，同时在 lint 产出 `MATERIALIZATION_UNSUPPORTED`（枚举、复合类型、域各一条）并在列注释标明 fallback。七个 SQL 导出器统一走 `export/declared-types.ts`：域按 `logical.attributes[].fieldId → domainId` 解析并内联为标量，枚举内联为方言标量/约束（MySQL、MariaDB 用列内 `ENUM`），复合类型内联为结构标量（JSONB / JSON / TEXT / NVARCHAR(MAX) / CLOB）并在痕迹中保留原字段布局；复合字段的嵌套枚举/类型引用与 `VARCHAR(n)`、`NUMERIC(p,s)` 等类型参数在导入、物化与内联痕迹中保真，未引用的定义也输出目录注释，不再静默丢弃。PostgreSQL 显式物化输出原生 `CREATE DOMAIN` / `CREATE TYPE` 与引用（含数组与嵌套字段处理），复合类型按依赖拓扑排序，循环依赖以带路径的错误明确拒绝；MySQL/MariaDB 的枚举、默认值与注释按方言转义反斜杠、单引号与换行。既有 grandfathered 行为按 spec §8 的裁决切换为策略驱动。§9 的其余渲染收拢随后由下方 P1b 完成。
- [x] **§9 第二步：方言 SQL 适配层（已交付，`5b213b9`）**：`packages/core/src/export/dialect-adapter.ts` 与 `dialect-meta.ts` 收拢七方言能力与渲染，`SQL_DIALECT_CAPABILITIES` 声明目标支持面；约束 / 自增 / 注释 / 引号 / 索引由共享适配层生成。`Index` 的 `type` / `where` / `include` / `columns[].order` 在支持的方言渲染，不支持的索引类型、部分索引、包含列、表达式或唯一性走 `INDEX_*_UNSUPPORTED` 结构化诊断并按能力降级；导入器保留七方言索引元数据。既有七方言导出字节兼容由 5489 个旧用例守护，P1c 的 DSL 生成器复用同一渲染器。
- [x] **§9 第三步 / P8 DSL（已交付，2026-12-20，分支 `p1c/export-dsl`）**：core 新增 `packages/core/src/dsl/`，公开 `exportDsl` / `importDsl` / `importDslWithScope` / `generateSql`。`exportDsl` 将图与生效的三层类型作用域导出为带版本号（`drawdb-dsl` v1）的纯 JSON 文档，分别保留逻辑/物理层、表与字段、关系与复合外键、键约束与索引、族/域/复合类型（含策略、来源、`parentId`）、集合项、文档信息与导入历史；areas 优先取运行时 `diagram.areas`，仅在缺失时回退 `subjectAreas`。JSON 文本/对象可反向导入，外层作用域由 `importDslWithScope` 显式携带；导入前递归校验已知字段与嵌套结构（含类型、枚举取值、有限数字、JSON 安全 metadata 与循环引用），结构或版本不合法抛出带稳定错误码与具体路径的 `ImportError`，逻辑/物理配对失败亦拒绝而非产生半成品。未知额外属性仍被忽略，跨引用完整性、唯一性与语义一致性不在结构校验范围内。`generateSql` 消费文档并产出七方言 SQL 与既有结构化诊断；`renderSql` / `exportSQL` / 各 `to*` 经 `exportDsl` 与受信任的内部水合使用同一物理渲染器，保留正文/头部/诊断及七个方言既有导出兼容，并对旧 `Diagram` 的运行时索引类型做内部规范化/回落告警而不放宽公开 DSL 的严格输入校验。详见 [`docs/export-dsl.md`](docs/export-dsl.md)。本项只交付 core 程序接口，不含 SDK/App DSL UI。
- [x] **类型作用域的图级层（已交付，2026-12-20，分支 `p1e/type-scope`）**：`Diagram` 新增可选的文档自有 `typeOverrides.families`，`diagramScopeOf` / `scopeWithDiagram` 将它和 `diagram.domains` 一起作为最内层图级作用域读取，解析时图覆盖优先于 workspace、application 与内置映射。DSM 通过作用域切换编辑并展示 application / workspace / diagram 三层：每格映射显示来源（Built-in / Application / Workspace / Diagram）并只允许清除当前层自有覆盖；域页签按所选层展示继承域、来源与当前层可删除项，清除仅作用于所选层，内层仍可继续继承或覆盖。application / workspace 继续保存在 `drawdb:type-scope`，图级数据只随文档保存并接入 `UpdateDiagramCommand` 的撤销/重做；DSL 导出/导入、Diagram JSON 导出/导入与 `setDiagram` 换图保留或清理该字段（Diagram JSON 的 `typeOverrides` 严格校验，缺省该字段的旧文档保持兼容）。新增文案写入全部 51 个 locale。

### P1 — 编辑器 UI 遗留（P5 计划「第二轮补齐后的剩余缺口」）

- [x] R15 整表折叠物理列（已交付，P1d，合并 `9dae896`）：EditPanel 的成对字段表默认展开，可按整表折叠该表全部卡片的物理列名、物理类型、来源徽标与物理主键控件，逻辑列仍可编辑；单卡片折叠独立保留。
- [x] 字段级独立详情面板（已交付，P1d，合并 `9dae896`）：字段可打开独立详情面板查看与编辑逻辑/物理属性，不再只是定位高亮。
- [x] 底部面板 max 态高度上限取 50% 视口（已交付，P1d，合并 `9dae896`）：`use-bottom-panel.ts` 按实时视口高度的一半约束 max 态。
- [x] Trace 页签真实性能计数（已交付，P1d，合并 `9dae896`）：`stores/trace.ts` 记录逐指标 count/last/total/avg/max，最多保留 1000 条样本；Canvas 渲染、命令执行/撤销/重做及保存、导入导出走真实计时；`chrome.devMode` 门控，未启用时为空态。
- [x] Log 页签记录导入 / 导出 / 保存等事件（已交付，P1d，合并 `9dae896`）：`stores/log.ts` 有界 1000 条真实日志记录命令、保存、导入/导出及其耗时/失败原因；LogTab 显示本地化动作名。
- [x] Q4 侧栏 36px 窄栏 + 类别图标浮层（已交付，P1d，合并 `9dae896`）：36px 图标栏与七类 flyout，支持 Escape、点击外部与画布点击关闭。

### P2 — App 首选项与打印（P6 计划遗留）

- [x] **首选项补全（已交付，2026-12-20，分支 `p2a/preferences-print`）**：设置存储新增受校验的网格（4–100，非整/非法回退默认），语言切换即时生效并持久化；自动保存间隔统一为 500–60000 ms 的整毫秒值，非法或越界值回退 5000 ms、不持久化且不启动高频定时器，首页空标题使用当前语言翻译；应用级外观组合式把主题（含跟随系统）、字号、语言同步到根节点与 SDK locale，画布网格 / 吸附直接消费持久化设置，编辑器新建图采用默认数据库并实时应用自动保存开关与间隔；快捷键面板只读展示编辑器实际注册的绑定（快捷键自定义仍留待后续）。新增文案写入全部 51 个 locale。详见 `progress.md`。
- [x] **打印保真与浏览器另存为 PDF 入口（已交付，2026-12-20，分支 `p2a/preferences-print`）**：`PrintPreviewDialog` 支持按阅读顺序分页与画布 1:1 物理尺寸分页两种版式，画布版按 A4 可打印区域裁切跨页表格并保留线框；折叠表在两种版式中都只打印表头，不输出折叠列或溢出内容；可选水印（去空、最多 120 字符）按页重复；Print 与 Export PDF 均调用浏览器打印（后者提示另存为 PDF），未引入独立 PDF 生成引擎。打印设置持久化在 SDK settings，默认版式保持原有阅读顺序。详见 `progress.md`。

### P2 — erwin 导入、样本与比对

- [x] **漂移比对接入产品（已交付，2026-12-21，分支 `p2b/erwin-compare`）**：`File → Compare erwin with database` 打开只读对话框，可载入 XML 文件或粘贴 erwin XML，对照当前方言的 SQL DDL 或 DBX `describe` 表描述；比较经 SDK 的 `compareErwinAndDatabase` 调用既有 core 快照 API，报告以可复制的 Markdown 显示，不会修改图。DDL 快照从真实关系归一化外键（含复合键的方向与列映射），SQL 导入器补齐七方言的导出类型保留、Oracle 引用标识符与 `ALTER TABLE ... FOREIGN KEY`、空表以及 Generic `COMMENT ON` 的自导入；受支持类型、表/列注释（含单引号与连续单引号、LF 换行、反斜线 / Windows 路径与 Unicode；MSSQL / Oracle / Generic 将 CRLF 归一为 LF）及声明的主键/唯一键/外键名称可导出再导入。SQLite 注释采用可逆转义，对非空白注释额外保留 CRLF、首尾空格/制表符、尾随空白、`*/` 与 `/*` 等块注释分隔符文本：原始重导对象与 SQLite 图的 `snapshotOfDiagram` 均逐字节保留，SQLite DDL 自比较不再丢失这些空白；其它方言图快照及 erwin 文档快照仍会 trim 注释外侧空白，比较也不会把注释空白误报为结构漂移；Generic 的 `COMMENT ON` 列值只解码一次，连续反斜线不再塌缩。仅含空白的注释保持既有的省略/描述回退语义（回退描述仍归一化）。相关往返与快照/自比较测试直接断言这些元数据而非仅比较漂移。错误有稳定的空输入 / XML / 数据库快照 / 表名提示；结果随输入或模式变化清除。菜单与对话框文案本地化到全部 51 个 locale，打开时焦点移入对话框、未点击内部也可 Escape 关闭并回到触发按钮。`packages/core/README.md`、CHANGELOG 与本 README 已同步 API 和用法，详见 `progress.md`。
- [x] **补齐场景 fixtures（已交付，2026-12-21，分支 `p2b/erwin-compare`）**：保留真实样本 `DEVSV_MessageCenter.xml`，新增九个 ERWin 5/7 手工场景及其 `.expected.json`（baseline / domains / keys / types / unsupported / unknown / asymmetric / legacy / large）；`erwin-fixtures.test.ts` 逐份读取并深度断言全部九份期望的版本、报告、表名与规范化 schema 快照（含 baseline `sales_orders` 的物理注释），真实样本与既有回归不变。详见 `fixtures/erwin/README.md`。
- [x] spec §16.4 的明确不支持 / 暂不做项已按实现同步：二进制 `.erwin` 仅不做解析；UDP、Volumetrics、Business Terms / Glossary 不建模且原始内容不进入图；导出回 erwin 不在本期，产品入口保持只读；真实样本与限制见该表。
- [x] **P8b 兼容边界已确认（有意保留，不是待修项）**：低层 `importSql(sql)` 仍直接替换整图、不走向导或审计（见 `docs/import-and-merge-design.md` §9.3）；交互导入统一走向导。宿主自行监听 `drop` 时需 `stopPropagation`，已在导入/合并设计文档记录。

### P3 — 文档同步

- [x] README 文档索引与能力清单已同步：索引覆盖三份 superpowers spec、八份 plans、`import-and-merge-design.md`、`erwin-analysis.md`、`export-dsl.md` 与相关任务报告；能力清单补齐类型系统/物化、七方言适配层与 DSL、erwin 导入/比对与 fixtures、P1d 编辑器 UI 遗留、P6/P2a 首选项与打印、P8 导入向导与审计。
- [x] `packages/core/README.md` 补上类型系统解析、物化策略、三层作用域、DSL 生成器及 erwin 导入/快照/比对 API；`CHANGELOG.md` 的 Unreleased 记录基线 `11db598` 之后 P0、P1a–e、P2a/P2b 与 P3 文档收口的全部变更。
- [x] 历史计划状态漂移已修正：`2026-10-28-sdk-ui-redesign-p5.md:234` 的跨阶段缺口区区分已交付项和真正剩余项；P6 计划头部、风险/偏差段注明图级层（P1e）与 App 首选项/打印增强（P2a）已补交；P7 头部告警归档状态同步为已补齐。`progress.md` 追加最终收口记录与门禁证据。

### 后续与明确边界

- [ ] **快捷键自定义**（未排期）：首选项目前只读展示快捷键参考与当前绑定，尚不支持重绑；改键位需要调整 `use-hotkeys.ts` 注册表语义，属于独立后续任务。
- [ ] **spec §16.4 不支持 / 不建模项**（明确不做）：二进制 `.erwin` 不解析；宏与命名标准不展开；UDP、Volumetrics、Business Terms / Glossary 不建模，原始扩展内容不进入图；只做 erwin 导入与只读比对，不做导出回 erwin。当前白名单忽略未知 XML/扩展，`skipped` 与 `invalidMarkers` 只记录已识别但无法归一化的内容；spec §16.5 的「未知元素在对应位置留无效占位」尚未实现，若未来需要须先扩展读取器与 fixtures。边界见类型系统 spec §16.4/§16.5 与 `fixtures/erwin/README.md`。
- [ ] **独立 PDF 文件生成**（未交付，已有替代路径）：未引入 PDF 写入库，也不直接生成可下载的 `.pdf` 二进制；PrintPreviewDialog 的 Export PDF 打开浏览器打印并使用「另存为 PDF」，打印分页、跨页表格裁切与每页水印已交付。
- [x] **P8b 兼容边界（已记录，不列为后续开发）**：低层 `importSql(sql)` 仍直接替换整图且不走向导/审计；交互导入使用向导。宿主自行监听 `drop` 时需 `stopPropagation()`，设计文档已记录。
- [x] **既有 fixture 缺口（已记录，非产品缺陷）**：`DEVSV_MessageCenter.xml` 真实样本没有配套 `.expected.json`，相关测试保持既有 1 例 skip；九个手工场景均深度断言，不将其误计为通过。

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
| [docs/task-N-report.md](docs) | the report of every implementation task (the archive covers task 1, tasks 4–26 and tasks 32–35) |
| [docs/task-21-report.md](docs/task-21-report.md) | quality validation, automatic layout, relationship inference and diagram JSON |
| [docs/task-35-report.md](docs/task-35-report.md) | the remaining editor gaps: resolved domain labels, jumpable history, layer-aware relationship names and Oracle default boundaries |
| [docs/task-33-report.md](docs/task-33-report.md) | the menu of the editor, the dialogs it opens and the end to end tests that drive it |
| [docs/task-34-report.md](docs/task-34-report.md) | the areas of the canvas: the fold, the lock, the details panel, the rule of the membership and the five defects of the user |
| [docs/superpowers/specs/2026-10-23-drawdb-vue-sdk-design.md](docs/superpowers/specs/2026-10-23-drawdb-vue-sdk-design.md) | the original Vue SDK architecture and package boundaries |
| [docs/superpowers/specs/2026-10-23-drawdb-vue-sdk-parity-design.md](docs/superpowers/specs/2026-10-23-drawdb-vue-sdk-parity-design.md) | the 0.2.0 parity scope with the React application |
| [docs/superpowers/specs/2026-10-26-erwin-type-system-design.md](docs/superpowers/specs/2026-10-26-erwin-type-system-design.md) | the erwin type system, three-layer scope, materialization, erwin import and comparison contract, including §16.4/§16.5 boundaries |
| [docs/superpowers/plans/2026-10-23-drawdb-vue-sdk-plan.md](docs/superpowers/plans/2026-10-23-drawdb-vue-sdk-plan.md) | the implementation plan of the SDK, core and application |
| [docs/superpowers/plans/2026-10-23-drawdb-vue-sdk-parity-plan.md](docs/superpowers/plans/2026-10-23-drawdb-vue-sdk-parity-plan.md) | the 0.2.0 parity plan and delivery record |
| [docs/superpowers/plans/2026-10-27-erwin-type-system-core.md](docs/superpowers/plans/2026-10-27-erwin-type-system-core.md) | the core type-system plan (P1–P4, delivered) |
| [docs/superpowers/plans/2026-10-28-sdk-ui-redesign-p5.md](docs/superpowers/plans/2026-10-28-sdk-ui-redesign-p5.md) | the SDK UI redesign plan, its two audit passes and the remaining-gap ledger (now reconciled with P1d/P1e/P2a) |
| [docs/superpowers/plans/2026-10-30-erwin-type-system-p2-keys.md](docs/superpowers/plans/2026-10-30-erwin-type-system-p2-keys.md) | the dual-name constraint and index objects (P2') |
| [docs/superpowers/plans/2026-10-30-p6-app-integration.md](docs/superpowers/plans/2026-10-30-p6-app-integration.md) | the App/DSM integration and print plan (P6), with follow-up delivery notes for P1e and P2a |
| [docs/superpowers/plans/2026-10-30-p7-erwin-import.md](docs/superpowers/plans/2026-10-30-p7-erwin-import.md) | the erwin importer plan (P7), the real-sample deviations and the archived import diagnostics |
| [docs/superpowers/plans/2026-10-30-p8-import-wizard.md](docs/superpowers/plans/2026-10-30-p8-import-wizard.md) | the import wizard, validation, merge planning, conflict resolution, atomic import and audit plan (P8) |
| [docs/import-and-merge-design.md](docs/import-and-merge-design.md) | the import/merge design: source matrix, validation, steps, domain decisions, undo, audit, test ids and the compatibility boundary of low-level `importSql` |
| [docs/erwin-analysis.md](docs/erwin-analysis.md) | the preliminary ERwin XML/model analysis; historical study superseded by the current type-system design and importer where they differ |
| [docs/export-dsl.md](docs/export-dsl.md) | the versioned `drawdb-dsl` v1 format, strict import validation and `generateSql` generator API |
| [fixtures/erwin/README.md](fixtures/erwin/README.md) | the real sample, nine authored erwin fixtures, expected snapshots and unsupported-content boundaries |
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
