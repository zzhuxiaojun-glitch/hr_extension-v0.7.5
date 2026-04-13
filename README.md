# HR 助手 — Chrome Extension

[![Pipeline](https://git.keiten-jp.com/hr_bot/hr_extension/badges/main/pipeline.svg)](https://git.keiten-jp.com/hr_bot/hr_extension/-/pipelines)
[![License](https://img.shields.io/badge/license-Apache_2.0-blue.svg)](LICENSE)
[![Tests](https://img.shields.io/badge/tests-259_passing-green.svg)](#)

> 面向 HR 日常工作的 Chrome 浏览器助手。
> 当前版本聚焦**院校快查 + AI 深入分析**，未来计划扩展到简历解析、候选人信息提取、面试记录、AI 辅助等更多 HR 工作场景。

**Repo**: `hr_bot/hr_extension` · **Backend**: `hr_bot/hr_backend`

---

## 安装（开发者模式）

本插件未上架 Chrome Web Store，需要通过开发者模式加载。

### 从 Release 下载安装（推荐）

1. 前往 [Releases 页面](https://git.keiten-jp.com/hr_bot/hr_extension/-/releases) 下载最新版本的 zip 文件
2. 解压到一个固定目录（不要放在下载文件夹，避免被清理）
3. 打开 Chrome，地址栏输入 `chrome://extensions/` 回车
4. 打开右上角 **"开发者模式"** 开关
5. 点击左上角 **"加载已解压的扩展程序"**
6. 选择解压后的目录
7. 插件图标出现在浏览器工具栏，安装完成

> Edge 浏览器：地址栏用 `edge://extensions/`，其余步骤相同。

### 从源码构建安装

```bash
git clone git@git.keiten-jp.com:hr_bot/hr_extension.git
cd hr_extension
bun install
bun run build
```

然后按上面步骤 3-7 加载 `.output/chrome-mv3/` 目录。

### 更新插件

1. 下载新版本 zip，解压**覆盖**到同一目录
2. 打开 `chrome://extensions/`，点击插件卡片上的 **刷新** 按钮（🔄）
3. 刷新已打开的网页

---

## 当前功能（v0.7.4）

### 🎓 院校快查（划词即查）

- **划词图标触发**：选中任意院校名后出现 🔵 HR 图标，点击弹出 tooltip（不打扰阅读节奏）
- **HR 友好标签**：显示 985 / 211 / 双一流 / QS 排名 / 国内排名，**不暴露** S/A/B/C/D 等 DB 内部层级
- **等级渐变色带**（v0.7.0+）：tooltip 右侧彩虹渐变色带，白色三角标记院校位置，深红=顶尖 → 绿=本科，一眼判断等级
- **badge 颜色按对标档位统一**（v0.7.4）：中外同一水平 = 同一颜色（CMU 对标 985 → 红色 badge，跟中国 985 一致）
- **tooltip 可拖动**（v0.7.0+）：拖动 header 区域调整位置，避免遮挡页面内容
- **候选切换**：点击"换一个"备选院校后，旧主结果自动加回候选列表
- **CJK 原名显示**：日本 / 韩国 / 港台院校优先显示日文汉字 / 中文原名
- **多语言识别**：中文、英文、日文院校名称
- **划词双向容错**：
  - 划多了（含 badge 文字/标点）→ 自动从文本提取院校名
  - 划少了（不完整）→ 显示 top N 候选 + "换一个" 按钮
- **数据更新时间**：tooltip 显示"数据更新于 YYYY-MM-DD"

### 🤖 AI 深入分析（Side Panel — 多 agent）

Side Panel 支持 segmented tabs 切换多个 AI agent（从 hr-backend `/api/agent/` discovery 动态拉取）：

- **🎓 院校顾问**：点击 tooltip "💬 AI 深入分析" → 打开 Chrome 原生侧边栏 → LangGraph Agent 流式输出院校详细分析（历史、专业、就业、口碑），Markdown + GFM 表格，切换院校自动 cancel 上一次 stream + 清空 chat
- **💡 功能许愿**（需 hr-backend v2.16.0+）：对话式引导整理功能需求 / bug / 改进建议 → 确认后后端通过 `create_gitlab_issue` tool 自动在 GitLab 创建 issue，前端渲染成功卡片直接跳转；对话持久化到 `browser.storage.local`（7 天 TTL），关了 Side Panel 再打开继续

### 📋 手动查询 Popup

- 点击浏览器图标手动输入院校名

---

## 技术栈

| 层 | 技术 |
|---|---|
| 框架 | [WXT](https://wxt.dev) (基于 Vite 的 Chrome 插件框架) |
| UI | React 19 + TypeScript (strict) |
| 样式 | Tailwind CSS |
| Markdown | react-markdown + remark-gfm |
| 测试 | bun:test (259 tests) |
| 运行时 | Bun |
| 后端 API | `https://hrapi.keiten-jp.com`（hr-backend） |

## 项目结构

```
hr-plugin-app/
├── entrypoints/
│   ├── background.ts      # Service Worker (API 调度 + Side Panel 打开)
│   ├── content.ts         # Content Script (划词监听 + floating icon)
│   ├── popup/             # 浏览器图标点击的 popup
│   └── sidepanel/         # Chrome 原生侧边栏 (Agent chat)
├── lib/
│   ├── api.ts             # /api/universities/lookup + /suggest client
│   ├── agent.ts           # /api/agent/university/stream SSE client
│   ├── badge.ts           # 985/211/QS badge 逻辑
│   ├── display-name.ts    # CJK 原名优先的显示名选择（#2）
│   ├── health.ts          # /health 客户端 + 后端版本解析（#3）
│   ├── agent-discovery.ts # /api/agent/ discovery（#5 multi-agent）
│   ├── chat-storage.ts    # wish chat 持久化 storage.local 7 天 TTL（#5）
│   ├── country-label.ts   # 共享 COUNTRY_LABEL（#6）
│   ├── i18n.ts            # 零依赖 i18n 脚手架 + zh-CN strings 集中（#4）
│   ├── extract.ts         # 划词文本提取院校名
│   ├── intro.ts           # 嵌入式院校简介字典
│   ├── floating-icon.ts   # 划词图标 DOM 渲染
│   ├── icon-pos.ts        # 图标位置计算（纯函数）
│   ├── tooltip.ts         # tooltip DOM 渲染
│   ├── tooltip-pos.ts     # tooltip 视口边界 clamp 纯函数（#1）
│   └── format.ts          # 日期 / 排名格式化
└── test/                  # bun:test 单元测试 (259 cases)
```

## 开发

```bash
bun install              # 安装依赖
bun run dev              # 开发模式（HMR）
bun test                 # 跑测试
bun run typecheck        # TypeScript 检查
bun run build            # 生产构建
bun run zip              # 打包为 .zip
```

## 使用

1. **划词查校**：打开任意网页（BOSS 直聘、知乎、维基百科…），选中"清华大学"、"MIT"、"早稲田大学"等
2. **手动查询**：点击浏览器右上角插件图标，输入院校名
3. **AI 深入分析**：tooltip 里点击 "💬 AI 深入分析" 打开 Side Panel

## API 依赖

调用 hr-backend 的以下 API（详见 [`docs/BACKEND-DEPENDENCIES.md`](docs/BACKEND-DEPENDENCIES.md)）：

| Endpoint | 用途 |
|---|---|
| `GET /api/universities/lookup?name=<>` | 单条精确/模糊匹配 |
| `GET /api/universities/suggest?q=<>&limit=N` | 多条 top N 候选 |
| `POST /api/agent/university/stream` | LangGraph Agent SSE 流式分析 |

## 路线图

### ✅ 已发布

| 版本 | 主要内容 |
|---|---|
| v0.1–v0.2 | 基础划词查校、Floating icon、Side Panel、Agent 流式分析 |
| v0.3.x | 数据更新时间、国内排名、LangChain 序列化解析 |
| v0.4.0 | 划词双向容错（extract + suggest）|
| v0.4.1 | Markdown 渲染 |
| v0.4.2 | Side Panel 自动切换（Plan D） |
| v0.4.3 | Tooltip 始终显示同前缀备选 |
| v0.4.4 | CI release 自动化修复 |
| v0.5.0 | 更名 "HR 助手"，release 用 generic package |
| v0.5.1 | 院校名显示用 CJK 原名（日本汉字 / 中文 / 港台繁体），欧美英文 + 可选中文括号注释 |
| v0.5.2 | Tooltip 视口边界 clamp——贴近浏览器边缘时不再截断 |
| v0.6.0 | 许愿 chat + multi-agent Side Panel + 前后端版本标签 + 欧美院校 bilingual |
| v0.6.1–v0.6.3 | Hotfix + i18n 重构 |
| v0.6.4–v0.6.5 | 候补院校用原始 query + popup 回车修复 |
| v0.6.6 | 放大字体 + popup 许愿入口 + 空 catch 修复 |
| v0.6.7 | 对标国内优先用后端 `equivalentCn` 字段 |
| v0.6.8 | tooltip 字体放大 |
| v0.6.9 | popup/tooltip 打开侧边栏 bug 修复 |
| v0.7.0 | tooltip 候选 swap + 拖动支持 |
| v0.7.1 | drag listener 泄漏修复 |
| v0.7.2–v0.7.3 | tooltip 等级渐变色带 + 分区映射 |
| **v0.7.4** | **badge + 色带统一按对标档位着色（彩虹色，中外同水平同颜色）** |

### 🚧 规划中

- **院校模块增强**：日本/韩国/港台大学数据扩充（[hr_backend #38](https://git.keiten-jp.com/hr_bot/hr_backend/-/issues/38)）、简繁变体 alias（[#36](https://git.keiten-jp.com/hr_bot/hr_backend/-/issues/36)）、weekly cron 真正落地（[#37](https://git.keiten-jp.com/hr_bot/hr_backend/-/issues/37)）
- **Agent 多轮对话**：Side Panel 支持多轮上下文（依赖 hr_backend #26）
- **简历解析辅助**：候选人简历内容划词识别（学校 + 经验 + 技能）
- **BOSS 直聘集成**：候选人列表页自动标注
- **面试记录助手**：侧边栏做简易面试评分表
- **更多 HR 日常工具**：按实际需求迭代

## License

[Apache 2.0](LICENSE)
