# dsh-local-qol 设计稿（v0.4.7）

> 最后更新：2026-12-22。本文只描述当前 v0.4.7 实现，旧 v0.2/v0.3 设计记录已移除。

## 1. 定位与命名

DSH 0.3.0 时代的本地 OpenAI 兼容 LLM 适配插件。零核心补丁、零 pi-ai patchfile，所有能力走插件公共缝：

- npm 包名 `dsh-local-qol`，版本 `0.4.7`。
- 插件 `name = 'local-qol'`。
- Provider 路由 id 默认仍是 `qwen38`（也可是配置里的 `provider` 数组）。保留这个旧 id 让存量会话、provider 引用和 `agent-default-model` 行继续解析。
- Turn 用量详情直接显示消息 `source.provider/model` 的原值，因此本适配器显示 `qwen38/<model>`，即使配置的模型来自其他家族；`qwen38` 是保留的 route id，不是模型身份，也不改变实际路由。
- 设置 namespace 仍是 `qwen38`，因为它是 profile 里的插件行 id；设置页自己的 slot id 是 `local-qol`。
- Agent preset id 保持稳定 `qwen38` 以兼容 v0.3.x 旧会话和 profile default（宿主无自定义 preset locale 支持；卡片和 session 共用短名 `Local mode`，描述固定为中英各一句，两种界面都可读，长度压在宿主卡片四行 clamp 内），loader 行 `preset-local`，preset 文件 `presets/local.patch.yml`；旧导出路径 `./presets/qwen38.patch.yml` 别名指向同一文件。
- 旧会话的遗留 preset id `qwen38-qol`（以及过渡版 v0.4.0 的 `local`）用 `scripts/migrate-session-preset.mjs` 备份后归一为 `qwen38`；普通 v0.3.x 的 `qwen38` 会话字节不变，无需重写。

## 2. 两个半边

| 半边 | 挂载点 | 文件 |
|---|---|---|
| Provider adapter | 插件根行 `qwen38` 的 `llm.registerAdapter()` | `src/index.js`、`src/adapter.js`、`src/wire.js` |
| Compaction backend | `qwen38` preset（显示名 Local mode）的 isolated compaction group 里的 `dsh-local-qol/backend` 行 | `src/backend.js`、`src/prepare.js` |

插件总入口 `src/index.js` 做五件事：解析并发布 live config 镜像给 compaction backend；关闭官方自动 Config 表单（插件自带设置页）；按可选 `attachments` 服务解析图片；按 live config 创建 adapter；监听 `loader/volatile-update`，配置快照变化时 `registration.replace()` 刷新模型目录。

## 3. 配置与多 profile

### 3.1 存储形状

`src/settings-section.js` 的 `Config` 是 cordis Config，每个用户可编辑叶子都是 `.volatile()`；`profiles` 整个 dict 作为一个 volatile 值。`sectionSchema()` 提供同形状的 plain schema 供解析与校验测试。

- 顶层字段：旧的单服务器表单，同时是**不可删除的默认 profile**。它保持原模型 id（例如 `DeepSeek-V4.1-Flash`），所以存量会话仍绑定它。
- `profiles`：`Schema.dict(profileForm()).default({})`。key 是稳定路由 id（形如 `local-mxq…`）；value 是该 profile 的完整服务器配置：`displayName`、`baseURL`、`model`、`apiKey`、`dialect`、`effortField`、`budgetField`、`contextWindow`、`maxTokens`、`thinkingBudgets`、`defaultThinkingBudget`、`defaultEffort`、`effortControl`、`thinkingLevelMap`、`includeUsage`、`summarize`，以及触发点 `compactTriggerAuto` / `compactTriggerTokens`（旧 `compactThresholdPct` 只读兼容）。
- `displayName` 仍是 Config 项，但设置页保存一律写空串，所以卡片和选择器标题直接用 `model`；patch/env 可给默认 profile 设定显示名。
- `resolveConfig(config, env)` 返回默认 profile 的解析结果，并返回 `profiles` map；每个自定义 profile 独立解析，附上 `id`。旧 `line` + `lines` 分线结构仍被配置解析器兼容，但设置页忽略它；默认 profile UI 保存会写 `line: ''` 关闭旧选择器。
- `validateSection(value)` 校验顶层与每个 live custom profile：dialect/routing 枚举、正整数几何、预算为正、`budget + 8192 ≤ output cap`、summary trim/pct 范围，以及每个 profile 的 `defaultEffort` 在自身预算键里。

