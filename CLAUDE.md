# CLAUDE.md — HR Extension Project Instructions

## Project Overview

**HR 助手** — 面向 HR 日常工作的 Chrome 浏览器助手。当前版本聚焦院校快查 + AI 深入分析；未来会扩展到简历解析、候选人信息提取、面试记录、AI 辅助等更多 HR 场景。

基于 WXT + React 19 + TypeScript + Tailwind CSS。依赖 hr_bot/hr_backend 项目的 REST + SSE API。

**Repo slug 保留 `hr_extension`**，但用户可见的 name（manifest / package description / README 标题）是「HR 助手」——面向未来扩展，不要再叫 "University Lookup"。

## Security — Commit 安全规则

**绝对不要 commit 以下内容：**
- API Key、Token、密码（如 `glpat-*`、`sk-*`、Bearer token）
- `.env` 文件（已在 `.gitignore` 中）
- 任何包含 credentials 的配置文件

**敏感信息的正确存放位置：**
- 环境变量 → `.env`（gitignored）
- 本地个人配置 → `CLAUDE.local.md`（自动 gitignored）
- 代码中引用 → 只用 `import.meta.env.XXX`，不写真实值

**Commit 前检查：**
- `git diff --staged` 中不应出现 token、password、secret 等敏感字符串
- 如果误 commit 了敏感信息，必须立即轮换（revoke + regenerate），git history 无法安全删除

## Development Workflow

### Git Flow（严格执行）

```
feature/*  ──MR──▶  develop  ──MR──▶  main  ──tag v*──▶  自动 build + Release
```

