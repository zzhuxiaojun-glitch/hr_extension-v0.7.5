# Changelog

## v0.7.5

### Refactor

- **badge + 色带改回彩虹色**（[#32](https://git.keiten-jp.com/hr_bot/hr_extension/-/issues/32)）: 暖色系视觉偏暗，改回彩虹色（红→橙→蓝→绿→灰）。对标档位统一逻辑保留（中外同水平 = 同颜色），仅换色值。

### Docs

- **README 加安装步骤**：新增「安装（开发者模式）」章节，详细说明从 Release 下载安装、源码构建安装、插件更新三种方式；更新功能描述（色带、拖动、候选 swap）；路线图补齐 v0.6.4–v0.7.4；测试计数 265→259。

## v0.7.4

### Refactor

- **badge + 色带统一暖色系，按对标国内档位着色**（[#32](https://git.keiten-jp.com/hr_bot/hr_extension/-/issues/32)）: badge 颜色从中外两套逻辑（domesticTag / QS 区间各自映射）统一为按「对标国内档位」着色。颜色从红橙蓝绿改为暖色渐变：深红(顶尖985) → 红(985) → 橙(211) → 琥珀(一本) → 暗金(本科)，深=强 浅=弱。国外院校优先用 `equivalentCn` 字段决定颜色，fallback 到 QS 区间。色带渐变同步改为暖色系。CMU(QS#52 对标985) 和中国 985 现在都是红色 badge。

## v0.7.3

### Refactor

- **tooltip 色带 badge 颜色对齐 + 分区映射**（[#30](https://git.keiten-jp.com/hr_bot/hr_extension/-/issues/30)）: 等级色带从对数映射改为分区映射——红(4-18% 985/QS≤50)、橙(20-30% QS51-100)、蓝(33-48% 211/QS101-300)、绿(52-66% 一本/QS301-500)、灰(72-88% 本科/QS500+)。badge 颜色与色带指针位置严格对齐：985 badge 红色 → 指针在红区，QS#52 badge 橙色 → 指针在橙区。顶尖区窄（稀缺感），中游区宽，底部展开。

## v0.7.2

### Features

- **tooltip 右侧等级渐变色带**（[#30](https://git.keiten-jp.com/hr_bot/hr_extension/-/issues/30)）: tooltip 右边新增 8px 垂直渐变色带（深红→红→橙→蓝→绿→灰），白色三角标记当前院校位置。中国院校按 domesticTag + nationalRank 定位，国外院校按 QS 排名定位，fallback 到 tier。无需额外文字，视觉即可判断等级。

## v0.7.1

### Bug fixes

- **tooltip 拖动事件监听器泄漏**（[#26](https://git.keiten-jp.com/hr_bot/hr_extension/-/issues/26)）: `makeDraggable` 在 `document` 上注册的 `mousemove`/`mouseup` listener 在 tooltip 移除时未清理，每次划词都累积。修复：`removeTooltip` 时调用清理函数移除 document 级 listener。

## v0.7.0

### Bug fixes

- **tooltip 候选切换后 alternatives 未更新**（[#24](https://git.keiten-jp.com/hr_bot/hr_extension/-/issues/24)）: 点击候选院校切换后，alternatives 列表原封不动传递，导致新主结果显示为自己的候选。修复：切换时 swap——旧主结果加回候选，新主结果从候选移除。

### Features

- **tooltip 支持拖动定位**（[#25](https://git.keiten-jp.com/hr_bot/hr_extension/-/issues/25)）: header 区域（badge + 校名）作为拖动手柄（cursor:move），支持 mousedown/mousemove/mouseup 拖动。not-found tooltip 整体可拖。拖动不影响内部按钮点击。

## v0.6.9

### Bug fixes

- **popup/tooltip 点击无法打开侧边栏**（[#22](https://git.keiten-jp.com/hr_bot/hr_extension/-/issues/22)）: popup 发 `OPEN_SIDE_PANEL` 消息时 `sender.tab` 为 undefined（popup 不是 content script），导致 `sidePanel.open()` 从不执行。修复：popup 先 `tabs.query` 获取当前 tab ID 附带在消息里，background 优先用 `sender.tab?.id`，fallback 到 `message.tabId`。同时 `content.ts` 补齐 `equivalentCn` 字段透传，tooltip 的「对标国内」与侧边栏一致。

## v0.6.8

### Refactor

- **tooltip 字体 & 容器放大**（[#19](https://git.keiten-jp.com/hr_bot/hr_extension/-/issues/19)）: 划词悬浮 tooltip 各级字体上调 ~2px（12→14, 13→15），容器 maxWidth 360→400px / minWidth 240→280px，badge/按钮/备选按钮同步加大，与 sidepanel/popup 视觉统一。not-found tooltip 同步放大。

## v0.6.7

### Features

- **「对标国内」优先使用后端 equivalentCn 字段**（[#15](https://git.keiten-jp.com/hr_bot/hr_extension/-/issues/15)）: `getEquivalentCNLevel` 改为优先读取后端 `equivalentCn` 字段（single source of truth，hr_backend #83），null 时 fallback 到本地 QS/tier 计算（向后兼容旧版后端）。修复上智大学 QS #501 被错误标为"普通本科"（应为"211/双一流"）等 QS 排名偏差问题。`UniversityResult` 接口新增 `equivalentCn` 可选字段。

## v0.6.6

### Refactor

- **放大 popup/sidepanel 字体 & 优化 UI 可读性**（[#12](https://git.keiten-jp.com/hr_bot/hr_extension/-/issues/12)）: 整体字体上调一个 Tailwind 档位（`text-xs`→`text-sm`，`text-sm`→`text-base`），提升远视 HR 的可读性。popup 宽度 340→380px；院校等级 badge 加大（`text-xs`→`text-sm` + 内边距）；院校名 `text-sm`→`text-base`；Row value 加 `font-semibold`；聊天气泡、输入框、按钮同步放大；辅助文字（版本号、footer）从 `text-[10px]` 升到 `text-xs`。

### Features

- **popup 加许愿入口**（[#13](https://git.keiten-jp.com/hr_bot/hr_extension/-/issues/13)）: 不查院校也能直接打开侧边栏许愿 tab。popup 底部新增「💡 功能许愿」按钮，仅当 backend discovery 检测到 wish agent 可用时显示（feature gate）。`background.ts` 的 `OPEN_SIDE_PANEL` 消息扩展 `targetTab` 字段，写入 `pendingTab` session storage；sidepanel `tryRead` 和 `onStorageChange` 同时处理 `pendingTab`，收到 `wish` 时切换到许愿 tab，university chat 不受影响。

### Chore

- **空 catch 块加 console.error + background.ts 类型断言改运行时守卫**（[#14](https://git.keiten-jp.com/hr_bot/hr_extension/-/issues/14)）: `openSidePanelAndClose` 和 `openWishSidePanelAndClose` 的空 catch 改为 `console.error` 记录错误；`background.ts` 的 `message.query as string | undefined` 和 `message.targetTab as "university" | "wish" | undefined` 改为 `typeof` / 值比较运行时守卫，消除不安全类型断言。

## v0.6.5

### Bug fixes

- **popup 回车关闭 + 缺少侧边栏入口**（[#11](https://git.keiten-jp.com/hr_bot/hr_extension/-/issues/11)）: 两个 popup UX bug 合并修
  - **Bug A**: 输入院校名按 Enter，popup 直接关闭而不是触发搜索。根因：`<button>` 默认 `type="submit"` + 手写 `onKeyDown` 没 `preventDefault()`，Chrome 扩展 popup 上下文下 Enter 触发隐式提交 → popup navigate 关闭。修复：包 `<form onSubmit>` + `e.preventDefault()` + `<button type="submit">`，canonical React 模式，移除手动 onKeyDown。
  - **Bug B**: popup 找到院校后没有 "💬 AI 深入分析" 按钮，无法从 popup 打开侧边栏跟 AI 聊，UX 跟 content script tooltip 不一致。修复：`UniversityCard` 接收可选 `onAskAgent` prop，卡片底部渲染按钮；点击 → `OPEN_SIDE_PANEL` 消息 + `window.close()`。背景 handler 已支持同步调 `chrome.sidePanel.open()` 保留 user gesture，不改。

## v0.6.4

### Bug fix

- **候补院校列表用原始 hover 关键字**（[#8](https://git.keiten-jp.com/hr_bot/hr_extension/-/issues/8)）: 以前划词 "交通大学"，主结果正确返回 **上海交通大学**，但 "不对？点击换一个" 候补列表却显示 **上海大学 / 上海中医药大学 / 上海体育大学** —— 因为 `fetchSiblings()` 用 `deriveAlternativePrefix(mainResult.name)` 派生了 **"上海"** 作为 suggest query，拉回同城无关学校。
  - 根因：`entrypoints/content.ts` 的 `fetchSiblings` 参数是**主结果名**，内部再从主结果派生前缀。用户语义（"交通大学"）被丢了。
  - 修复：`lookupAndShow` 里跟踪 `hitQuery`（命中主结果的那个 query —— 原始 hover 或 extract 出来的候选），传给 `fetchSiblings(query, mainResultName)`，直接 `/api/universities/suggest?q=<原始 query>` + dedupe 主结果自身。
  - 后端 `/suggest` 已做好国家 + QS + 国内排名排序（hr_backend v2.18.x / #48），前端只负责 dedupe + slice(0, 4)，信任后端顺序。
  - 效果：hover "交通大学" → 候补是 **西安交通大学 / 北京交通大学 / 西南交通大学**；hover "理工大学" → 候补是其他 "X 理工大学"；hover 完整全名也不再冒出同城无关学校。
  - Cleanup：删除 `lib/extract.ts` 的 `deriveAlternativePrefix` 函数及其单元测试（不再使用）。

### Tests

254 pass (删掉 `deriveAlternativePrefix` 的 12 个测试后净数，typecheck clean)

## v0.6.3

**纯 refactor 发布**——用户看到的 UI 100% 一致，只是源码质量提升。

### Refactor

- **消灭硬编码中文字符串**（[#4](https://git.keiten-jp.com/hr_bot/hr_extension/-/issues/4)）：散落在 `sidepanel` / `popup` / `tooltip` / `badge` / `format` / `country-label` 里的 60+ 个中文字符串全部收敛到 `lib/i18n.ts` 的单一 source of truth。
  - 新建 `lib/i18n.ts` — homegrown 零依赖 i18n 脚手架（~280 行）
    - `Locale` type union（当前只 `"zh-CN"`，未来可扩展）
    - `t(key, params?): string` — 核心查询 + 未知 key safe fallback + `{n}` 占位符插值
    - `I18N_KEYS` typed const — 枚举所有 key 防拼写错，测试双向验证
    - `strings` 对象集中所有 locale 字符串，初始约 60 个 key 覆盖 app chrome / card labels / equivalent 对标国内 / country labels / tooltip / format 等所有 user-facing 场景
  - `lib/country-label.ts` / `lib/format.ts` / `lib/badge.ts` / `lib/tooltip.ts` / `entrypoints/popup/App.tsx` / `entrypoints/sidepanel/App.tsx` 全部改用 `t(key)` 调用
  - `tooltip.ts` 里的 innerHTML 拼接用 `escapeHtml(t(key))` 双保险（防 locale 字符串意外含 HTML 字符）
  - `lib/tooltip.ts` 的本地 `COUNTRY_LABEL` 字面量删除，改走 `getCountryLabel()`
  - 14 个新 `test/i18n.test.ts` 测试覆盖：happy path / 未知 key fallback / 模板插值 / `I18N_KEYS` 双向一致性 / CLAUDE.md 硬约束（equiv.* 不含 S/A/B/C/D 字母）

### 不在范围

- **"985" / "211" / "双一流" / "一本" / "本科"** 等中国教育部数据分类术语——这些是"数据名词"不是"UI 翻译对象"，在任何 UI locale 下都该保留原样
- 后端返回的 `name` / `aliases` / `intro` / agent metadata 等运行时数据不翻译
- 没有引入 react-intl / i18next 等重型库（包大小代价太大）
- 当前 locale 仍然**固定 zh-CN**，不动用户体验；未来加日语/英语只需 `strings['ja'] = {...}` + 改 `CURRENT_LOCALE` 来源逻辑

### Why

- Review / Audit 可读性：所有 user-facing 字符串一眼能看到
- 去重：之前 `COUNTRY_LABEL` 在 sidepanel / popup / tooltip 三处重复
- 拼写防错：`I18N_KEYS` 常量让错 key 在测试里被抓到（key 自我指向不存在的 value 就 fail）
- 为未来真正的国际化留接口——真要加 locale 时改 1 个文件，不用翻遍全源码

### Tests
- 251 → 265 (+14 i18n tests)

## v0.6.2

v0.6.1 hotfix — 修一个隐藏很久的"接口 != 实现"型 bug。

### Fixed

- **Side Panel UniversityCard 显示英文 name 不显示日文汉字 / 中文原名**：根因是 `lib/api.ts:lookupUniversity` 手动 destructure backend response 成 `UniversityResult` 时**漏了 `aliases` 字段**。`UniversityResult` 接口有 `aliases?: string[] | null` 声明（v0.5.1 #2 加的），但实现里没赋值，所以 `result.aliases` 永远 `undefined`，`pickDisplayName` 走 fallback path 返回英文 `name`。
  - 实际效果：Keio 应显示 `慶應義塾大学`，但显示成 `Keio University`
  - tooltip（独立路径，content.ts 直接传 aliases）一直是对的
  - 修法：`lookupUniversity` 的 destructure 加一行 `aliases: data.aliases ?? null,`
  - 5 个新 `test/api-lookup.test.ts` 测试覆盖 aliases 透传 + 全 enrichment 字段透传 + 404 / error 路径
  - typecheck 发现不了这种 bug 因为 `aliases` 是 optional 字段

### Tests

- 246 → 251 (+5)

## v0.6.1

v0.6.0 hotfix — 用户首次安装实测发现的两个 user-visible 问题。

### Fixed

- **`getEquivalentCNLevel` 加 tier fallback**：v0.6.0 后端 #38 把日本院校从 19 所扩到 92 所后，加进来的日東駒専 / 地方私立等冷门校（如日本大学 Nihon University）有 `tier` 字段但**没有 QS 排名**，原 logic 只看 `qsRank` → 直接 fallback null → tooltip / Side Panel / popup 完全不显示"对标国内"。现在 `qsRank` 为 null 时按 `tier` 映射：
  - tier=S → 相当于国内顶尖 985
  - tier=A → 相当于国内 985
  - tier=B → 相当于国内 211 / 双一流
  - tier=C → 相当于国内普通一本（覆盖日東駒専档）
  - tier=D → 相当于国内普通本科
  - QS 排名仍然优先（QS rank 和 tier 都存在时走 QS 路径）
  - **CLAUDE.md 硬约束保留**：输出文本绝不出现 S/A/B/C/D 字母（QS path + tier path 两条都覆盖测试）
  - 7 个新 `getEquivalentCNLevel` 测试覆盖 tier 5 档 + Nihon fixture + QS 优先 + 全档 letter check
- **Side Panel header 版本标签 2 行 + 去 commit hash**：v0.6.0 把版本标签从 `v0.5.2` 改成 `v0.6.0 · API v2.16.0 (96a1b759)` 共 36 字符 ~220px，加上左侧 segmented tabs 后 Side Panel 默认 350px 宽根本装不下，header 严重挤崩。改为：
  ```
  v0.6.1
  API v2.16.0
  ```
  字号 10px，右对齐紧凑布局。**hover tooltip 仍保留完整信息**（commit + startedAt）。popup 同步改。

### Tests
- 238 → 246 (+8 — 7 个 tier fallback + 修一个老 edge case)

## v0.6.0

累积 5 个 issue 的改动一次性发布（#1 / #2 / #3 / #5 / #6 + MR !16 / !17 / !18 / !19 followup）。minor bump 因为 #5 的 wish chat 是新功能。

### Added
- **多 agent Side Panel — 许愿聊天**（[#5](https://git.keiten-jp.com/hr_bot/hr_extension/-/issues/5)）：Side Panel 从单 agent 重构成 multi-agent 容器，支持通过 segmented tabs（🎓 院校顾问 / 💡 许愿）在院校查询和"功能许愿"之间切换。
  - **许愿流程**：对话式引导用户整理功能需求/bug/改进建议 → 后端 LangGraph wish agent 追问 → 确认后调用 `create_gitlab_issue` tool 自动创建 GitLab issue，前端渲染成功卡片（带 "打开 GitLab →" 链接）
  - **依赖 hr-backend v2.16.0+**（包含 wish agent）。通过 `GET /api/agent/` discovery 做 feature detection——wish agent 不在 backend 时自动隐藏 tab，**前端零改动自动启用**
  - **Agent-scoped chat state**：院校和许愿各自独立的对话历史和 loading state。Plan D 切院校时只清空院校对话，许愿对话完整保留
  - **许愿对话持久化**：`browser.storage.local` 存 7 天 TTL 的对话草稿，用户关闭 Side Panel 再打开自动 restore。debounce 500ms 写入避免频繁 IO
  - **Empty state**：许愿 tab 首次打开显示 emoji + description + 3 个 suggestedPrompts chip button（从 agent discovery metadata 动态拉）
  - **错误 UX**：网络/HTTP 错渲染红色气泡 + retry 按钮；tool 失败直接在 reply 里展示
  - **向后兼容**：backend 没有 wish 时 Side Panel 退化为原单 agent 体验（h1 "院校 AI 顾问"）
- `lib/agent-discovery.ts` — `fetchAgentList()` + `parseAgentDiscoveryResponse` + `AGENT_DISCOVERY_TIMEOUT_MS` 常量
- `lib/chat-storage.ts` — `saveChatHistory` / `loadChatHistory` / `clearChatHistory` / `isExpired` / `CHAT_TTL_MS` 常量
- `lib/agent.ts` 扩展 — `askAgentOneShot(agentName, messages, signal?)` 非流式调用（现有 `streamAgent` 继续给 university 用）
- `test/agent-discovery.test.ts` — 19 个测试（parse / network / fallback）
- `test/chat-storage.test.ts` — 19 个测试（roundtrip / TTL / corrupted / clear）
- `test/agent-oneshot.test.ts` — 10 个测试（happy / issue-created / URL / body / signal / 错误路径）

- **前后端版本标签**（[#3](https://git.keiten-jp.com/hr_bot/hr_extension/-/issues/3)）：Side Panel 和 Popup 的右上角版本标签现在同时显示插件版本和后端 API 版本，格式 `v0.5.2 · API v2.14.0 (5ec81ff7)`。hover 时显示完整信息（插件版本 · API 版本 · 后端进程启动时刻，用 `·` 分隔跨浏览器一致）。
  - 依赖 hr-backend v2.14.0+ 给 `/health` 新增的 `version` / `commit` / `startedAt` 字段
  - 完全向后兼容：连接失败时显示 "—"；老后端（无 version 字段）显示 "unknown"
  - 便于运维快速确认 "CI 跑成功但 service 跑老 tag" 这类部署问题
  - **3 秒请求超时**（MR !16 review followup）：后端无响应时不会让 UI 一直 loading
- `lib/health.ts` — `fetchBackendHealth` / `parseHealthResponse` / `formatBackendVersion` + 导出 `HEALTH_TIMEOUT_MS` 常量
- `test/health.test.ts` — 22 个测试覆盖新格式 / 老格式 fallback / 错误输入 / 显示格式化 / **网络层**（200/500/异常/AbortError/JSON 错/非 health shape/timeout 常量/AbortSignal 传递）

### Fixed
- **CI runner 环境**：GitLab runner 因 mise 升级 bun 版本导致 `bun: command not found`。`.gitlab-ci.yml` 用 `mise activate` 激活工具链，fallback 到 `${MISE_DATA_DIR:-$HOME/.local/share/mise}/shims`。mise / bun 未来升级 CI 零修改。

### Chore — MR !18 review polish ([#6](https://git.keiten-jp.com/hr_bot/hr_extension/-/issues/6))

打包 MR !18 review 的 5 条 worth-fix 建议一次性做掉（其它条目：AI 误报 / nitpick / 已有 issue #4 跟踪 → 跳过）：

- `saveChatHistory` 加 try-catch graceful failure（storage quota 超限时不阻塞 UI，`console.warn` 诊断）
- `askAgentOneShot` 内部默认 30s 超时（`AGENT_ONESHOT_TIMEOUT_MS`），即使调用者不传 signal 也不会 Promise 永久挂起。外部 signal 和内部 timeout 双保险合并
- `onStorageChange` 的 `Record<string, any>` 改严为 `Record<string, { newValue?: unknown; oldValue?: unknown }>`
- `COUNTRY_LABEL` 提取到共享 `lib/country-label.ts`（原 popup + sidepanel 各一份重复）+ `getCountryLabel()` helper
- `lib/agent.ts` 的 3 处 `/api/agent/...` URL 抽成 `agentEndpoint(name, streaming)` helper，base URL 变化时只需改一处

### Tests
- 161 → **238** (+77: health 14+8, wish chat 19+19+10, #6 polish +2+5)

## v0.5.2

### Fixed
- **Tooltip 视口边界 clamp**（[#1](https://git.keiten-jp.com/hr_bot/hr_extension/-/issues/1)）：在 BOSS 直聘等侧栏布局里，当选中的院校名贴近浏览器视口左/右/上/下边缘时，tooltip 会伸出视口被截断。现在 tooltip 渲染后会 measure 实际尺寸并 clamp 到视口内（距边 8px padding），保证头部 badge/院校名、备选按钮、"AI 深入分析"按钮全部可见。
  - 新增 `lib/tooltip-pos.ts` 纯函数 `clampTooltipToViewport(anchor, size, viewport, padding?)`，和 `lib/icon-pos.ts` 风格一致
  - 两个 tooltip 入口（normal / not-found）都先以 `visibility:hidden` 渲染再 measure+clamp，避免视觉抖动
  - 16 个新测试覆盖 happy path / 右下溢出 / 左上溢出 / 滚动页面 / 超大 tooltip / 自定义 padding

### Tests
- 145 → 161 (+16)

## v0.5.1

### Fixed
- **院校名显示用 CJK 原名**（[#2](https://git.keiten-jp.com/hr_bot/hr_extension/-/issues/2)）：tooltip / Side Panel / popup 不再把日本院校显示为英文 `Keio University`，而是优先显示日文汉字原名 `慶應義塾大学`。规则：
  - 中国院校：直接用 `name`（已是中文）
  - 日本 / 韩国 / 港台：`aliases` 里第一个含 CJK 汉字且不含日文假名的条目；找不到 fallback 英文 name
  - 欧美院校：英文 `name`；如 `aliases` 有简体中文译名则拼 `${name}（${cn}）`（等待 hr_backend [#39](https://git.keiten-jp.com/hr_bot/hr_backend/-/issues/39) 补齐欧美院校的中文 alias 后自动生效）
- Side Panel 自动触发的 Agent query 也改用 displayName，Agent 收到 `查一下 慶應義塾大学` 而不是英文译名，回答更准

### Added
- `lib/display-name.ts` — 纯函数 `pickDisplayName(row: UniversityResult): string`
- `test/display-name.test.ts` — 21 个 TDD 测试，覆盖 JP/KR/HK/TW/CN/US/UK + fallback + edge case（日文片假名排除、大小写 country、空 aliases 等）
- `UniversityResult.aliases` 字段声明（后端一直返回但前端类型之前没 declare）

### Tests
- 124 → 145 (+21)

## v0.5.0

### 🎨 Rebrand
- **更名为 HR 助手**：manifest name / description、package.json description、README 标题、CLAUDE.md Project Overview 全部统一成「HR 助手」。面向未来扩展，不再强调单一"院校查询"定位。repo slug `hr_extension` 保持不变。
- README 重写：更新功能介绍 / 路线图 / 安装说明，列出院校模块之外的未来方向（简历解析、BOSS 直聘集成、面试记录等）

### 🚀 Release Automation
- **release job 切换到 Generic Package Registry**：上一次 v0.4.4 发布时 release asset link 指向 `jobs/<id>/artifacts/raw/...`，匿名用户（未登录 GitLab）会被 302 到登录页而看不到 zip。改成先用 `curl --upload-file` 把 zip 推到 `/projects/:id/packages/generic/hr-extension/<version>/...`，再用 package URL 做 release asset link。对 private 项目来说 package 仍需登录（和 artifact 一样），但好处是 package 不会像 artifact 那样 30 天后过期，更适合长期引用。
- 同时修复 v0.4.4 release 的 asset link：手动上传了 v0.4.4 zip 到 generic package registry，并把 release 的 link 切到新 URL

## v0.4.4

### Fixed
- **CI Release Job**：修复 tag push 之后 release job 持续失败的 bug。根因是 GitLab 服务器 `external_url` 配置是 `http://`，导致 `$CI_API_V4_URL` 注入为 http，nginx 对 HTTP POST `/releases` 返回 404。修法：在 release job 里用 `sed` 强制把 URL scheme 换成 `https://`。同时加 `GITLAB_TOKEN` 存在性检查，缺失时立即 fail fast 而不是悄悄 fallback 到无权限的 `CI_JOB_TOKEN`。

### Chore
- **Gitflow 一致性恢复**：把 2026-04-10 迁移期间直接落到 main 的两个紧急 commit 回灌到 develop（MR !1 / !2），恢复 feature → develop → main 的严格流程
- **Webhook 去重**：删除 hr_extension 项目上残留的重复 webhook (hook 103)，保留 hook 104；修复 push 时 Telegram 收到双份 "AI Review Starting" 通知
- **.gitignore 补齐**：加入 `.claude/` / `.env` / IDE 目录
- **文档**：新建 `docs/SESSION-2026-04-10-CLEANUP.md` 记录迁移收尾 postmortem；更新 `BACKEND-DEPENDENCIES.md` / `CLAUDE.md` 同步最新阻塞状态

### 插件功能
- 无改动（纯工作流 / 发布自动化修复版本，验证 CI release pipeline 端到端可用）

## v0.4.0

### Added
- **划多容错**：选词包含网页 badge 文字（如 "西北工业大学 S (985/QS50)"）时，自动用正则提取 `[\u4e00-\u9fa5]+大学/学院` 等模式，找到完整院校名后查询
- **划少容错**：找不到时调 `/api/universities/suggest` 拿 top 5 候选。Tooltip 显示最匹配的院校信息，下方显示 "🔁 不对？点击换一个" + 4 个备选按钮
- **`lib/extract.ts`** — `extractUniversityCandidates()` 纯函数，支持中/英/日大学名 + 全大写缩写 (16 个 TDD 测试)
- **`lib/api.ts`**:
  - `lookupUniversityWithFallback()` — 多重 fallback 链
  - `suggestUniversities()` — 调用 suggest API（后端 issue #30）
- **`entrypoints/background.ts`** — 新增 `SUGGEST_UNIVERSITIES` 消息处理
- Tooltip 支持 `alternatives` 参数渲染备选按钮列表

### 后端依赖
- 划多容错 — **完全前端**实现，立即可用
- 划少容错备选 — 依赖后端 issue [#30](http://git.keiten-jp.com/hr_bot/hr_backend/-/issues/30) `/api/universities/suggest` 端点
- 后端没部署前，划少时仍显示"未找到"

### 测试
- 总测试数：92 → 108 (+16)
- `test/extract.test.ts` — 16 cases (中英日 + 全大写缩写 + 边界)

## v0.3.2

### Fixed
- LangChain 序列化消息格式解析（`kwargs.content`），修复 Side Panel chat 显示空白

## v0.3.1

### Added
- **国内排名显示** — 中国院校的 tooltip 和 Side Panel 信息卡显示"国内排名 第 N 名"
- 数据来自后端 issue [#28](http://git.keiten-jp.com/hr_bot/hr_backend/-/issues/28) 的 `nationalRank` 字段（基于软科 BCUR）
- `lib/format.ts` 新增 `formatNationalRank()` 函数（4 个 TDD 测试）
- `UniversityResult` 类型增加 `nationalRank`, `nationalRankSource`, `shanghaiRankingScore` 可选字段

### 后端依赖
- Issue #28 完成后插件即可显示真实的国内排名
- 当前 API 不返回 `nationalRank` 字段，插件会优雅隐藏该行（向后兼容）

### 测试
- 总测试数：82 → 86 (+4)

## v0.3.0

### Added
- **数据更新时间** — Tooltip 和 Side Panel 信息卡显示"数据更新于 YYYY-MM-DD"
- **数据来源链接** — 信息卡右下角显示"来源 ↗"链接（来自 lookup API 的 sourceUrl 字段）
- **AI 信息源** — Side Panel chat 消息底部显示"📚 信息来源"列表，编号 + 标题 + 可点击 URL
- **`lib/format.ts`** — 通用日期格式化（4 个 TDD 测试）
- **`collectSourcesFromSteps()`** in `lib/agent.ts` — 从 stream 收到的 tool 调用结果中递归收集所有 URL，去重编号（7 个 TDD 测试）
- 流式 streamAgent 现在在结束时通过 `onDone(sources)` 返回信源数组

### Changed
- `UniversityResult` 类型新增可选字段：`lastUpdatedAt`, `sourceUrl`, `sourceType`
- `lookupUniversity()` 解析新字段（向后兼容，旧 API 无此字段不影响）
- `streamAgent` 签名变化：`onDone` 现在接收 `Source[]` 参数

### 后端依赖
- 后端 issue [#27](http://git.keiten-jp.com/hr_bot/hr_backend/-/issues/27) 完成后插件即可显示真实的更新时间和信源 URL
- 当前生产 API 还没返回新字段，插件会优雅降级（不显示这些区块）

### 测试
- 总测试数：71 → 82（+11）
- `test/lookup.test.ts` — formatLastUpdatedAt（4 cases）
- `test/agent.test.ts` — collectSourcesFromSteps（7 cases）

## v0.2.2

### Fixed
- "AI 深入分析" 按钮无响应 — `chrome.sidePanel.open()` 必须在 user gesture 上下文同步调用，修复了 background 里的异步 await 导致 gesture 丢失的问题
- Side Panel 用 retry polling 处理 storage write race condition
- Tooltip 按钮添加 mousedown stopPropagation 避免被外部点击 dismiss

## v0.2.1

### Changed
- 移除 `looksLikeUniversity()` 过滤，现在任何 2-40 字符选中都显示图标
- 未找到院校时显示"🔍 未在数据库中找到匹配院校"tooltip 而不是静默失败

### Added
- `lib/selection.ts` 抽出选中触发判断逻辑（8 TDD 测试）

## v0.2.0

### 重大变更：交互模式重构

**Before**: 划词立刻弹 tooltip（干扰阅读）
**After**: 划词显示 🔵 HR 图标 → 点击图标 → 弹 tooltip → 点击 "💬 AI 深入分析" → 打开 Side Panel

### Added
- **Floating icon trigger** — 选中院校名后旁边出现一个 HR 圆形图标，需点击才弹 tooltip
- **Side Panel UI** (`entrypoints/sidepanel/`) — Chrome 原生侧边栏，显示静态信息卡 + AI 聊天对话
- **Agent API 集成** — Side Panel 自动调 `/api/agent/university/stream`，流式显示 LLM 分析
- **Chat 输入框** — 用户可继续追问（v0.2.0 是单轮模式，每次发送独立调用）
- **`lib/agent.ts`** — Agent API client + SSE 解析 + `<think>` 块过滤
- **`lib/floating-icon.ts`** — DOM floating icon 渲染
- **`lib/icon-pos.ts`** — Icon 位置计算（纯函数，TDD 测试）
- **20 个新 TDD 测试**：
  - `test/agent.test.ts` — SSE 解析、消息历史构建、agent text 提取（15 cases）
  - `test/icon.test.ts` — Icon position 边界 clamp（5 cases）

### Changed
- `entrypoints/content.ts` — 完全重写，从立刻弹 tooltip 改为图标触发
- `lib/tooltip.ts` — 新增 `onAskAgent` 回调参数，渲染 "💬 AI 深入分析" 按钮
- `entrypoints/background.ts` — 新增 `OPEN_SIDE_PANEL` 消息处理，使用 `chrome.storage.session` 传递初始查询
- Manifest 添加 `sidePanel` 和 `storage` 权限

### 已知限制
- **多轮上下文**：v0.2.0 chat 是单轮模式，每次发送独立调用 Agent，AI 不记得之前的对话。
- 修复需要后端 API 扩展（accept messages array），见 [hr_bot/hr_backend#26](http://git.keiten-jp.com/hr_bot/hr_backend/-/issues/26)
- 后端 issue 完成后插件可升级使用真正的多轮对话

### 测试
- 总测试数：43 → 63（+20）
- 全部通过

## v0.1.3

### Added
- **几本批次显示** — 中国院校 badge 旁追加 (一本/二本)
- **对标国内** — 国外院校显示"相当于国内 顶尖 985 / 985 / 211 / 一本 / 本科"
- **学校一句话介绍** — 嵌入 ~80 所主流院校的本地字典 (`lib/intro.ts`)
- **别名映射** — MIT, UCL, NUS, HKUST 等常见缩写

## v0.1.2

### Added
- 国外院校"对标国内"显示行（功能与 v0.1.3 相同，但文案稍简）

## v0.1.1

### Changed
- **Display refactor**: 移除 S/A/B/C/D tier 标签和"顶尖/重点/优良"层级形容词
- **New badge logic**: 中国院校显示 985/211/双一流/一本/省一本/本科；国外院校显示 QS #排名
- Tooltip 和 Popup 同步使用新的 badge 显示规则
- 国家代码自动转中文（CN→中国，US→美国，JP→日本…）

### Added
- `lib/badge.ts` — `getDisplayBadge()` 和 `getUniversityHighlight()` 纯函数
- `test/badge.test.ts` — 21 个 badge 逻辑单元测试 (TDD)
- `bun:test` 测试框架支持
- `@types/bun` 类型支持

### Removed
- Popup/Tooltip 不再显示"评分 95 分"这类内部分数
- 不再使用 `tierLabel()` 和 `tierColor()` 显示文字（仍保留类型定义）

## v0.1.0

### Initial release
- WXT + React + TypeScript + Tailwind 项目骨架
- Content Script: 划词监听 + 大学名检测（中/英/日）
- Popup: 手动查询 UI
- Background Worker: 调 hr-backend `/api/universities/lookup`
- 调用生产 API `https://hrapi.keiten-jp.com`