### 3.2 默认值

- 几何：`contextWindow 131072`，`maxTokens 32768`。
- thinking budgets：low 2048 / medium 4096 / high 8192 / max 16384；隐藏兼容别名 xhigh 16384。旧 top-only xhigh map 向上展开到 high/max。
- 默认 effort medium；`effortControl` 默认 true；`thinkingLevelMap` 默认 `{}`；新配置触发点走 auto（存在旧 `compactThresholdPct` 50..99 时按等价手动 token 兼容）；summary trim 默认 strip / 5 turns / 2000 chars / capRatio 0.75。
- 触发几何：`G=wallGuard(W,O)`，auto `R=max(ceil(15%W), min(16384, ceil(25%W)), O+G)`，`T=W-R`；手动 `compactTriggerTokens` 必须 `1..W-O-G`。编辑 W/O/budgets/trigger 互不重写其他字段；只有几何无解/越界红字拒绝，`T < 50%W` 仅黄条提醒仍可保存。
- 环境变量优先 `DSH_LOCAL_QOL_*`，兼容读取旧 `DSH_QWEN38_*`。

## 4. Adapter 与多 profile 路由

### 4.1 目录

- `listModels(provider)` 返回默认模型 `{ id: config.model, name: config.displayName || config.model }`，再按 `profiles` 插入顺序返回每个自定义 profile `{ id: <profile key>, name: profile.displayName || profile.model || id }`，`inputModalities: ['text','image']`，重复 id 跳过。
- 因此 composer 的 `Local LLM` 子菜单直接列出所有 profile 别名；选某一行只把请求的 `options.model` 设成该别名，不改全局配置。

### 4.2 解析与请求

`#selection(model)` 是真正路由点：

- 若 `model` 等于自定义 profile key，选该 profile 的完整配置；wire 模型用 `profile.model`。
- 否则走默认顶层配置；wire 模型保留历史语义 `options.model || config.model`（未知 alias 仍按其原名发送，旧自定义模型值行为不变）。

`resolveModel(provider, model)`：

- 取上面选出的配置，返回 `context.contextWindow`、`defaultMaxTokens`、`inputModalities`、`toolUpdate: 'in-history'`。
- 档位梯始终是 `off/low/medium/high/max`，`defaultEffort` 来自该 profile。
- 只有 URL 非空才在后台跑一次 `/v1/models` 探测（按 profile + server + wire model variant 去重）；400/422 校验错误学到的 wire mapping 与 metadata 探测 mapping 都按 variant 存在 Map 里，不污染其他 profile。

`stream(options)`：

- 用选中 profile 的 baseURL、API key、dialect、thinkingLevelMap、effortField、budgetField、thinkingBudgets 组装请求。
- `buildQwenBody(options, fallbackModel, config, imageDataUrls, wireModel)` 的第五参数强制 wire model 给自定义 alias 用；options.model 仍是路由 alias。
- 探测/400 学到的映射只作用于对应 variant。
- adapter 的 `url` getter 保留默认配置 URL 供诊断/兼容；实际请求 URL 来自选中 profile。
- `#post` 只在普通对话（`purpose` 未设置）或 `auto-review` 且存在 `sessionId` 时，把原始 `sessionId` 字符串作为可选 `x-session-id` session affinity hint 附加到 HTTP headers，供支持该 header 的本地或网关后端使用。compaction、session-title、其他 purpose 和没有 `sessionId` 的请求不带它；主 POST 和重试都走同一路径，`/models` 探活不带。URL、body、模型参数、其他 headers 和流解析不变。

`imageRequestPricing(provider, model)` 按选中 profile 的 dialect 给价：llamacpp 钉 1536，NInfer 用 patch 公式，tabbyapi/omlx 返回 unknown。

### 4.3 目录热更新