- **main**: 生产就绪代码，protected（push=No one, merge=Maintainers）
- **develop**: 集成分支，protected（push=No one, merge=Developers+）
- **feature/***: 功能开发，完成后向 develop 发 MR
- **hotfix/***: 紧急修复，同时向 main 和 develop 发 MR

**绝对禁止：**
- 直接 push 到 main 或 develop
- 任何改动（包括文档、配置）都必须走 feature branch → MR
- 每个 MR 必须通过 CI 测试 + AI Review 后才能合并

### CI/CD（每次 push 自动触发）

- **所有分支 + tag**: `bun run typecheck` + `bun test` + AI Review
- **打 tag (v*)**: 测试通过后自动 `bunx wxt zip` + 上传到 GitLab Releases
- **GitLab Releases**: `https://git.keiten-jp.com/hr_bot/hr_extension/-/releases`

### Plan Mode

- 非 trivial 的功能变更（涉及超过 3 个文件）需要先进入 Plan Mode 对齐方案
- Plan 中应包含：要改的文件清单、测试策略、潜在风险
- 用户确认后再开始编码

### TDD (Test-Driven Development)

- Always write tests BEFORE implementation code (Red-Green-Refactor)
- RED: Write failing tests that define expected behavior
- GREEN: Write minimal code to make tests pass
- REFACTOR: Clean up while keeping tests green
- Run `bun test` after each change to verify

### Documentation

- **所有操作和修改完成后，必须全面实时更新相关文档和测试**
- 创建 MR 前和打 tag 前，检查所有文档和测试是否同步（测试计数、版本号、流程图等）
- When modifying features, update ALL related docs:
  - `README.md` — 用户面向的概览
  - `CHANGELOG.md` — 每个版本的改动
  - `CLAUDE.md` — 本文件（项目指令）
  - `docs/BACKEND-DEPENDENCIES.md` — 后端 issue 状态
  - `docs/OPENSOURCE-MIGRATION-PLAN.md` — 开源化计划
- Keep docs in sync with code — no stale documentation

### Git Commit Discipline

- **所有改动必须在 feature/* 或 hotfix/* 分支上进行**
- 开始工作前：`git checkout develop && git pull && git checkout -b feature/描述`
- Commit and push after each logical module or step
- Each commit must be independently reviewable
- Commit message format: `type: concise description`
  - `feat:` new feature
  - `fix:` bug fix
  - `test:` test additions/changes
  - `test+feat:` TDD — tests and implementation together
  - `docs:` documentation only
  - `refactor:` code restructuring
- Stage specific files (not `git add .`) to keep commits focused
- Push after each commit to keep remote up to date
- 完成后通过 GitLab API 创建 MR → develop，等待 CI + AI Review 通过后合并

### Issue-Driven Development

前端/协作者通过 GitLab issue 提需求，创建后自动 Telegram 通知。

**用户触发方式（对话中说）：**
- `"实现 issue #N"` → 直接执行实现（TDD 开发 + 自动创建 MR）
- `"看看 issue #N"` → 先读 issue 内容，讨论方案后再决定是否实现

**当通过脚本实现 issue 时，Claude Code 的行为：**

1. Issue 详情和模板字段已由脚本解析并提供在 prompt 中
2. 你已在正确的 feature branch 上（`feature/issue-{N}-{slug}`）
3. 严格遵循 TDD：先写失败测试 → 实现 → 重构
4. Commit message 引用 issue 号：`feat: add xxx (#N)`
5. 每次 commit 后 push 到 origin
6. 不要自己创建 MR — 脚本会处理

### GitLab AI Review 工作流

本项目和 hr_bot/hr_backend 共用同一个 webhook handler（hr-backend 的 `src/routes/webhook.ts`）。
GitLab webhook → hr-backend webhook handler → 调用中转层共享 API 完成 LLM review 和 Telegram 通知。

**完整自动化流程：**
```
push → CI → AI Review
  ├── LGTM (✅) → approve + merge → Telegram ✅
  ├── NEEDS_CHANGES (🔴) → Telegram 🔴
  │     → 用户在当前 Claude Code 对话里说"看 review"
  │     → Claude 拉取评论、修代码、push → 重新触发 review → 循环直到 LGTM
  └── 无 verdict (建议性意见) → Telegram ⚠️
        → 不自动 approve、不自动 merge
        → 用户手动评估后决定（合并 / 改代码 / 反驳）

tag push → CI → pipeline success → flipReleasedIssues
  → 自动把 status::in-develop 的 issue 翻成 status::released + close
```

**⚠️ 不使用 spawn / claude -p**：没有任何自动 spawn 子进程的机制，修复循环完全通过当前 Claude Code 对话人工触发。

**当用户说"看 review"或"check review"时：**

1. 用 GitLab API 拉取最近 MR 的 AI Bot 评论（token 从环境变量 `GITLAB_TOKEN` 读取）
2. 评估每条建议：🔴 必须改，🟡/💡 按需采纳，不合理的说明理由跳过
3. 合理的建议直接修改代码，commit 并 push（自动触发重新 review）

GitLab 项目路径：`hr_bot/hr_extension`
GitLab API Host：`git.keiten-jp.com`
API 调用方式：`curl -s --header "PRIVATE-TOKEN: $GITLAB_TOKEN" "https://git.keiten-jp.com/api/v4/projects/..."`

## Tech Stack & Conventions

- **Runtime**: Bun (not Node.js)
- **Framework**: WXT (Chrome 插件框架，基于 Vite，支持 HMR、自动 manifest)
- **UI**: React 19 + TypeScript strict mode
- **Styling**: Tailwind CSS
- **Markdown**: react-markdown + remark-gfm（支持 GFM 表格）
- **Test runner**: `bun:test` (not Jest/Vitest)
- **Package manager**: `bun install` (not npm/yarn)
- **Language**: TypeScript strict mode, ESM only

## Key Commands

```bash
bun install                      # 安装依赖
bun run dev                      # 开发模式（HMR）
bun run dev:firefox              # Firefox 开发模式
bun test                         # 运行所有测试 (124 tests as of v0.4.3)
bun test test/<name>             # 运行单个测试文件
bun run typecheck                # TypeScript 类型检查
bun run build                    # 生产构建到 .output/chrome-mv3/
bun run zip                      # 打包为 zip 到 .output/
```

## 安装到 Chrome / Edge

1. `bun run build`
2. 浏览器打开 `chrome://extensions/`
3. 开启右上角 **"开发者模式"**
4. 点击 **"加载已解压的扩展程序"**
5. 选择 `.output/chrome-mv3/` 目录

## Architecture Notes

- **WXT entrypoints** (`entrypoints/`):
  - `background.ts` — Service Worker，处理 LOOKUP_UNIVERSITY / SUGGEST_UNIVERSITIES / OPEN_SIDE_PANEL 消息
  - `content.ts` — Content Script，划词监听 + floating icon 触发
  - `popup/` — 浏览器图标点击的弹窗，手动查询 UI
  - `sidepanel/` — Chrome 原生侧边栏，AI 院校顾问聊天
- **lib/** (纯函数 + DOM 工具):
  - `api.ts` — hr-backend `/api/universities/lookup` 和 `/suggest` client，含 fallback
  - `agent.ts` — `/api/agent/university/stream` SSE client，含 LangChain 序列化解析
  - `badge.ts` — 985/211/QS 显示 badge 逻辑（中文/英文）
  - `intro.ts` — 嵌入式 ~80 所知名院校简介字典
  - `extract.ts` — 从划词文本提取院校名 + `deriveAlternativePrefix` 备选前缀
  - `selection.ts` — 划词触发判断（2-40 字符）
  - `floating-icon.ts` + `icon-pos.ts` — 划词图标 DOM 渲染 + 位置计算
  - `tooltip.ts` — DOM tooltip 渲染（含备选按钮、AI 深入分析按钮）
  - `format.ts` — 日期格式化、国内排名格式化
- **Side Panel chat**:
  - 用 `react-markdown` 渲染 AI 回复
  - `AbortController` 切换院校时取消进行中的 stream
  - 监听 `chrome.storage.onChanged` 实现自动切换（Plan D）

## API 依赖

调用 hr_bot/hr_backend 的 API：

| Endpoint | 用途 |
|---|---|
| `GET /api/universities/lookup?name=<>` | 单条精确/模糊匹配 |
| `GET /api/universities/suggest?q=<>&limit=N` | 多条 top N 候选 |
| `POST /api/agent/university/stream` | LangGraph Agent SSE 流式分析 |

详见 `docs/BACKEND-DEPENDENCIES.md` 跟踪后端 issue 状态。

---

## 开发记忆（Development Memory）

> 本章节捕捉项目演进过程中的关键决策、约定、设计原则。
> 这是 hr_extension 项目从 v0.1.0 到 v0.4.3 累积的"经验教训"。
> 接手项目的 LLM Agent 应该读这一章节理解"为什么这么做"。

### 输出语言硬约束（v0.1.1+）

- **禁止** 在 UI / Tooltip / Side Panel / Chat 中使用 `S 级` / `A 级` / `B 级` / `C 级` / `D 级` 字眼
- **禁止** 使用 `顶尖 / 重点 / 优良 / 普通 / 一般` 这类层级形容词
- 这些是 DB 内部分类，不该暴露给最终用户（HR）
- **替代**：
  - 中国院校：批次 `985 / 211 / 双一流 / 一本 / 二本`
  - 国外院校：`QS #排名` + `对标国内 985/211/一本`
- 后端 hr_backend 也有同样约束，见 hr_backend issue #34

### 划词容错（v0.4.0+）

用户在网页选词常常不准确，需要双向容错：

**划多了**（含 badge 文字 / 标点）：
- `lib/extract.ts` 用正则提取院校名候选
- 中文：`[\u4e00-\u9fa5]{2,15}(?:大学|学院)`
- 英文：`X University` / `University of X` / `X Institute of Technology` / `X College`
- 全大写缩写：`MIT`、`CMU`、`ETH`、`UCL`...
- 例：选 `西南工业大学 S (985/QS50)` → 提取 `西南工业大学`

**划少了**（不完整）：
- `/api/universities/suggest` 返回 top 5 候选
- 显示 top 1 为主结果，下方备选按钮 `换一个: A / B / C`
- 同时为已命中结果**也调** suggest（用首 2 字作前缀）显示**同前缀**院校
- 例：命中 `西南石油大学` → 同时显示 `[西南交通大学] [西南大学]` 备选

### Side Panel 切换逻辑（v0.4.2 Plan D）

- 用户已开 Side Panel 看着 A 院校时，点击 B 院校图标"AI 深入分析"
- **必须**：
  1. `AbortController.abort()` 取消 A 的 stream
  2. 清空 messages + input
  3. 加载 B 信息卡 + 触发 B 的 Agent 查询
- **不要**：
  - 弹"是否切换"确认（多余）
  - 保留 A 的对话历史和 B 一起显示（混乱）
- 实现：监听 `chrome.storage.onChanged`，检测 pendingQuery 变化触发 `loadUniversity`

### Markdown 渲染（v0.4.1）

- AI chat 必须用 `react-markdown + remark-gfm` 渲染（支持 GFM 表格）
- **不要** 用 `whitespace-pre-wrap` 直接显示原始 markdown 文本（v0.3.x 早期 bug）
- 自定义样式 `.hr-md` class 在 `assets/styles.css`，紧凑聊天风格

### LangChain Stream 解析（v0.3.2）

- `/api/agent/university/stream` 返回的消息是 **LangChain 序列化格式**：
  ```json
  { "lc": 1, "type": "constructor", "kwargs": { "content": "..." } }
  ```
- **不是** `{ content: "..." }`
- `lib/agent.ts` 的 `getMessageContent()` 同时支持两种格式
- 工具消息 (`tools.messages[i]`) 也是同样的序列化格式

### Side Panel 打开 user gesture（v0.2.2）

- `chrome.sidePanel.open()` **必须在 user gesture 上下文同步调用**
- 如果在 background message handler 里 `await` 任何东西后再调，gesture 已失效
- **正确做法**：`storage.session.set()` 不 await（fire-and-forget），`sidePanel.open()` 同步调用
- Side Panel 内部 retry 读 storage 处理 race condition

### CSS 样式 vs DOM 样式

- 因为插件 UI 需要注入到任意宿主页面，**Tooltip 必须用 inline style**（避免被宿主 CSS 影响）
- Side Panel 是独立 iframe，可以自由用 Tailwind / 全局 CSS
- Popup 同 Side Panel

### 测试约定

- TDD 严格执行：先写测试，红→绿→重构
- 纯函数优先抽取（`badge.ts`、`extract.ts`、`format.ts`、`agent.ts` 大部分）
- DOM 操作（`tooltip.ts`、`floating-icon.ts`）不写单元测试，靠手动验证
- 所有 UI 组件不写测试（React 19 + Tailwind + WXT 测试环境复杂）
- 截止 v0.4.3：**124 tests pass**

## 后端依赖

详见 `docs/BACKEND-DEPENDENCIES.md`。

主要依赖的 API：
- `/api/universities/lookup` (v2.3.0+)
- `/api/universities/suggest` (v2.8.0+, issue #30)
- `/api/agent/university` + `/stream` (v2.6.0+, issue #27)
- 数据：`nationalRank` (v2.7.0+, issue #28)、`lastUpdatedAt` / `sourceUrl` (v2.6.0+)

## 文件不该 commit 的清单

`.gitignore` 已配置：
- `node_modules/`
- `.output/` （build 产物）
- `.wxt/` （WXT 缓存）
- `*.log`
- 任何 `.env*` 文件
- `CLAUDE.local.md`（个人本地配置）

## 最近的会话

| 日期 | 文档 | 内容摘要 |
|---|---|---|
| 2026-04-10 | `docs/SESSION-2026-04-10-MIGRATION.md` | GitLab repo 迁移到 `hr_bot/hr_extension`、CI 配置、webhook 多项目支持、release job 失败 + reviewer service 缺 hr_extension clone 两个 pending 问题 |
| 2026-04-10 | `docs/SESSION-2026-04-10-CLEANUP.md` | 迁移收尾：修复 gitflow 偏离（MR !1 !2）、release job 404 根因定位（`$CI_API_V4_URL` 是 http 而 nginx 拒 HTTP POST /releases）、yaml 强制 HTTPS、手动补 v0.4.3 release、更正 reviewer service 架构理解 |

接手这个项目时，**请按顺序读**：
1. `docs/SESSION-2026-04-10-MIGRATION.md` — 迁移背景和初始状态
2. `docs/SESSION-2026-04-10-CLEANUP.md` — 迁移收尾的诊断和修复，是更准确的"当前状态"来源

## Pending 后端依赖

参见 `docs/BACKEND-DEPENDENCIES.md`。

**当前的阻塞**：
- ⚠️ **AI Review 链路断**：需要两处改动才能恢复——(1) `gitlab-ai-reviewer/config.json` 加 hr_extension 条目，(2) hr-backend `src/routes/webhook.ts` 重构 PROJECT_PATH 为 per-request 动态值（18 call sites）。详见 CLEANUP session doc。
- ⏳ hr_backend issue #26 多轮 chat / #32 suggest 包装 / #34 Agent S 级回归 — 待开发
- ⏳ 端到端 release 自动化未验证（等 v0.4.4+ 真实 tag）
- ⏳ main / develop 分支保护未配置
