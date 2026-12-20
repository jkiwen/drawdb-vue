# 导出元数据 DSL 与方言生成器（P8 / §9 第三步）

> 状态：已实现，2026-12-20，分支 `p1c/export-dsl`。对应设计
> [`2026-10-26-erwin-type-system-design.md`](superpowers/specs/2026-10-26-erwin-type-system-design.md)
> §9.2–§9.3、Q6、Q19 与 P8。本文记录实际交付的公开接口、边界与验证入口。

## 1. 数据流

```text
Diagram (+ 生效类型作用域)
  └─ exportDsl ─▶ DslDocument（纯 JSON 元数据，不含 SQL）
                     ├─ importDslWithScope / importDsl ─▶ Diagram (+ scope)
                     └─ generateSql(document, { dialect }) ─▶ { sql, diagnostics }
Diagram ─▶ renderSql / exportSQL / to* ─▶ exportDsl ─▶ generateSql ─▶ 七个物理渲染器
```

`packages/core/src/dsl/` 是唯一实现位置，全部经 `@drawdb/core` 顶层入口导出：

| 导出 | 作用 |
|---|---|
| `exportDsl(diagram, { scope? })` | 元数据导出器：把图与生效类型作用域复制为带版本号的文档；不生成 SQL，不修改输入或共享可变引用。省略 `scope` 时使用内置族、空的外层覆盖与图自有域。 |
| `importDsl(source)` / `importDslWithScope(source)` | JSON 文本或直接文档对象 → `Diagram`；后者同时返回 `{ diagram, scope }`，使应用级/工作区级覆盖可无损再导出。 |
| `generateSql(document, options?)` | 方言生成器：校验并消费文档，产出 `{ sql, diagnostics }`。`dialect` 缺省用 `document.scope.dialect`（也可用 `scope.dialect`），可覆盖目标；仅改变 SQL 语法，不改写 DSL 或逻辑映射。`includeHeader` 缺省 `true`，有非空 `document.sqlHeader` 时原样前置为 `header + "\n\n" + body`。`onDiagnostic` 接收每条回落警告。 |
| `renderSql(diagram, dialect = diagram.database)` | 兼容旧入口：返回不含 `sqlHeader` 的正文与诊断，内部经 `exportDsl → generateSql`。 |
| `exportSQL` / `exportSQLWithDiagnostics` / 各 `to*` 导出器 | 原签名与原输出保持可用，全部改为经元数据 DSL 与生成器。`exportSQLWithDiagnostics(sqlHeader)` 与 `generateSql` 前缀规则一致。 |

`generateSql` 不分析列的逻辑类型：物理规格已经在文档中，生成阶段只按目标语法渲染。实现上，它通过 `importDsl` 将已校验的文档水合为物理渲染器所需的只读输入，再调用 `export/dialect-adapter.ts` 的 `renderSqlBody`；生成器不截取或改写 exporter 已产出的 SQL 字符串。`renderSqlBody` 是内部物理边界，公开的 `renderSql` 始终经过 DSL。

## 2. 文档格式（`format: "drawdb-dsl"`, `version: 1`）

| 段 | 内容 |
|---|---|
| `scope` | `dialect` 目标；`layers.application / workspace / diagram` 三层各自保留族覆盖与域覆盖。图自有域总在图级层，导入时也只把图级域放回 `Diagram.domains`，不把外层应用/工作区定义误写入图。 |
| `document` | 文档身份、标题、描述、SQL 头、metadata、无效源标记、导入历史、视图状态、时间戳；存在性（省略/空）与值均保留。 |
| `typeSystem.families` | 11 个内置族及任意覆盖新增族；逐方言按 diagram > workspace > application > 内置的优先级给出有效映射、`defaultParams`、参数字段和 `builtin` 标志。 |
| `typeSystem.domains` | 捕获作用域内按同一优先级得到的有效域，保留逻辑类型/参数、各方言物理形态、`materialization`、`provenance` 与冗余 `parentId`（不启用继承语义）。 |
| `typeSystem.composites` | `diagram.types` 原样保真，含复合字段布局、类型参数、物化策略与来源。 |
| `logical.entities` | 每个逻辑实体的 id、名称、描述、属性、逻辑类型/参数、关联物理字段 id 与键角色；以文档内的 `tableId` 链接物理表。 |
| `physical.tables` | 物理表布局元数据 + 字段（物理规格、来源标记、约束/默认值、注释等）；主键在 `keys.primaryKey`，唯一键/外键/索引在 `keys.uniqueKeys/foreignKeys/indices`，与物理表分离。 |
| `relationships` | `logical` 与 `physical` 两个关系通道（含复合外键字段对）分开保存，不用物理关系覆盖逻辑关系。 |
| `collections` | `notes` / `views` / `enums` / `areas`，含枚举值、策略、来源与集合项自身元数据；areas 使用 `subjectAreas`，仅缺失时回退旧 `areas` 别名。 |

