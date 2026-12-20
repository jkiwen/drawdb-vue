# erwin 样本（P7）

这里放**真实 erwin 导出**的 XML Standard File，用来检验导入器对真实元素名、
真实属性名和真实怪癖的容忍度。它们不进任何 npm 包：仓库根的 `fixtures/`
不在 `packages/` 之下，`packages/core` 的构建不会包含它们。

测试从这里读：`packages/core/src/erwin/samples.test.ts` 定位本目录，逐个文件跑
「不抛错 + 结构不变量」；带 `.expected.json` 的文件还会比对报告计数。

## 现状（2026-12-21 更新）

目录里保留**真实导出**：`DEVSV_MessageCenter.xml`（ERWin 7.3.1822，
1.47 MB，消息中心库的模型，中文逻辑名）。它是阅读器的回归基准，
`samples.test.ts` 对它断言固定计数：

| 项 | 值 |
| --- | --- |
| 实体 | 22 |
| 属性 / 物理字段 | 139 / 139 |
| 域 | 26 |
| 键组 | 37 |
| 关系 | 15 |
| `skipped` | 3，全部 `asymmetric`：`消息日志`、`消息通道日志`、`操作日志` |

那 3 个实体是**只有逻辑层**的日志实体：它们没有属性，`Physical_Name` 写的是
未展开的宏 `%EntityName()`。读取器因此回退到逻辑名（不会输出 `%EntityName()`
当表名），并在 `skipped` 里说明原因——这是模型的事实，不是解析缺陷。有物理字段
的表共 19 张。

`scripts/erwin-probe.mjs`（临时探针）与 `scripts/erwin-snapshot.mjs`（写
`<scenario>.expected.json`）都在仓库根的 `scripts/` 下。

### 已补齐的手工场景（P2b，2026-12-21）

每个场景有一份 `.xml` 和由 `scripts/erwin-snapshot.mjs` 生成、人工复核的
`.expected.json`（包含版本、报告计数和 schema 快照）。它们是**手工构造**的
ERWin 7 / ERWin 5 风格样本，不是真实客户导出，覆盖 README 约定的全部场景：

| 场景 | 版本 | 实体 / 属性 / 关系 / 键组 | skipped | 重点 |
| --- | --- | --- | --- | --- |
| `erwin7-baseline` | 7.3.1822 | 2 / 4 / 1 / 3 | 0 | 逻辑名与物理名不同；PK、FK 与小写物理表名 |
| `erwin7-domains` | 7.3.1822 | 2 / 5 / 0 / 0 | 0 | 域的物理类型、长度与父域继承；同一域被多实体引用 |
| `erwin7-keys` | 7.3.1822 | 2 / 8 / 1 / 7 | 0 | 复合主键、唯一键、外键与索引；映射回字段后的快照 |
| `erwin7-types` | 7.3.1822 | 1 / 8 / 0 / 0 | 0 | `uniqueidentifier`、`datetime2`、`varbinary(max)`、`money`、字符串长度与非法长度 `many` 不展开 |
| `erwin7-unsupported` | 7.3.1822 | 2 / 3 / 0 / 2 | 1 | UDP、Volumetrics、Business Terms 原值不进入图；不把未知键组类型伪造成主键 |
| `erwin7-unknown` | 7.3.1822 | 1 / 1 / 0 / 0 | 0 | 未知元素与属性被忽略，已知字段照常导入；不声称保留未知内容 |
| `erwin7-asymmetric` | 7.3.1822 | 3 / 2 / 0 / 0 | 3 | 只有逻辑名的空实体、缺物理字段的属性补逻辑类型、只有物理字段的实体保留表名并报告 |
| `erwin5-legacy` | 5.1 | 1 / 2 / 0 / 1 | 0 | `<Column>` 别名与旧版 `ColumnProps` 名称归一化 |
| `erwin7-large` | 7.3.1822 | 54 / 219 / 3 / 57 | 0 | 超过 50 张表，54 表 / 219 列 / 3 条父子关系，用于布局确认与性能回归 |

`erwin-fixtures.test.ts` 逐份读取这 9 个 `.expected.json`，先对实际投影做 JSON
规范化（省略可选值 `undefined` 的键，与落盘 JSON 一致），再逐项深度断言版本、
报告六个计数、表名清单和完整 schema 快照。它同时覆盖物理命名、域继承、键组、
类型边界、忽略项和规模；`erwin7-baseline.expected.json` 的 `sales_orders` 注明
导入器实际保留的物理注释 `One confirmed purchase`。真实样本
`DEVSV_MessageCenter.xml` 仍由 `samples.test.ts` 回归，原有 22 / 139 / 26 / 37 /
15 / skipped 3 不改。