`index.js` 的 advertised 快照含默认 provider/model/displayName/context/maxTokens/budgets/defaultEffort，再含每个 custom profile 的 `[id, model, displayName, contextWindow, maxTokens, thinkingBudgets, defaultEffort]`。Add/Edit/Delete/重命名 profile 后 `loader/volatile-update` 触发 `replace()` 重新发布目录；`effortControl` 不改变目录，不入快照。

## 5. Wire 语义

`src/wire.js` 把 harness 消息投影成 chat-completions JSON：

- `reasoning_effort` 的档位梯始终暴露给 DSH。
- `auxiliary = purpose === 'compaction' || 'session-title'`。
- `thinkingOn = !auxiliary && effort !== undefined && effort !== 'off'`。
- thinking ON：按 `thinkingLevelMap` 或 family hint/learned map 得出 wire effort，经 `effortField`（`top` / `kwargs` / `both`）发送，并写 `enable_thinking: true`。
- 预算帽只在 `thinkingOn && effortControl !== false` 时发送；`budget = thinkingBudgets[effort] ?? max ?? xhigh ?? 16384`，经 `budgetField`（`reasoning_budget_tokens` / `thinking_budget` / `none`）发送。
- `effortControl === false`：仍发所选 effort 名并保持 thinking，只省略 budget 帽；选 `off` 则禁用 thinking；auxiliary 始终强制 thinking off，有工具时 `tool_choice: 'none'`。
- 实验性 reviewer 覆盖只匹配 `purpose === 'auto-review'`：`reviewEffort` 默认 `inherit`（完全不覆盖 runtime 注入的 effort）；设为 `off` 时不发 reasoning 字段与预算，设为 `low`/`medium`/`high`/`max` 时沿用普通映射与对应 budget。`reviewMaxTokens` 默认未设或 `0`（禁用）；正整数时把该请求的 `max_tokens` 取原上限与它的较小值，超限由后端返回 `finish_reason=length`，DSH reviewer 随即 fail closed。其它 purpose 不读这两个字段。
- 流式/非流式同路；tool-roster 变更变为事实性 system note `Removed: …` / `Added: …`；developer text 原样保留；控制 token 字符串被清洗；assistant image 拒绝。
- usage 映射 `completion_tokens_details.reasoning_tokens` 到 reasoningTokens；compaction 请求 `max_tokens = max(options.maxTokens, config.maxTokens)`。

## 6. Compaction backend

`QwenLocalCompaction extends BasicCompactionEngine`；构造时保存未改动的 row baseConfig。

- `compactIfNeeded(agent, trigger, signal)` 每次从 base 重建配置。触发来源优先级：显式 `compactTriggerAuto:true` → auto token（按该 profile 的 W/O 算）；手动 `compactTriggerTokens>0`（Math.min 到 `W-O-G` 安全帽）；旧 `compactThresholdPct` 50..99（行为不变）；否则隐式 auto。所得比值 `T/W` 作为全局 thresholdRatio，`wallGuardTokens` 作为 headroomTokens；再为每个 custom profile 生成 exact `{provider, model:id, thresholdRatio, headroomTokens, maxTokens}` 的 `modelPolicies`。custom profile 的窗口/输出帽/触发 token 独立；默认 profile 作未匹配 route 的 fallback。
- wall guard `max(1024, min(output/4, (window-output)/4))`；fallback 10000。
- `summarize(input, agent, signal)`：按目标 profile 选 trim knobs 与 window geometry；推导 cap `min(window - prefill - 2048, max(floor, capRatio × prefill))`，`floor = max(row maxTokens, profile.maxTokens)`；无解在调用前带几何数字拒绝；custom target 的精确 policy maxTokens 写本次 cap，默认目标写全局 cap；trim 图片/reasoning/tool 输出后调用 stock `super.summarize()`，引擎负责 replay 与 checkpoint。
- 触发点 UI：absolute token，不再有百分比滑杆或 token 输入框。`?` 写明 auto 预留 = max(15%W, 最高16k且小窗口按25%缩小的下限, O+G)，手动滑杆范围 1..W−O−G，右侧值为滑杆上限。始终显示一行紧凑只读状态 `{pct}% · ~{T} / {W}`（如 `85% · ~891.3K / 1M`；不足 1M 用 K，达到或超过 1M 改用 M，`1048576→1M`、`2097152→2.1M`）。auto 模式不显示上限；标题右侧无文字标签的开关打开后，token 滑杆可调，状态实时反映滑杆（`compactTokenStatus`），并在同一行右侧显示 `滑杆上限 {max} tokens`（`W-O-G`）；滑杆右侧不再单放百分比。范围 `1..W-O-G`，状态显示用 `trigger.js` 的近似 K/M 格式。保存门：auto `T<=0`/`O+G>=W` 红字；手动超 `W-O-G` 红字；`T<50%W` 只黄条允许保存。字段不做任何自动重写/联动。
- preset 声明的 backend 行 `maxTokens: 24576`、`headroomTokens: 0`；实际 cap/guard 每轮由 backend 推导。
- preset 的 `tool-result-pruner` 使用尾部加权预算：`thresholdChars: 8192`、`headChars: 2048`、`tailChars: 3072`。只有文本超过 8192 码点才裁剪；结果保留首 2048 + 固定 39 码点 marker + 尾 3072，共 5159 字符，与 stock `4096/1024` 总量相同（issue #10）。
- 摘要帽测试覆盖窗口几何、预算护栏、NInfer 实际事故、per-profile policies 与 cap 推导。

