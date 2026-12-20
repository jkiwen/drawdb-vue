# P8 — the import wizard, the merge and the audit

**Status:** ✅ 已完成（2026-10-31，分支 master）
**设计稿：** [`docs/import-and-merge-design.md`](../../import-and-merge-design.md)（裁决 Q1/Q2/Q3 已写入 §10）

## 目标

把「解析一段文本然后替换整张图」改成一条可校验、可决策、可回溯的流水线：

- 四个入口（菜单 / 工具栏 / 拖拽 / 宿主 API）都进同一个向导；
- 解析 → 结构 → 语义 → 合并预检四级门禁，阻断项必须处理；
- 用户决定导入到**新图**还是**当前图追加合并**，冲突**逐项裁决**（无默认）、表**可按需勾选**、域**确认才注册**；
- 一次导入 = 一条可撤销的历史 + 一份 `ImportSession` 审计（随图序列化、可导出、可对照）。

## 关键设计锚点

- **三个纯函数一个写入口**：`buildImportSource` / `planImport` / `applyImport`；只有 `applyImport` 写文档，写一次历史（`ImportCommand`，描述如 `Import erwin XML (append 12 tables)`）。
- **合并时全部 id 重建**：一次 `remapDiagram(source, idMap)` 覆盖 `IndexColumn.fieldId`、`UniqueKey.columns`、`Relationship.startFieldId/endFieldId/fields[]`、`ForeignKey.relationshipId`、`LogicalAttribute.fieldId`、`View.baseTableId`。
- **宽松但不静默**（延续 P7）：修复模式下阻断项转 `ImportSkip` 并写图的 `invalidMarkers`，图仍可打开。
- **Q1**：冲突不预选、未决策则不能继续；批量动作是显式按钮。
- **Q2**：②/④ 均可按表勾选；未选表的列/键不导入，跨向未选表的关系记 `info` 跳过。
- **Q3**：域随图进入 `Diagram.domains`（图级自定义逻辑类型，见 P7 裁决）；若还要把它们注册进 SDK 的 `type-scope` application 层，则在报告里逐个勾选、默认不勾。同名域之间的冲突另按 2026-10-30 裁决由用户逐项选（见文末「追加裁决」）。
- **大图**：`applyImport` 只做一次整份快照（`before/after`），不为每个对象单独建命令；>500 表时用分块进度（P8c）。

## 现状代码事实

- `packages/sdk/src/components/Dialogs/ImportDialog.vue`：`apply()` 手工分派 `importSQL(src, database)` / `importErwinXml(src, {database})` / `parseDBML(src, {database})` / `JSON.parse`；`confirmImport()` → `diagram.setImportedDiagram(parsed)`。
- `packages/sdk/src/stores/diagram.ts:84-93` 的 `setDiagram()` 会**逐键删除再 assign 并 `history.clear()`** —— 替换不可撤销，这正是要改掉的。
- `packages/sdk/src/composables/editor-menu.ts:71-79` 只有 `file:import-sql` / `file:import-json` / `file:import-erwin`；`packages/sdk/src/components/Toolbar/ToolbarFile.vue:23` 的 `file:import` **没有 case**（按钮是死的）；`Header/types.ts:30-32` 没有 DBML 导入项。
- 导入器签名：`importSQL(sql, database, options)`；`parseDBML(source, { database, title })`；`importDiagramJson(source, options)`（JSON 坏时抛 `ImportError("json.parse_failed")`）；`importErwinXml(source, options) → { diagram, report }`。
- 校验入口：`packages/core/src/validation/index.ts` 导出 `validateDiagram`（`DiagramIssue[]`，`ValidationOptions.severity` 是等级下限）、`lintDialect`（12 个 `DialectDiagnostic`）、`isDefaultValid`、`resolveDefaultKind`；`packages/core/src/models/invariants.ts` 有 `validateTableInvariants` / `validateRelationshipInvariants`；`packages/core/src/validation/key-rules.ts` 有 `checkKeys`。
- 位置工具：`packages/sdk/src/utils/placement.ts` 的 `centreOfViewport` / `placeAt` / `cascadeShift`；视口测量走 `composables/canvas-viewport.ts` 的 `measureViewport()`。
- 类型作用域：`packages/sdk/src/stores/type-scope.ts` 的 `registerDomain(domain, at = "application")`（按名字键控）、`replaceLayer`、`getSnapshot`。
- 序列化：`packages/core/src/serialize/{types,export,import}.ts` 三处需携带 `Diagram.imports`。

## 任务（TDD：先写失败测试，再实现）

### Task 1 — 来源读取
`packages/core/src/import/types.ts`（`ImportFormat`、`ImportSource`、`ImportIssue`、`ImportSkip`、严重度）与 `source.ts`（`buildImportSource(raw, options) → ImportSource`）。
测试 `import/source.test.ts`：四种格式各自成功；解析错误被收成 `{level:"error", code}` 而不是抛出；计数正确；erwin 的 `report` 原样带出。

