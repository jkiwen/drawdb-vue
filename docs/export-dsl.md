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
新 DSL：document ─▶ importDsl / generateSql ─▶ 共享物理渲染器
旧入口：Diagram ─▶ renderSql / exportSQL / to* ─▶ exportDsl ─▶ 受信任的已导出文档水合 ─▶ 同一物理渲染器
```

`packages/core/src/dsl/` 是唯一实现位置，全部经 `@drawdb/core` 顶层入口导出：

| 导出 | 作用 |
|---|---|
| `exportDsl(diagram, { scope? })` | 元数据导出器：把图与生效类型作用域复制为带版本号的文档；不生成 SQL，不修改输入或共享可变引用。省略 `scope` 时使用内置族、空的外层覆盖与图自有域。 |
| `importDsl(source)` / `importDslWithScope(source)` | JSON 文本或直接文档对象 → `Diagram`；后者同时返回 `{ diagram, scope }`，使应用级/工作区级覆盖可无损再导出。 |
| `generateSql(document, options?)` | 方言生成器：校验并消费文档，产出 `{ sql, diagnostics }`。`dialect` 缺省用 `document.scope.dialect`（也可用 `scope.dialect`），可覆盖目标；仅改变 SQL 语法，不改写 DSL 或逻辑映射。`includeHeader` 缺省 `true`，有非空 `document.sqlHeader` 时原样前置为 `header + "\n\n" + body`。`onDiagnostic` 接收每条回落警告。 |
| `renderSql(diagram, dialect = diagram.database)` | 兼容 `Diagram` 旧入口：返回不含 `sqlHeader` 的正文与诊断；对刚导出的文档做受信任水合，再使用与 `generateSql` 相同的物理渲染器，不经过公开的严格 DSL 输入校验。 |
| `exportSQL` / `exportSQLWithDiagnostics` / 各 `to*` 导出器 | 原签名与原输出保持可用，全部改为经元数据 DSL 与生成器。`exportSQLWithDiagnostics(sqlHeader)` 与 `generateSql` 前缀规则一致。 |

`generateSql` 不分析列的逻辑类型：物理规格已经在文档中，生成阶段只按目标语法渲染。实现上，它先通过公开的严格 `importDsl` 校验并水合文档，再把图、文档与选项交给私有共享渲染步骤，最终调用 `export/dialect-adapter.ts` 的 `renderSqlBody`；生成器不截取或改写 exporter 已产出的 SQL 字符串。`renderSql` 只对 `exportDsl(diagram)` 新鲜生成的文档使用非公开水合，不校验该可信内部信封，然后调用同一共享渲染步骤；它不调用公开 `generateSql`。这条内部通道不暴露为公共导入函数，不能用于外部文本或对象。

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
| `collections` | `notes` / `views` / `enums` / `areas`，含枚举值、策略、来源与集合项自身元数据；areas 优先读取运行时使用的 `diagram.areas`（显式空数组也保留），仅当 `areas` 为 `undefined` 时回退旧的 `diagram.subjectAreas`。导入后写入 `subjectAreas`，再次导出仍保持同一集合。 |

文档为普通可 `JSON.stringify` 的 JSON 数据；日期经 `Date.toISOString()` 变为 ISO 字符串，`undefined` 属性省略。所有段均为普通数据，无类实例、函数或 SQL 文本。字段命名保留 drawDB 模型语义，便于无歧义反向导入。

## 3. 反向导入与错误

`importDslWithScope` 在重建 `Diagram` 前先调用 `assertDslDocument`：它递归验证文档声明的已知字段及嵌套结构，包括范围层 override、族映射、域/枚举/复合类型与参数、逻辑实体/属性、物理字段/规格及主键、唯一键、外键、索引、关系、视图、注释、区域、文档历史与导入记录。字段类型、可辨识联合与枚举取值、非负整数计数、有限数字及 JSON 安全的 metadata 都会检查；校验不做类型转换，不读取函数或类实例作为数据，并用祖先集合拒绝循环引用。未知的额外属性不属于本版本声明的字段，仍被忽略，便于向前兼容扩展；该校验不等同于跨引用完整性、唯一性或语义一致性检查。失败在产生任何半成品前抛出结构化 `ImportError`，消息前缀为 `Invalid DSL at <path>:`，`<path>` 如 `$.physical.tables[0].keys.indices[0]` 或 `$.logical.entities[0].attributes[0].logicalType.family`。

校验通过后，`importDslWithScope` 重建 `Diagram`：逻辑实体与物理表按规范化字符串 id 一一配对，逻辑层写回 `table.logical`，键集合写回表对象，类型/关系/集合/文档信息各归原位。无配对、重复逻辑实体、缺少逻辑层的物理表均报错，不静默孤立数据。由于 `tableId` 是文档链接而非逻辑实体字段，导入后会移除该临时链接字段。

严格校验是无隐式转换的公开契约：外部文档即使只是索引类型大小写或空白不规范（如 `"BTREE"`、`" btree "`）也会以 `dsl.invalid_shape` 拒绝；`generateSql` 自行校验其输入，不信任调用方宣称文档来自 `exportDsl`。只有 `renderSql` 的内部边界对旧 `Diagram` 运行时值做宽容处理，详见 §4。

失败使用 core 既有的 `ImportError`（含 `code`、`message`，解析失败还带 `diagnostics`），不返回半成品：

| `code` | 触发 |
|---|---|
| `dsl.parse_failed` | 输入文本不是合法 JSON。 |
| `dsl.invalid_shape` | 根/必需段或任一已声明的嵌套字段不是预期形状：对象/数组/字符串/布尔/有限数字类型不符，缺少必需成员，方言、策略、来源、索引类型等枚举值不在允许集合，计数不是非负整数，或 metadata 含非 JSON 安全值/循环引用；消息带具体失败路径。 |
| `dsl.unsupported_version` | 版本不是本读取器支持的 `1`，不猜测迁移旧版本。 |
| `dsl.invalid_reference` | 逻辑实体/物理表不能一一配对、重复表链接或存在孤立逻辑实体。 |

应用/工作区覆盖不是 `Diagram` 字段；需要完整保留他们的调用方使用 `importDslWithScope` 的 `scope` 再传给 `exportDsl`。`importDsl` 仅恢复图，之后以该图再导出会得到内置/图级生效视图，不保留外层作用域。此边界避免把工作区配置意外写进单张图。

## 4. 方言生成与兼容边界

- 支持 `mysql`、`mariadb`、`postgres`、`sqlite`、`mssql`、`oraclesql`、`generic` 七个目标。生成器用文档水合图后调用既有物理适配层，所以仍完整使用 P1a 的物化/内联/来源策略、P1b 的索引能力矩阵与结构化诊断（例如 `INDEX_WHERE_UNSUPPORTED`、`INDEX_INCLUDE_UNSUPPORTED`），不另维护一套 SQL 拼接规则。
- 同一文档可指定任意方言目标；面向支持的类型与约束，生成结果与对等 `Diagram` 的旧入口逐字节一致（含正文/头部与诊断）。可移植的基础表生成的 SQL 可由既有 `importSQL` 重新读入六个已有导入器的方言（MySQL、MariaDB、PostgreSQL、SQLite、MSSQL、Oracle SQL）；`generic` 仍只有导出目标，其 `COMMENT ON COLUMN` 不在旧 generic 导入器语法内，这是既有边界。不同方言的索引能力回落按其目标矩阵发警告，不静默伪造语法。
- 既有 `exportSQL` / `renderSql` / 各 `to*` 的调用方无需改签名；普通 SQL 文本不变。`renderSql` 现在也经过元数据导出与受信任的已导出文档水合，对模型新增/可选字段的保真以本文件列出的元数据段为范围；`importDsl` 与 `importDslWithScope` 的严格校验并未因兼容旧入口而放宽。
- **旧 `Diagram` 的运行时索引类型**：TypeScript 模型不允许，但旧 JavaScript 调用方或既有数据可能把原生字符串写入 `Index.type`。为兼容这类未被旧导出器校验过的运行时值，旧入口共享的适配层继续只在内部规范化：去掉首尾空白并转小写。已知 `BTREE`（含大小写/空白变体）在 MySQL、MariaDB、PostgreSQL 沿用既有 `USING BTREE` 行为，其余四种方言不输出该方法语法且不产生类型警告；未知值如 `"bitmap"` 不拼进原生语法，回落该方言默认索引方式，并对七个方言均保留一条 `INDEX_TYPE_UNSUPPORTED` 警告（`severity: "warning"`、`feature: "type"`、`value: "bitmap"`、目标表/索引及 `message`）。`renderSql` 正文携带该诊断，`exportSQLWithDiagnostics`、`exportSQL` 和各 `to*` 提供同一份诊断，且都支持经可选选项的 `onDiagnostic` 回调报告它。这是旧物理导出入口的边界宽容，不是公开 DSL 的隐式规范化：直接调用 `importDsl`、`importDslWithScope` 或 `generateSql` 传入上述非规范值仍严格失败；`exportDsl` 对运行时非法值只忠实保留原值，不负责把它洗白为可消费的外部格式。
- 本阶段交付 core 的编程接口与文档，不新增 SDK/App 的 DSL 文件选择器、保存/下载 UI 或新的本地化字符串；那是后续 UI 接入工作。元数据 DSL 不等同于 erwin XML 或现有 JSON 存档格式。

## 5. 回归入口

`packages/core/src/dsl/dsl-export.test.ts` 共 34 例 / 5 suites，覆盖：

1. 导出结构、JSON 安全/不修改输入、逻辑物理分层、键/关系/类型/来源/策略/`parentId`、日期与存在性、三层映射与域优先级、11 内置族 × 7 方言矩阵、areas 优先级与旧别名兼容。
2. 富文档 JSON 文本往返、逻辑对象回嵌、外层作用域不丢失、对象/文本输入一致、缺失 vs 空域、仅内置稳定、畸形/版本/错误引用结构化异常、数值 id 配对与链接字段清理。
3. 七方言生成一致性、DSL JSON 线往返、兼容正文/头部/诊断、任意目标方言与共享 DSL、回调与空白头处理，以及可移植基础表在六个既有 SQL 导入器中的真实 `exportDsl → generateSql → importSQL` 回读。
4. P1c 修复回归：live areas 优先、显式空 areas、`subjectAreas` 兼容回退与视图保真；对范围层、族映射、域/复合类型/枚举、逻辑属性、物理字段/键/索引、关系、注释、区域、视图及文档历史的深层无效结构逐类断言 `ImportError` 的 `dsl.invalid_shape` 与精确路径，并覆盖循环引用、`NaN`/无穷值和不可 JSON 序列化的 metadata。
5. P1c 旧入口兼容回归：七方言分别传入运行时索引类型 `"bitmap"`、`"BTREE"`、`" btree "`，断言 `renderSql`、`exportSQL`、带回调的诊断入口与全部 `to*` 包装器正文和诊断一致、未知类型仅产生一条回落警告且不泄露原生 `USING/BITMAP` 语法、规范化已知类型只在支持方言输出 `USING BTREE`；同时断言 `importDsl`（对象/文本）、`generateSql`（对象/线格式）对这三类外部非规范值继续抛 `dsl.invalid_shape` 并给出精确路径。

完整门禁结果与后续阶段状态记录在 [`progress.md`](../progress.md) 与工作区 [`README.md`](../README.md)。
