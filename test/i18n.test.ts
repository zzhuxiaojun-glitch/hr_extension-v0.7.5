/**
 * @file lib/i18n.ts 测试 (#4 — consolidate hardcoded strings refactor)
 *
 * 目标：homegrown 极简 i18n 脚手架，当前只实现 zh-CN，未来可以加其它 locale
 * 零依赖。
 *
 * 核心 API:
 * - t(key): string — 从当前 locale 查字符串，找不到返回 key 本身（safe fallback）
 * - t(key, params): string — 带 {n} {x} 这类模板占位符的参数插值
 * - getCurrentLocale(): "zh-CN" | ...
 * - strings['zh-CN'] 包含所有 key（不需要直接导出，通过测试间接覆盖）
 */

import { describe, it, expect } from "bun:test";
import { t, getCurrentLocale, I18N_KEYS, type Locale } from "../lib/i18n";

describe("getCurrentLocale", () => {
  it("当前 locale 是 zh-CN（单 locale 阶段）", () => {
    expect(getCurrentLocale()).toBe("zh-CN");
  });
});

describe("t(key) — basic lookup", () => {
  it("已知 key 返回对应中文字符串", () => {
    // 用最核心的几个 key 做 smoke check
    expect(t("app.sidepanel.title")).toBe("院校 AI 顾问");
    expect(t("app.popup.title")).toBe("院校查询");
    expect(t("app.searchBar.button")).toBe("查询");
    expect(t("app.wish.retry")).toBe("重试");
  });

  it("country.* key 返回中文国家名", () => {
    expect(t("country.CN")).toBe("中国");
    expect(t("country.JP")).toBe("日本");
    expect(t("country.US")).toBe("美国");
    expect(t("country.HK")).toBe("中国香港");
  });

  it("card.row.* key 返回卡片行 label", () => {
    expect(t("card.row.category")).toBe("类别");
    expect(t("card.row.equivalent")).toBe("对标国内");
    expect(t("card.row.nationalRank")).toBe("国内排名");
  });

  it("equiv.* key 返回对标国内文案（同 getEquivalentCNLevel 输出）", () => {
    expect(t("equiv.topEliteQs")).toContain("顶尖 985");
    expect(t("equiv.topEliteQs")).toContain("清北级");
    expect(t("equiv.elite")).toBe("相当于国内 985");
    expect(t("equiv.quasi")).toContain("211");
    expect(t("equiv.first")).toContain("普通一本");
    expect(t("equiv.regular")).toContain("普通本科");
  });

  it("未知 key 返回 key 本身（safe fallback）", () => {
    expect(t("nonexistent.key")).toBe("nonexistent.key");
    expect(t("")).toBe("");
  });
});

describe("t(key, params) — template interpolation", () => {
  it("{n} 占位符被替换", () => {
    expect(t("format.rankPosition", { n: 5 })).toBe("第 5 名");
    expect(t("format.rankPosition", { n: 42 })).toBe("第 42 名");
  });

  it("{iid} 占位符被替换 (issue 号)", () => {
    expect(t("app.wish.issueCreated", { iid: 42 })).toBe(
      "Issue #42 已创建",
    );
  });

  it("未使用的 params 被忽略（不报错）", () => {
    const r = t("app.wish.retry", { unused: "foo" });
    expect(r).toBe("重试");
  });

  it("缺少 params 时占位符保留原样（便于发现 bug）", () => {
    const r = t("format.rankPosition");
    expect(r).toContain("{n}");
  });
});

describe("I18N_KEYS — 常量导出防拼写错误", () => {
  it("I18N_KEYS 存在并至少包含所有核心 key", () => {
    expect(I18N_KEYS).toBeDefined();
    expect(typeof I18N_KEYS).toBe("object");
    // 抽查：I18N_KEYS.app.sidepanel.title 应该等于字符串 key
    expect(I18N_KEYS.app.sidepanel.title).toBe("app.sidepanel.title");
    expect(I18N_KEYS.country.CN).toBe("country.CN");
  });

  it("I18N_KEYS 里每个 key 都能被 t() 查到（双向一致性）", () => {
    // walk I18N_KEYS 递归，每个叶节点（string）都用 t() 查一遍，
    // 结果不应该等于 key 本身（意味着没找到 value）
    function walk(obj: unknown): string[] {
      if (typeof obj === "string") return [obj];
      if (obj && typeof obj === "object") {
        const keys: string[] = [];
        for (const v of Object.values(obj as Record<string, unknown>)) {
          keys.push(...walk(v));
        }
        return keys;
      }
      return [];
    }
    const allKeys = walk(I18N_KEYS);
    expect(allKeys.length).toBeGreaterThan(20); // 至少 20 个 key
    const missing: string[] = [];
    for (const k of allKeys) {
      const v = t(k);
      if (v === k) missing.push(k);
    }
    expect(missing).toEqual([]);
  });
});

describe("Locale type & extensibility (future-proof)", () => {
  it("Locale 类型是 union，当前至少含 zh-CN", () => {
    // compile-time check via type assertion
    const locale: Locale = "zh-CN";
    expect(locale).toBe("zh-CN");
  });
});

describe("never uses S/A/B/C/D letters in UI strings (CLAUDE.md hard rule)", () => {
  it("所有 equiv.* 文案不含 S/A/B/C/D 字母", () => {
    const equivKeys = [
      "equiv.topEliteQs",
      "equiv.topEliteTier",
      "equiv.elite",
      "equiv.quasi",
      "equiv.first",
      "equiv.regular",
    ];
    for (const k of equivKeys) {
      const v = t(k);
      expect(v).not.toMatch(/\b[SABCD]\b/);
    }
  });
});