### Task 2 — 验证门禁
`packages/core/src/import/validate.ts`：`validateImport(source) → ImportIssue[]`，合并结构不变量、`checkKeys`、`validateDiagram`、`lintDialect`；`blockingIssues(issues)`；`repairMode(issues) → ImportSkip[]`。
测试：坏索引列报 `index.unknown_field` 且算阻断；无主键只算 warning；方言不可表达算 warning；修复模式把阻断项转 skip。

### Task 3 — 合并计划
`packages/core/src/import/plan.ts`：`planImport(source, target, decisions) → ImportPlan`，含目标判定（空图/非空/只读）、冲突探测（表/列/键/关系/便笺区域）、表勾选过滤、域勾选、域冲突（`domainConflicts()` 的 `DomainConflict`）与用户裁决（`DomainDecision`）、`status: "ready" | "blocked"`（Q1：有未决策冲突即 blocked）。
测试：空图推荐 current；非空图列出冲突且 `blocked`；逐项决策后 `ready`；未勾选的表不进 `adds`，跨向关系记 info。

### Task 4 — 合并执行与重映射 ✅（2026-10-31）
`packages/core/src/import/apply.ts`：`remapDiagram(source, idMap)`、`applyImport(target, plan) → { diagram, session }`（不改入参，返回新文档）。
测试：追加 12 表后现有对象 id 不变、导入侧 id 全变；键/索引/关系/`foreignKeys` 的引用全部指向新 id；PK 冲突时保留现有主键并记 warning。

### Task 5 — 历史与审计 ✅（2026-10-31）
`packages/core/src/commands/import-command.ts`（`ImportCommand(diagram, before, after, label)`）；`packages/core/src/import/audit.ts`（`buildImportSession(...)`）；`Diagram.imports?: ImportSession[]` + 序列化三处往返。
测试：undo 精确回到导入前；`imports` 往返；旧档缺省为空数组。

### Task 6 — 向导 ①②（来源与报告）✅（2026-10-31）
`packages/sdk/src/components/Import/ImportWizard.vue` + `ImportSourceStep.vue` + `ImportReportStep.vue` + `import.module.css`。
测试：四格式入口；报告按级别筛选、计数、导出；域勾选默认不勾并影响 `plan`；同名域有冲突且未裁决时 `status === "blocked"`，补齐 `DomainDecision` 后变 `ready` 且 `mergeDiagramDomains()` 的 `undecided` 为空。

### Task 7 — 向导 ③④⑤（目标、冲突、执行）✅（2026-10-31）
`ImportTargetStep.vue`（空/非空/只读三种盘点 + 新图/当前图/替换三选）、`ImportConflictStep.vue`（无默认、未决策禁用下一步、表勾选）、`ImportApplyStep.vue`（执行、结果、`import-result-focus` 选中并居中、`import-result-audit`）；`packages/sdk/src/stores/import-session.ts`（Pinia store 承接向导状态）。
测试：非空图默认追加且提示未保存修改；未决策时 `import-next` 禁用；执行后 `history.canUndo` 为真且 undo 回到导入前；结果页聚焦新表。

### Task 8 — 入口接线、i18n 与收尾 ✅（2026-10-31）
- `editor-menu.ts` 合并为 `file:import`（无格式）+ 保留四种带格式的键；`Header/types.ts` 增 **Import DBML**；`DrawDBEditor.vue` 的 `onMenu` 打开向导；画布 `drop` 监听（`.sql/.dbml/.json/.xml`）；SDK options 增 `onImport?: (request) => boolean`（宿主接管）。
- `Dialogs/ImportDialog.vue` 退役（向导取代），迁移其测试。
- i18n：`import_*` 新键写入 en，按既有流程落到 51 个 locale。
- 文档：设计稿 §10 裁决记录、`progress.md`、`docs/designer-ui-redesign-discussion.md` §12.10。
- 门禁：五个 typecheck 程序、`run-tests.mjs`、e2e、`turbo run build`。

## 风险与取舍

1. **`ImportCommand` 的整份快照**：>500 表时一次深拷贝约 10–20 MB，P8b 先接受；P8c 再评估增量 patch。
2. **e2e 影响**：现有 `dialogs.test.ts` 的导入用例全部要迁到向导；`storage.spec.ts` 的 JSON 导入也要改路径。
3. **300 行守卫**：向导必然拆成 4 个步骤组件 + `import.module.css`；`DrawDBEditor.vue` 已接近上限，入口接线优先放进 `composables/`。
4. **不弱化断言**：迁移测试时保留原有用例的语义（如"导入后图里有 1 张表"），只是换入口。

## 追加裁决（2026-10-30）：域名冲突由用户裁决，没有优先级规则

评审裁定：两个图各自定义了同名域时，**不冲突的部分直接合并，冲突的部分交用户在向导里逐项裁决**（`DomainDecision{name, kind, database?, side}`），不存在「图内优先」或「导入优先」的规则。`packages/core/src/import/domains.ts` 已按此实现：

- `domainConflicts(mine, theirs)` 列出族 / 参数 / 同方言规格三类冲突；
- `mergeDiagramDomains(mine, theirs, decisions = [])` 只合「一致或仅一侧有」的部分，每条未裁决的冲突进 `undecided`；`undecided` 非空时**不得**应用合并；
- `idMap` 把导入侧域 id 重指到合并后的域，`notes` 记录自动补入的方言。