## 目录约定

```
fixtures/erwin/
  README.md                 ← 本文件
  <scenario>.xml            ← 一个场景一个文件（ERWin 7 XML Standard File）
  <scenario>.expected.json  ← 可选：该文件的报告快照（由脚本生成、人工复核后提交）
  <scenario>.notes.md       ← 可选：该文件的来源、脱敏方式、值得注意的怪癖
```

## 命名

真实导出保留它自己的文件名（例如 `DEVSV_MessageCenter.xml`），并在
`<scenario>.notes.md` 里写清来源与脱敏情况。**手工构造**的场景文件用
`<erwin 版本>-<场景>[-<数据库>].xml`，全小写、连字符分隔，例如：

- `erwin7-baseline.xml` —— 最小可用：1–2 个实体、逻辑属性与物理字段成对、一个 PK、一条关系
- `erwin7-domains.xml` —— 域与父域，同一个域被多个实体引用
- `erwin7-keys.xml` —— 复合主键、唯一键、外键（多列）、索引
- `erwin7-unsupported.xml` —— UDP、Volumetrics、Business Terms、宏展开等已知不支持项
- `erwin7-unknown.xml` —— 导入器不认识的元素/属性（考验报告，而不是考验崩溃）
- `erwin7-asymmetric.xml` —— 逻辑属性没有字段、字段没有属性（§3.5.1 的异常）
- `erwin7-types.xml` —— 少见类型：`uniqueidentifier`、`datetime2`、`varbinary(max)`、`money`
- `erwin5-legacy.xml` —— 旧版本的元素名/属性名（考验别名表与名字归一化）
- `erwin7-large.xml` —— 规模样本（>50 实体，用于计数与性能观察）

## 每个文件希望覆盖到什么（写文件时对照）

| 场景 | 希望文件里出现 |
| --- | --- |
| baseline | `Entity` + `Attribute` + `Field` + `FieldType` + `Relationship`；逻辑名与物理名不同 |
| domains | `Domain`（含 `ParentId`）、实体属性引用域 |
| keys | `primaryKey="true"` 多列；唯一键；外键的多列映射 |
| unsupported | `UDP`、`Volumetrics`、`Business Terms` 等非核心节点 |
| unknown | 至少一个导入器不认识的元素与一个不认识的属性 |
| asymmetric | 有 `Attribute` 无对应 `Field`；有 `Field` 无对应 `Attribute` |
| types | 长度/精度/scale 的各种写法，包含一个写成字符串的非法数字（如 `length="many"`） |
| legacy | 旧版元素名（如 `Column` 代替 `Attribute`）或旧属性名（如 `Entry_Name`） |
| large | 数量足够触发网格布局多个行/列，最好含 2–3 条关系 |

## 写完之后我会做什么

1. `node --experimental-strip-types scripts/erwin-probe.mjs <文件>`：打印读到的
   版本、实体数、每个实体前几个属性/字段名、以及 `skipped` 列表——先用它确认
   别名表能覆盖真实元素名，再写断言。
2. 依据 probe 结果决定：补齐别名表（只加真实出现过的名字，不猜）、修读取器、
   或把该项记为「不支持 + 报告」。
3. 跑 `node --experimental-strip-types scripts/erwin-snapshot.mjs <文件>`
   生成 `<scenario>.expected.json`（默认写在同目录，`--out` 可改路径），人工复核后提交。
4. `samples.test.ts` 对每个文件断言：不抛错、实体/字段计数 > 0、每条 `skipped`
   都有 `path`/`sourceName`/`reason`、没有 `Entity`/`Attribute`/`Field` 被误报为
   `unknown-element`（这一条就是「真实文件能被认出来」的判据）、导入后的每个物理
   字段都有类型，并且导入出的 diagram 与文档投影的表名一致。

## 脱敏

如果样本含客户库表名，请说明是否要脱敏（把表名/字段名替换为 `t1`/`f1` 之类）。
脱敏后的文件仍能检验结构；只需在 `<scenario>.notes.md` 里写一句「已脱敏，原为 N 张表」。
