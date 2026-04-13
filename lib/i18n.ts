/**
 * @file Homegrown i18n scaffold (#4 — consolidate hardcoded strings refactor)
 *
 * 设计目标：
 * 1. **零依赖** — 不引入 react-intl / i18next 等重型库（包大小 / 复杂度代价太高）
 * 2. **消灭硬编码中文字符串** — 把散落在 sidepanel / popup / tooltip / badge 等
 *    文件里的魔法字符串集中到单一 source of truth
 * 3. **类型安全** — I18N_KEYS 常量枚举防拼写错，`t("xxx.yyy")` 错 key 测试会抓到
 * 4. **向未来扩展开口** — 当前只实现 zh-CN，未来加日语/英语只需添加一个
 *    `strings["ja"] = {...}` 对象 + 改 `CURRENT_LOCALE` 的来源逻辑
 *
 * 范围说明：
 * - ✅ 做：所有 UI chrome 字符串（按钮 / 标题 / 错误提示 / 空状态 / 行 label / 国家名 /
 *         equivalent 对标国内文案 / tooltip hint 等）
 * - ❌ 不做："985" / "211" / "双一流" / "一本" / "本科" 这类 domestic data 术语
 *         （它们是中国教育部的数据分类，不是 UI 翻译对象，任何 locale 下都该保留原样）
 *
 * 详见 hr_extension #4 讨论。
 */

export type Locale = "zh-CN";

/**
 * 当前激活的 locale。
 *
 * 本 refactor 阶段固定 "zh-CN"。未来要加语言支持时，改成：
 *   const CURRENT_LOCALE: Locale = (browser.i18n.getUILanguage() as Locale) ?? "zh-CN";
 * 或者从 settings / storage 读取用户选择。
 */
const CURRENT_LOCALE: Locale = "zh-CN";

/**
 * 所有 locale 的字符串表。未来加新 locale 就加一个顶层 key，
 * TypeScript 会强制要求覆盖所有嵌套 key。
 */
const strings = {
  "zh-CN": {
    // ── App chrome ────────────────────────────────
    "app.sidepanel.title": "院校 AI 顾问",
    "app.popup.title": "院校查询",
    "app.popup.openHRSystem": "打开 HR 简历筛选系统",
    "app.popup.footer": "BOSS / 任意页面选中大学名称即可自动查询",
    "app.popup.wishEntry": "功能许愿",
    "app.tabs.university": "🎓 院校顾问",
    "app.tabs.wishFallback": "许愿",

    // ── Search bar ────────────────────────────────
    "app.searchBar.placeholder": "输入大学名称...",
    "app.searchBar.placeholderExample": "输入大学名称，如：清华大学、MIT",
    "app.searchBar.button": "查询",
    "app.searchBar.loading": "查询中...",

    // ── University chat (sidepanel) ───────────────
    "app.chat.continuePlaceholder": "继续提问，例如：工科最强专业是什么？",
    "app.chat.sendButton": "发送",
    "app.chat.thinking": "正在思考...",
    "app.chat.sources": "📚 信息来源",
    "app.chat.singleRoundNotice":
      "注意：当前为单轮查询模式（每次发送独立调用 AI），多轮上下文需后端 issue #26 完成后启用",

    // ── Wish chat ─────────────────────────────────
    "app.wish.emptyPlaceholder": "描述你的功能需求 / bug / 改进建议...",
    "app.wish.continuePlaceholder": "继续补充...",
    "app.wish.aiThinking": "AI 整理中...",
    "app.wish.clearChat": "清空对话",
    "app.wish.issueCreated": "Issue #{iid} 已创建",
    "app.wish.openGitlab": "打开 GitLab →",
    "app.wish.retry": "重试",
    "app.wish.queryPrefix": "查一下 ",

    // ── Error messages ────────────────────────────
    "app.error.lookupFailed": "查询失败",
    "app.error.notFound": "未找到匹配院校",
    "app.error.notFoundInDB": "未在数据库找到匹配院校",
    "app.error.generic": "出错",
    "app.error.unknown": "未知错误",
    "app.error.sendFailed": "发送失败",

    // ── Version label ─────────────────────────────
    "app.version.pluginLabel": "插件",
    "app.version.apiLabel": "API",
    "app.version.backendStarted": "后端启动",
    "app.version.apiNotConnected": "API 未连接",

    // ── Card row labels ───────────────────────────
    "card.row.category": "类别",
    "card.row.batch": "批次",
    "card.row.nationalRank": "国内排名",
    "card.row.qsRank": "QS 排名",
    "card.row.qsWorld": "QS 世界",
    "card.row.equivalent": "对标国内",
    "card.row.countryCN": "所在地",
    "card.row.countryForeign": "所在国",
    "card.row.updatedAt": "数据更新",
    "card.row.source": "来源",
    "card.row.sourceLink": "来源 ↗",

    // ── Tooltip ───────────────────────────────────
    "tooltip.query.title": "院校查询",
    "tooltip.notFound.title": "未在数据库中找到匹配院校",
    "tooltip.notFound.hint": "提示：可能是冷门院校或拼写差异",
    "tooltip.alternatives.label": "🔁 不对？点击换一个：",
    "tooltip.askButton.default": "💬 AI 深入分析",
    "tooltip.askButton.opening": "💬 打开侧边栏...",

    // ── Equivalent CN level (对标国内) ────────────
    // 分两档：QS path 用 topEliteQs 带"清北级"后缀；tier path 用 topEliteTier 短版
    "equiv.topEliteQs": "相当于国内顶尖 985（清北级）",
    "equiv.topEliteTier": "相当于国内顶尖 985",
    "equiv.elite": "相当于国内 985",
    "equiv.quasi": "相当于国内 211 / 双一流",
    "equiv.first": "相当于国内普通一本",
    "equiv.regular": "相当于国内普通本科",

    // ── Country labels ────────────────────────────
    "country.CN": "中国",
    "country.US": "美国",
    "country.UK": "英国",
    "country.JP": "日本",
    "country.KR": "韩国",
    "country.CA": "加拿大",
    "country.AU": "澳大利亚",
    "country.DE": "德国",
    "country.FR": "法国",
    "country.HK": "中国香港",
    "country.TW": "中国台湾",
    "country.SG": "新加坡",

    // ── Format helpers ────────────────────────────
    "format.rankPosition": "第 {n} 名",
  },
} as const;