文档为普通可 `JSON.stringify` 的 JSON 数据；日期经 `Date.toISOString()` 变为 ISO 字符串，`undefined` 属性省略。所有段均为普通数据，无类实例、函数或 SQL 文本。字段命名保留 drawDB 模型语义，便于无歧义反向导入。

## 3. 反向导入与错误

`importDslWithScope` 重建 `Diagram`：逻辑实体与物理表按规范化字符串 id 一一配对，逻辑层写回 `table.logical`，键集合写回表对象，类型/关系/集合/文档信息各归原位。无配对、重复逻辑实体、缺少逻辑层的物理表均报错，不静默孤立数据。由于 `tableId` 是文档链接而非逻辑实体字段，导入后会移除该临时链接字段。

失败使用 core 既有的 `ImportError`（含 `code`、`message`，解析失败还带 `diagnostics`），不返回半成品：

| `code` | 触发 |
|---|---|
| `dsl.parse_failed` | 输入文本不是合法 JSON。 |
| `dsl.invalid_shape` | 根/必需段不是预期文件形状、方言不在七个支持项、表字段或索引集合类型错误等；消息带所在路径（如 `$.physical.tables[0].keys.indices`）。 |
| `dsl.unsupported_version` | 版本不是本读取器支持的 `1`，不猜测迁移旧版本。 |
| `dsl.invalid_reference` | 逻辑实体/物理表不能一一配对、重复表链接或存在孤立逻辑实体。 |

应用/工作区覆盖不是 `Diagram` 字段；需要完整保留他们的调用方使用 `importDslWithScope` 的 `scope` 再传给 `exportDsl`。`importDsl` 仅恢复图，之后以该图再导出会得到内置/图级生效视图，不保留外层作用域。此边界避免把工作区配置意外写进单张图。

## 4. 方言生成与兼容边界

- 支持 `mysql`、`mariadb`、`postgres`、`sqlite`、`mssql`、`oraclesql`、`generic` 七个目标。生成器用文档水合图后调用既有物理适配层，所以仍完整使用 P1a 的物化/内联/来源策略、P1b 的索引能力矩阵与结构化诊断（例如 `INDEX_WHERE_UNSUPPORTED`、`INDEX_INCLUDE_UNSUPPORTED`），不另维护一套 SQL 拼接规则。
- 同一文档可指定任意方言目标；面向支持的类型与约束，生成结果与对等 `Diagram` 的旧入口逐字节一致（含正文/头部与诊断）。可移植的基础表生成的 SQL 可由既有 `importSQL` 重新读入六个已有导入器的方言（MySQL、MariaDB、PostgreSQL、SQLite、MSSQL、Oracle SQL）；`generic` 仍只有导出目标，其 `COMMENT ON COLUMN` 不在旧 generic 导入器语法内，这是既有边界。不同方言的索引能力回落按其目标矩阵发警告，不静默伪造语法。
- 既有 `exportSQL` / `renderSql` / 各 `to*` 的调用方无需改签名；普通 SQL 文本不变。`renderSql` 现在也经过元数据导出与反向水合，对模型新增/可选字段的保真以本文件列出的元数据段为范围。
- 本阶段交付 core 的编程接口与文档，不新增 SDK/App 的 DSL 文件选择器、保存/下载 UI 或新的本地化字符串；那是后续 UI 接入工作。元数据 DSL 不等同于 erwin XML 或现有 JSON 存档格式。

## 5. 回归入口

`packages/core/src/dsl/dsl-export.test.ts` 新增 20 例，覆盖：

1. 导出结构、JSON 安全/不修改输入、逻辑物理分层、键/关系/类型/来源/策略/`parentId`、日期与存在性、三层映射与域优先级、11 内置族 × 7 方言矩阵、areas 别名。
2. 富文档 JSON 文本往返、逻辑对象回嵌、外层作用域不丢失、对象/文本输入一致、缺失 vs 空域、仅内置稳定、畸形/版本/错误引用结构化异常、数值 id 配对与链接字段清理。
3. 七方言生成一致性、DSL JSON 线往返、兼容正文/头部/诊断、任意目标方言与共享 DSL、回调与空白头处理，以及可移植基础表在六个既有 SQL 导入器中的真实 `exportDsl → generateSql → importSQL` 回读。

完整门禁结果与后续阶段状态记录在 [`progress.md`](../progress.md) 与工作区 [`README.md`](../README.md)。