## 7. 设置页 UI

官方 Models 页配方：

- 页面 gap 24、max-width 720；header gap 4，title 16/24 500，intro 14/22 tertiary；成功提示 12/18 success；列表卡片 border 0.5px settings-card-stroke + radius-lg + transparent；编辑态 `.qol-editor` 用官方 `--dsw-alias-bg-module-platform` 灰底 + radius-lg + 14/16 padding（无边框）；字段 label 12/18 500 secondary；hints 12/18 tertiary。
- 页面语言跟随 `locale` 部分（zh/en）。

列表页：

- 默认 profile 卡（默认标签，不可删除）+ custom profile 卡；卡片只显示 `displayName || model || id` 标题、baseURL 节点、编辑；custom 还有删除（确认行内显示）。
- 底部虚线整行 `+ 添加本地配置`；按钮用 `newProfileDraft()`：起步 llamacpp 方言、`effortField: 'top'`、`budgetField: 'reasoning_budget_tokens'`、factory starter 几何/预算、预算帽开、映射自动。
- 保存 custom：`{profiles: {[id]: toProfileRecord(draft, compactPct)}}`；默认保存：`toSavePatch(draft, compactPct)` 写顶层并清 `line`。保存成功回列表显示成功提示。
- 删除 custom：`ctx.remote.settings.mutate('qwen38', [{op:'unset', path:['profiles', id]}], revision)`；冲突/失败显示错误，成功刷新列表。
- 冲突（settings-conflict）按既有协议丢弃编辑并重新 load；默认-model 行同步只对默认 profile 的顶层 model 变化生效，custom save 不触碰 `agent-default-model`。

编辑卡：

