# 插件项目开源化 + 工作流复刻迁移计划

> 本文档记录将 hr_extension 从本地 git repo 升级为生产级开源项目所需的所有改动。
> 包括：开源化基础文件、Claude 上下文迁移、GitLab 工作流复刻（webhook + AI Review + auto-fix + auto-merge）。
>
> **当前状态**：插件 v0.4.2 本地 main 分支，无 GitLab remote，无 CI/CD，无 webhook 接入。

---

## 当前 vs 目标对比

| 项 | 现状 | 目标 |
|---|---|---|
| **GitLab Remote** | ❌ 无 | ✅ `hr_bot/hr_extension`（或类似） |
| **LICENSE** | ❌ | ✅ MIT / Apache 2.0 / Proprietary |
| **CLAUDE.md** | ❌ | ✅ 项目指令 + 测试模式 + 提交规范 |
| **CI/CD** | ❌ | ✅ `.gitlab-ci.yml` 跑 typecheck + test + AI Review |
| **Issue 模板** | ❌ | ✅ `.gitlab/issue_templates/feature-request.md` |
| **MR 模板** | ❌ | ✅ `.gitlab/merge_request_templates/default.md` |
| **CONTRIBUTING.md** | ❌ | ✅ |
| **完整 docs/** | ❌ 只有本文件 | ✅ TECHNICAL / WORKFLOW / API |
| **截图/Demo** | ❌ | ✅ `docs/images/` |
| **package.json metadata** | ⚠️ 缺 author/repo | ✅ 完整 |
| **AI Review webhook** | ❌ | ✅ GitLab → hr-backend 转发 |
| **Auto-merge on LGTM** | ❌ | ✅ 复用 hr-backend 逻辑 |
| **Auto-fix loop** | ❌ | ✅ NEEDS_CHANGES 触发 claude -p |
| **Auto-deploy** | ❌（插件不需要 server 部署） | ✅ tag → 自动 build → upload to GitLab Releases |
| **Telegram 通知** | ❌ | ✅ 复用 hr-backend 通知通道 |

---

## 待决定项（开始前必须明确）

| 决定 | 候选 | 备注 |
|---|---|---|
| **LICENSE** | MIT / Apache 2.0 / Proprietary | 默认建议 Proprietary（公司内部） |
| **GitLab repo 名** | `hr_bot/hr_extension` | 需在 GitLab 上手动创建 |
| **Webhook 实现方式** | A. 复用 hr-backend handler / B. 独立 server | 推荐 A，最小改动 |
| **Auto-deploy 形式** | A. tag → upload zip / B. 仅 build zip 不上传 | A 更完整 |
| **Telegram 通知项目名** | `hr_extension` | 用于消息标识 |

---

## Phase 1: 开源化基础文件（纯插件 repo 内）

### 1.1 LICENSE

**位置**: `/LICENSE`

**内容**（Proprietary 模板）:
```
Copyright (c) 2026 ivis-sh / hr_bot

This software is proprietary and confidential.
Unauthorized copying of this file, via any medium, is strictly prohibited.

For internal use only by ivis-sh and authorized partners.
```

或者用 MIT/Apache 2.0 标准模板。

### 1.2 CLAUDE.md（项目指令，复制 + 改写）

**位置**: `/CLAUDE.md`

**复制源**: `/home/keitenarch/workspace/ivis/hr/hr-backend/CLAUDE.md`（233 行）

**关键改写点**：
- 项目名 hr-backend → hr_extension
- 项目类型 server → Chrome Extension (WXT + React)
- 测试命令 `bun test` 数字
- 没有 DB / IMAP / SMTP 段落（删除）
- 添加 WXT-specific 段落：`bun run dev` 启动开发模式、Chrome 加载已解压等
- Auto-deploy 段落改为 "tag → 上传 zip 到 GitLab Releases"

### 1.3 完整 docs 目录

**位置**: `/docs/`

需要的文档：

| 文件 | 复制源 | 改写工作量 |
|---|---|---|
| `TECHNICAL.md` | 新写 | 中 — 描述 WXT 架构、entrypoints、lib 模块 |
| `REPLICABLE-WORKFLOW.md` | hr-backend `docs/REPLICABLE-WORKFLOW.md` (387 行) | 小 — 改项目名 |
| `WORKFLOW-BOOTSTRAP.md` | hr-backend `docs/WORKFLOW-BOOTSTRAP.md` (416 行) | 小 — 改项目名 |
| `GIT-FLOW-CICD.md` | hr-backend `docs/GIT-FLOW-CICD.md` (345 行) | 小 — 改项目名 + 部署部分改 zip |
| `API-INTEGRATION.md` | 新写 | 中 — 描述插件如何调 hr-backend 的 API |
| `OPENSOURCE-MIGRATION-PLAN.md` | 本文件 | 已存在 |

### 1.4 CONTRIBUTING.md

**位置**: `/CONTRIBUTING.md`

包含：
- 开发环境要求 (Bun, Node 不行)
- 启动 dev mode (`bun run dev`)
- 跑测试 (`bun test`)
- 代码风格（TypeScript strict，TDD）
- Branch 规范 (feature/issue-N)
- Commit message 格式 (type: desc)
- MR 流程
- TDD 要求

### 1.5 .gitlab/issue_templates/

**位置**: `/.gitlab/issue_templates/feature-request.md`

**复制源**: `hr-backend/.gitlab/issue_templates/feature-request.md`

**改写**: 项目名、API spec 部分按插件场景调整

### 1.6 .gitlab/merge_request_templates/

**位置**: `/.gitlab/merge_request_templates/default.md`

新写：
```md
## Summary
<1-3 bullet points>

## Test plan
- [ ] bun run typecheck
- [ ] bun test
- [ ] bunx wxt build
- [ ] Manual: load unpacked in Chrome and verify

## Screenshots (if UI change)
<before / after>

🤖 Generated with Claude Code
```

### 1.7 .gitlab-ci.yml

**位置**: `/.gitlab-ci.yml`

```yaml
image: oven/bun:latest

stages:
  - test
  - build
  - deploy

variables:
  BUN_INSTALL_CACHE_DIR: .bun-cache

cache:
  paths:
    - .bun-cache/
    - node_modules/

install:
  stage: test
  script:
    - bun install --frozen-lockfile

typecheck:
  stage: test
  script:
    - bun install --frozen-lockfile
    - bun run typecheck

test:
  stage: test
  script:
    - bun install --frozen-lockfile
    - bun test

build:
  stage: build
  script:
    - bun install --frozen-lockfile
    - bunx wxt zip
  artifacts:
    paths:
      - .output/*.zip
    expire_in: 30 days
  only:
    - main
    - tags

release:
  stage: deploy
  image: registry.gitlab.com/gitlab-org/release-cli:latest
  script:
    - echo "Releasing $CI_COMMIT_TAG"
  release:
    tag_name: '$CI_COMMIT_TAG'
    description: 'Plugin release $CI_COMMIT_TAG'
    assets:
      links:
        - name: 'hr-plugin-$CI_COMMIT_TAG-chrome.zip'
          url: '$CI_PROJECT_URL/-/jobs/$CI_JOB_ID/artifacts/raw/.output/hr-plugin-$CI_COMMIT_TAG-chrome.zip'
  rules:
    - if: $CI_COMMIT_TAG =~ /^v\d+\.\d+\.\d+$/
```

### 1.8 完善 package.json metadata

```json
{
  "name": "hr-university-lookup",
  "version": "0.4.2",
  "description": "Chrome extension for HR: instant university tier lookup + AI deep analysis",
  "author": "ivis-sh / hr_bot",
  "license": "Proprietary",
  "repository": {
    "type": "git",
    "url": "git+ssh://git@git.keiten-jp.com:7722/hr_bot/hr_extension.git"
  },
  "keywords": ["chrome-extension", "wxt", "react", "hr-tools", "university-lookup"],
  "homepage": "https://git.keiten-jp.com/hr_bot/hr_extension",
  "bugs": {
    "url": "https://git.keiten-jp.com/hr_bot/hr_extension/-/issues"
  }
}
```

### 1.9 截图 / Demo

**位置**: `/docs/images/`

需要的截图：
- `tooltip-demo.png` — 划词后弹出的 tooltip
- `sidepanel-demo.png` — Side Panel AI 分析
- `popup-demo.png` — Popup 手动查询
- `boss-integration.png` — BOSS 直聘候选人页面使用场景

也可以做个 demo.gif (要工具录屏)

---

## Phase 2: GitLab + Webhook 工作流接入

### 2.1 在 GitLab 创建 repo

```bash
# 通过 GitLab API 创建（需要 GITLAB_TOKEN）
curl --header "PRIVATE-TOKEN: $GITLAB_TOKEN" \
  -X POST "https://git.keiten-jp.com/api/v4/projects" \
  --data "name=hr_extension&path=hr_extension&namespace_id=<hr_bot 组 id>&visibility=private&default_branch=main"
```

### 2.2 Push 现有代码

```bash
cd /home/keitenarch/workspace/ivis/hr_extension
git remote add origin ssh://git@git.keiten-jp.com:7722/hr_bot/hr_extension.git
git push -u origin main

# 创建 develop 分支
git checkout -b develop
git push -u origin develop
```

### 2.3 GitLab 项目设置

#### Branch protection
- `main`: push=No one, merge=Maintainers
- `develop`: push=No one, merge=Developers+

#### Webhook 配置

**GitLab → Settings → Webhooks → Add new webhook**

| 字段 | 值 |
|---|---|
| URL | （由 hr-backend webhook 接收，见 2.5） |
| Trigger | Push events, Merge request events, Note events, Pipeline events, Issue events |
| Enable SSL verification | ✓ |
| Secret token | 从 hr-backend `.env` 的 `WEBHOOK_SECRET` 复制 |

#### Variables (CI/CD)
- `GITLAB_TOKEN` — 用于 release 上传
- 不需要 MINIMAX_API_KEY（插件本身不调 LLM）

### 2.4 改 hr-backend webhook 支持多项目

**当前**: `src/routes/webhook.ts` 硬编码 `PROJECT_PATH = "hr_bot/hr_backend"`

**目标**: 从 webhook payload 中读取 `project.path_with_namespace`，根据来源决定行为

**改动量**:
- 把 `PROJECT_PATH` 常量改为从 `data.project.path_with_namespace` 动态读取
- 加白名单：`const ALLOWED_PROJECTS = ["hr_bot/hr_backend", "hr_bot/hr_extension"]`
- 不在白名单的项目直接 ignore（避免被随便接入）
- prompts 路径可能也要按项目区分（hr-backend 用 `prompts/system.md`，插件可能用 `prompts/system-plugin.md`）

**这是 hr-backend 的改动，建议提个 issue 给后端**:

> Issue: webhook handler 支持多 GitLab 项目（hr_extension）
> 
> 当前 webhook 硬编码处理 hr_backend 项目。需要扩展为白名单方式接受多个项目，
> 让 hr_extension 也能用同一套 AI Review + auto-merge + auto-fix 流程。
> 
> 改动位置：
> - src/routes/webhook.ts: PROJECT_PATH 改为 dynamic
> - src/lib/reviewer-api.ts: 所有 API 调用接受 projectPath 参数
> - prompts/: 增加 system-plugin.md 和 review-plugin.md（可选）
> - .env: 不需要新增（可以复用 GITLAB_TOKEN）

### 2.5 验证 webhook 链路

最简单的方法：
1. push 一个 commit 到 hr_extension 的 develop branch
2. 检查 hr-backend 日志是否收到 webhook
3. 检查 GitLab MR 是否有 ai_bot 评论
4. 检查 Telegram 是否收到通知

如果不工作，常见问题：
- Webhook URL 写错（FRP 端口、协议）
- WEBHOOK_SECRET 不一致
- hr-backend 的 PROJECT_PATH 还没改成动态

---

## Phase 3: 自动部署（tag → release）

### 3.1 打 tag 触发自动 build

```bash
# 在 main 分支
git checkout main
git pull
git tag v0.4.3
git push --tags
```

CI/CD 会自动：
1. 跑 typecheck + test
2. `bunx wxt zip` 生成 zip
3. 上传到 GitLab Releases
4. Telegram 通知"Plugin v0.4.3 已发布"

### 3.2 用户下载

GitLab Releases 页面：
```
https://git.keiten-jp.com/hr_bot/hr_extension/-/releases
```

每个 release 都有可下载的 zip。用户也可以 watch 仓库自动收到新版通知。

### 3.3 Telegram 通知

复用 hr-backend 的 `notify()` 共享 API。tag push 时发送：

```
🚀 **Plugin Released**
Project: hr_bot/hr_extension
Version: v0.4.3
Download: <release URL>
```

需要在 hr-backend 的 webhook handler 的 `handlePipeline` 里加上对 hr_extension 的处理。

---

## 最少可交付（MVP）执行顺序

如果要快速搞定，**最少需要做的步骤**：

1. ✅ 创建 LICENSE（5 分钟）
2. ✅ 复制改写 CLAUDE.md（30 分钟）
3. ✅ 完善 package.json（5 分钟）
4. ✅ 添加基础 .gitlab-ci.yml（typecheck + test 即可，不做 release）（15 分钟）
5. ✅ 创建 GitLab repo + push（10 分钟）
6. ✅ 改 hr-backend webhook 加白名单（30 分钟，包含 commit + push + 部署）
7. ✅ 配 webhook + secret（10 分钟）
8. ✅ 验证一次 push → AI Review 链路（5 分钟）

**总耗时**：约 2 小时

之后再迭代：
- 添加 Issue / MR 模板
- 完善 docs/
- 添加截图
- 自动 release zip
- 完整 CONTRIBUTING.md

---

## 当前阻塞问题

| 问题 | 解决方案 |
|---|---|
| hr-backend webhook 只支持单项目 | 改 PROJECT_PATH 为动态（Phase 2.4） |
| 没有 GitLab repo | 先决定 namespace 和名字 |
| 没有 LICENSE | 决定授权方式 |
| 截图需要 UI 跑起来 | 装好插件后录屏/截图 |

---

## 决策清单（开始前必须确认）

- [ ] **LICENSE**: ___________ (MIT / Apache 2.0 / Proprietary)
- [ ] **GitLab namespace + 名字**: ___________ (默认 `hr_bot/hr_extension`)
- [ ] **Webhook 实现**: ___________ (推荐 A. 改 hr-backend 加白名单)
- [ ] **Auto-deploy**: ___________ (推荐 A. tag → upload zip)
- [ ] **谁来执行**: ___________ (Claude / 用户 / 后端开发员)

---

## 引用资料

| 文件 | 内容 |
|---|---|
| hr-backend `docs/REPLICABLE-WORKFLOW.md` | 完整工作流复刻 (387 行) |
| hr-backend `docs/WORKFLOW-BOOTSTRAP.md` | 新项目 bootstrap 步骤 (416 行) |
| hr-backend `docs/GIT-FLOW-CICD.md` | Git Flow + CI/CD 详解 (345 行) |
| hr-backend `CLAUDE.md` | 项目指令模板 (233 行) |
| hr-backend `src/routes/webhook.ts` | Webhook handler 实现 |
| hr-backend `src/lib/reviewer-api.ts` | gitlab-ai-reviewer 共享 API 客户端 |
| hr-backend `prompts/system.md` + `prompts/review.md` | AI Review 提示词 |
| hr-backend `.gitlab/issue_templates/feature-request.md` | Issue 模板 |

---

## 备注

- 本文档由 Claude Code 起草，用户可随时修改决策清单后开始执行
- 执行顺序建议：先决定 → 再 Phase 1（纯插件改动）→ 再 Phase 2（GitLab 接入）→ 最后 Phase 3（自动部署）
- 如果只想快速跑通 AI Review 链路，按 "最少可交付" 章节走