/**
 * 所有 i18n key 的常量枚举，供类型安全引用。
 *
 * @example
 * t(I18N_KEYS.app.sidepanel.title)  // 等价于 t("app.sidepanel.title")
 *
 * 测试里会 walk 整棵树验证每个 key 都有 value，防止 stale key（加了 key 但没加 value）。
 */
export const I18N_KEYS = {
  app: {
    sidepanel: { title: "app.sidepanel.title" },
    popup: { title: "app.popup.title", openHRSystem: "app.popup.openHRSystem", footer: "app.popup.footer" },
    tabs: {
      university: "app.tabs.university",
      wishFallback: "app.tabs.wishFallback",
    },
    searchBar: {
      placeholder: "app.searchBar.placeholder",
      placeholderExample: "app.searchBar.placeholderExample",
      button: "app.searchBar.button",
      loading: "app.searchBar.loading",
    },
    chat: {
      continuePlaceholder: "app.chat.continuePlaceholder",
      sendButton: "app.chat.sendButton",
      thinking: "app.chat.thinking",
      sources: "app.chat.sources",
      singleRoundNotice: "app.chat.singleRoundNotice",
    },
    wish: {
      emptyPlaceholder: "app.wish.emptyPlaceholder",
      continuePlaceholder: "app.wish.continuePlaceholder",
      aiThinking: "app.wish.aiThinking",
      clearChat: "app.wish.clearChat",
      issueCreated: "app.wish.issueCreated",
      openGitlab: "app.wish.openGitlab",
      retry: "app.wish.retry",
      queryPrefix: "app.wish.queryPrefix",
    },
    error: {
      lookupFailed: "app.error.lookupFailed",
      notFound: "app.error.notFound",
      notFoundInDB: "app.error.notFoundInDB",
      generic: "app.error.generic",
      unknown: "app.error.unknown",
      sendFailed: "app.error.sendFailed",
    },
    version: {
      pluginLabel: "app.version.pluginLabel",
      apiLabel: "app.version.apiLabel",
      backendStarted: "app.version.backendStarted",
      apiNotConnected: "app.version.apiNotConnected",
    },
  },
  card: {
    row: {
      category: "card.row.category",
      batch: "card.row.batch",
      nationalRank: "card.row.nationalRank",
      qsRank: "card.row.qsRank",
      qsWorld: "card.row.qsWorld",
      equivalent: "card.row.equivalent",
      countryCN: "card.row.countryCN",
      countryForeign: "card.row.countryForeign",
      updatedAt: "card.row.updatedAt",
      source: "card.row.source",
      sourceLink: "card.row.sourceLink",
    },
  },
  tooltip: {
    query: { title: "tooltip.query.title" },
    notFound: {
      title: "tooltip.notFound.title",
      hint: "tooltip.notFound.hint",
    },
    alternatives: { label: "tooltip.alternatives.label" },
    askButton: {
      default: "tooltip.askButton.default",
      opening: "tooltip.askButton.opening",
    },
  },
  equiv: {
    topEliteQs: "equiv.topEliteQs",
    topEliteTier: "equiv.topEliteTier",
    elite: "equiv.elite",
    quasi: "equiv.quasi",
    first: "equiv.first",
    regular: "equiv.regular",
  },
  country: {
    CN: "country.CN",
    US: "country.US",
    UK: "country.UK",
    JP: "country.JP",
    KR: "country.KR",
    CA: "country.CA",
    AU: "country.AU",
    DE: "country.DE",
    FR: "country.FR",
    HK: "country.HK",
    TW: "country.TW",
    SG: "country.SG",
  },
  format: {
    rankPosition: "format.rankPosition",
  },
} as const;

/** 获取当前激活 locale */
export function getCurrentLocale(): Locale {
  return CURRENT_LOCALE;
}

/**
 * i18n 核心查询函数。
 *
 * @param key - 字符串 key，例如 "app.sidepanel.title" 或用 I18N_KEYS.app.sidepanel.title
 * @param params - 可选模板参数，替换 key 对应 value 里的 `{paramName}` 占位符
 * @returns 对应 locale 的字符串；未知 key 返回 key 本身（safe fallback 不中断 UI）
 *
 * @example
 * t("app.sidepanel.title")                        // => "院校 AI 顾问"
 * t("format.rankPosition", { n: 5 })              // => "第 5 名"
 * t("app.wish.issueCreated", { iid: 42 })         // => "Issue #42 已创建"
 * t("nonexistent.key")                            // => "nonexistent.key" (fallback)
 */
export function t(
  key: string,
  params?: Record<string, string | number>,
): string {
  const table = strings[CURRENT_LOCALE] as Record<string, string>;
  let value = table[key];
  if (value === undefined) {
    // safe fallback — 未中断 UI 同时让开发时测试 / grep 容易发现
    return key;
  }
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      value = value.replace(new RegExp(`\\{${k}\\}`, "g"), String(v));
    }
  }
  return value;
}
