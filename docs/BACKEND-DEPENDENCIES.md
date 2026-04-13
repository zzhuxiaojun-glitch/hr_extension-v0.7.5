# Backend Dependencies (hr_bot/hr_backend)

> 本文档跟踪 hr_extension 插件依赖的所有后端 API 和 issue 状态。
> 修改插件功能前请先确认对应后端 issue 的状态。

## 后端 API 端点

| Endpoint | 用途 | 引入版本 | 当前状态 |
|---|---|---|---|
| `GET /api/universities/lookup?name=<>` | 单条精确/模糊匹配，返回完整字段 | hr_backend v2.0+ | ✅ 生产可用 |
| `GET /api/universities/suggest?q=<>&limit=N` | 多条 top N 候选 | hr_backend v2.8.0 | ✅ 生产可用（响应是裸数组，issue #32 跟踪） |
| `POST /api/agent/university` | LangGraph Agent 同步分析 | hr_backend v2.6.0 | ✅ 生产可用 |
| `POST /api/agent/university/stream` | LangGraph Agent SSE 流式分析 | hr_backend v2.6.0 | ✅ 生产可用 |

## 数据字段（lookup 响应）

| 字段 | 类型 | 引入版本 | 备注 |
|---|---|---|---|
| `name` / `aliases` / `country` | string / string[] / string | v2.0+ | 基础 |
| `tier` | "S"\|"A"\|"B"\|"C"\|"D" | v2.0+ | DB 内部，**不应** 暴露给用户 |
| `qsRank` | number\|null | v2.0+ | QS 世界排名 |
| `domesticTag` | string\|null | v2.0+ | 985/211/双一流/普通一本 等 |
| `lastUpdatedAt` | ISO date | v2.6.0 | 数据最后更新时间 |
| `sourceUrl` | string\|null | v2.6.0 | 数据主要来源 URL（暂未填充） |
| `nationalRank` | number\|null | v2.7.0 | 中国国内排名（软科 2025） |
| `nationalRankSource` | string\|null | v2.7.0 | 软科 URL |
| `shanghaiRankingScore` | number\|null | v2.7.0 | 软科评分 |

## Backend Issues 跟踪

| Issue | 标题 | 状态 | 影响 |
|---|---|---|---|
| [#25](http://git.keiten-jp.com/hr_bot/hr_backend/-/issues/25) | lookup 短缩写 bug（MIT→RMIT） | ✅ 已修复 v2.6.0 | 防止短缩写误命中 |
| [#26](http://git.keiten-jp.com/hr_bot/hr_backend/-/issues/26) | Agent multi-turn messages array | ⏳ 待开发 | Side Panel 多轮对话上下文 |
| [#27](http://git.keiten-jp.com/hr_bot/hr_backend/-/issues/27) | 数据更新 + cron + agent 信源 | ✅ 已部署 v2.6.0 | lastUpdatedAt + sourceUrl + sources |
| [#28](http://git.keiten-jp.com/hr_bot/hr_backend/-/issues/28) | nationalRank 字段 | ✅ 已部署 v2.7.0 | 国内排名显示 |
| [#29](http://git.keiten-jp.com/hr_bot/hr_backend/-/issues/29) | 移除 web_search (Tavily) | ✅ 已完成 | 清理冗余依赖 |
| [#30](http://git.keiten-jp.com/hr_bot/hr_backend/-/issues/30) | suggest API top N | ✅ 已部署 v2.8.0 | 划少了的备选功能 |
| [#32](http://git.keiten-jp.com/hr_bot/hr_backend/-/issues/32) | suggest 包装对象格式 | ⏳ 待修复 | 当前返回裸数组，插件兼容了 |
| [#33](http://git.keiten-jp.com/hr_bot/hr_backend/-/issues/33) | nginx 504 timeout | ✅ 已修复 | nginx 配 + heartbeat |
| [#34](http://git.keiten-jp.com/hr_bot/hr_backend/-/issues/34) | Agent S/A/B/C/D 回归 | ⏳ 待修复 | 系统提示词约束 |

## 待提交的 Issue

| 标题 | 描述 |
|---|---|
| hr-backend webhook.ts 多项目支持（真正的） | 2026-04-10 复查发现：tag v2.8.1 声称的"多项目支持"其实只改了 `gitlab-ai-reviewer/config.json` 的转发层，**hr-backend 本体 `src/routes/webhook.ts:21` 还是硬编码 `PROJECT_PATH = process.env.GITLAB_PROJECT_PATH \|\| "hr_bot/hr_backend"`**，整个文件 18 处调用都用这个模块级常量（`getDiff`、`postGitlabNote`、`approveMR`、`mergeMR`、`addIssueLabel`、所有 Telegram 通知模板）。需要重构成 per-request 动态 `projectPath`（从 `data.project.path_with_namespace` 读），把 `projectPath` 线程到 `getProjectMembers()`、`labelMergedIssues()` 等辅助函数。这是 hr_extension 接入 AI Review 工作流的真正前置条件。 |
| gitlab-ai-reviewer 加 hr_extension | `/home/keitenarch/workspace/ivis/gitlab-ai-reviewer/config.json` 的 `registered_projects` 加一条：`"hr_bot/hr_extension": { "webhook_url": "http://127.0.0.1:5100/webhook" }`，并重启 `webhook_server.py`。这一条比 hr-backend 重构简单，但单独做没意义——没有上面的 webhook.ts 重构，事件转过去还是会被当成 hr_backend 处理。两条必须一起做。 |

## 兼容性策略

插件应**始终向后兼容**：

- 新字段使用 optional 类型（`field?: T | null`）
- 解析响应时用 `data.field ?? null` 防御
- API 失败时 graceful degrade（显示 not_found 而非 crash）
- 后端响应 schema 变化时（如 #32），plugin 加 normalize 函数同时支持旧/新格式

这样后端逐步部署 issue 时插件不会同时崩溃。