- 主字段：`服务器地址`、`模型`（模型 id 同时作卡片/选择器名，保存清 `displayName`）；`baseURL` 非空路径不以 `/v1` 结尾时显示黄色非阻断提醒（`baseURLMissingV1`，保存仍允许）。
- 折叠的 `高级设置` 里：
  - API 密钥（密码输入 + 眼睛按钮；留空回退 env）。
  - 上下文窗口 + 输出上限 two-col。
  - `思考预算上限`（config key `effortControl`）开关，label/help 解释只控制 budget 帽；ON 时显示思考预算内联区（4 列 Field：low/medium/high/max），OFF 时隐藏预算并显示一句 output-cap 提示，手动映射仍保留。
  - `实验性评审器设置`：Advanced 内与其他布尔项同样的右侧 `Switch`（`qol-reviewField`），默认关；关时两个字段完全不渲染（`reviewEnabled:false`），保存强制写 `reviewMaxTokens:0`、`reviewEffort:'inherit'`。打开时 `reviewTogglePatch` 在无正数帽时填 `4096`，保留已有 effort 或正数帽，等待两帧布局后 `scrollIntoView({block:'nearest'})`，CSS `scroll-margin-bottom:72px` 留出 sticky footer。字段区 `qol-reviewBody`：`评审器输出上限` 无 placeholder 的可空数字输入；`评审器推理档位` 为短标签 `沿用/关闭/Low/Medium/High/Max` 的自定义 chevron 主题 select。开且帽为 0/空且档位为沿用会被保存门 `invalidReviewSetup` 拒绝，避免空转的 On 状态。默认设置不改 v0.4.5 的 wire body。
  - 手动 Effort 映射内联区：开关标签 `手动指定发送名 / Set sent names manually`；无可见 legend，上排/下排解释只在 `?` tooltip；四档对齐输入中未改名的档位用 grey placeholder 显示自己的原名 `low / medium / high / max`，模型提示只预填真正改名的档位（同名映射留空）；预算仍取所选档位。
  - 压缩触发点：一行只读状态 `85% · ~891.3K / 1M`（`.qol-triggerStatusText`）；标题右侧裸开关，无可见“手动”标签；auto 时仅此状态，不显示上限；打开后仅 `.qol-slider` token 滑杆，状态随拇指实时更新，并在同一行右侧显示 `滑杆上限 N tokens`（`.qol-triggerMaxNote`）；无数字输入框、无滑杆右侧百分比。早压缩黄条在下方。
  - 摘要保留图片 switch（默认 ON；关 = 摘要预填充图片换文本占位符）；保留近期思考（`?` 说明只裁摘要 prefill 的 thinking，回答/工具调用不动，0 全剥）/ 工具结果字数帽 two-col。错误留在灰卡内 footer 上方。
- 底部操作栏：官方 Models 风格 sticky `.qol-footer`（在灰卡内底部、margin 0 -16 -14、padding 12 16、border-top 0.5 border-l2、背景 module-platform）；左侧 `Button variant="outline"` Cancel（回列表丢草稿），右侧 `Button variant="primary"` Save（提交后回列表显示保存提示），两者 busy 时禁用。无顶部返回链接。
- 列表行操作：Edit 用官方 28px 描边紧凑按钮 `.qol-rowButton .qol-rowSecondary`（border-l3，hover interactive-bg-hover-solid）；Delete 用 `.qol-rowButton .qol-rowDanger`（红字透明底，hover interactive-bg-hover-danger）；禁用 opacity .4。

## 8. 迁移、升级与验证

- preset id 迁移脚本处理 v3/v4 concatenated zstd frames，先结构预检 torn frame，再逐文件备份并只改 session header 的 `agentPreset` 和 `agent-preset/selected` 事件里的遗留 `qwen38-qol`/`local` 为 `qwen38`；保持首帧只含 header 行、原始尾换行，round-trip 校验，幂等。
- 兼容：DSH 0.3.0-alpha.1..0.3.x（<0.4.0）用 v0.4.7（接口在已发布 alpha.1 与 rc.1..rc.4 上核对；运行实测 CLI 0.3.0-rc.2 与 DSH Desktop 0.3.0-rc.4 的 desktop profile）；0.2.2-alpha.2..rc.5 用 v0.3.10；更老宿主用 v0.3.3/v0.2.0。旧 profile 配置（顶层 + lines）解析兼容，普通 v0.3.x 会话保持 `qwen38` 不用迁移，仅很老的 `qwen38-qol` 会话需要归一。
- 测试：`node --test "test/**/*.test.js"` 覆盖 config/env/legacy、wire 各 dialect/effort/budget、adapter 路由/探测/重试/流协议、backend policies/trim/cap、client 校验/映射/profile API/配置落盘、built bundle smoke、preset 名册与迁移脚本。
- 测试（2026-12-22）：`node --test "test/**/*.test.js"` 234/234 通过（含尾部加权工具结果裁剪 preset 断言）。
- 既有 v0.4 实测（2026-12-17）：`build-client` smoke 通过；真实 HTTP mock server 验证 custom profile 的 wire URL/model/effort/budget；真实 3090 UI 验证 Add/Edit/Delete、卡片/选择器显示与 composer 切换、auto/manual token 触发与状态行（~K/百分比）、早压缩黄条与越界拒绝保存。