Task 3 要把 `undecided` 原样带进向导的决策步（未清空则下一步禁用），Task 4 的 apply 消费 `idMap` 与 `decisions`，并在报告里带上 `DomainMergeNote` 与最终的裁决记录。
执行偏差记录

### Task 5（2026-10-31，提交见 git log）

- `ImportCommand` 的签名落成 `ImportCommand(diagram, next, label = "Import")`：`before` 由命令在**执行时**自己快照，而不是由调用方传进来。理由：调用方在 `planImport` 与"用户点执行"之间隔着几步界面，期间图可能已变；构造时快照会让 undo 回到一个从未在屏幕上出现过的状态。整份深拷贝的代价（>500 表约 10–20MB）按计划风险 1 接受。
- `buildImportSession(...)` 落成 `createImportSession(...)`（配 `countsOf`、`subjectOf`、`diffSessions`、`appendImportSession`；其中 `countsOf` 是 `import/audit.ts` 的内部 helper，不从 `@drawdb/core` 根入口导出）。命名按"从一份 plan 造一份记录"来，`failed` 的会话不带 entries（错误单独在 `error` 里），`aborted` 保留 entries——"看过并放下"本身是决策。
- `ImportSession`/`ImportAuditEntry` 的类型放在 `packages/core/src/models/import-session.ts`，不放 `import/audit.ts`：`models/diagram.ts` 要引用它，而 models 不能反向依赖 import 层。
- 旧档缺省不是 `[]` 而是**保持 undefined**（`serialize/import.ts` 只在读到合法会话时赋值）：`imports === undefined` 表示"这张图从没被导入过"，比每份文档都带一个空数组更贴近事实，序列化往返测试按此断言。
- `diffSessions()` 用 `code` 的多重集差，不看 message（同一 code 的文案会随 i18n 变，不该算作"变了"）。

### Task 6–8（2026-10-31，提交见 git log）

- **Task 6/7 的五个步骤落成 `IMPORT_STEPS = ["source","report","target","conflict","apply"]`**：`apply` 不是「执行」步而是**结果**步——执行按钮在 Decisions 步（`import-apply`），成功后跳到 Done。这样「执行」与「看结果」分开，undo 提示才有地方显示。原计划的 ③④⑤ 因此是 target / conflict / apply(结果)。
- **`applyImport` 只服务「并进已有文档」**：`targetKind === "new"` 时它返回 `applied: false`，store 自己用 `cloneDiagram(source.diagram ?? createEmptyDiagram())` 造新图。理由：新图分支没有「合并」可言，硬塞进 apply 会让它同时承担两种语义。
- **`structuredClone` 不能拷 Vue 的 reactive 文档**（`DataCloneError`）：`packages/core/src/import/clone.ts` 的 `cloneValue`/`cloneDiagram` 用 JSON 深拷并按需还原 `Date`；`ImportCommand` 的 `before` 只做一层 `copy()`（import 建的是新文档，旧数组不会再被改），深拷留给 `next`。
- **旧 `Dialogs/ImportDialog.vue` 退役**（258 行删除）：`EditorDialogName` 去掉 `"import"`，`editor-menu.ts` 增 `openImport(format)`，向导是唯一入口。迁移掉的测试：`dialogs.test.ts` 里 ImportDialog 的整段 describe 与 `EditorDialogs` 的两例（改成 preview 两例），菜单键的断言改到 `editor-menu.test.ts` 与 `dialogs.test.ts` 的向导断言。
- **i18n：57 个 `wizard_*` 键**（en 586 → 643），50 个 locale 由三路 subagent 并行翻译，全部 `keys === 643`、占位符 `{count}/{format}/{database}/{name}` 原样保留；只剩 SQL/DBML/erwin XML 这类技术词与部分同形词（fr `Tables`、de `Info`）与英文相同。
- **四个入口**（详见设计稿 §9.2）：菜单（五个键）、拖拽（`@drop` → 直接落报告步）、宿主 API（`openImport(format, seed?)` + `onImport?` 钩子）；**不设独立工具栏按钮**——File 组与菜单同一份数据。
- **新增 `packages/sdk/src/composables/use-import-entry.ts`**：把 `openImport`/`onDrop` 从 `DrawDBEditor.vue` 移出（该文件一度涨到 317 行，触发 300 行守卫）。
- **验证**：core 515 + sdk 1385 pass；五个 typecheck 程序 0 错；`turbo run build` 4/4；浏览器 1440×1100 走完 SQL 导入（报告 1 表 → 当前图 → 无冲突 → Done「3 table(s) are in the diagram.」）与 erwin/DBML 入口，控制台无错误。
- **遗留（P8b 候选）**：`importSql(sql)` 这个既有 API 仍直接替换整图、不走向导（保留兼容，文档标注为低层解析）；拖拽抢 `drop` 事件的边界情况只在设计稿里写明，未加宿主的 `stopPropagation` 示例。
