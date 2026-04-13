/**
 * @file pickDisplayName — 院校显示名选择纯函数（#2）
 *
 * HR 看的是候选人毕业学校，需要最容易识别的形式：
 * - 中国院校：就是中文
 * - 日本/韩国/港台院校：优先日/中文汉字原名（"慶應義塾大学" 比 "Keio University" 好认）
 * - 欧美院校：英文名为主，如有中文别名则括号内补齐（"Stanford University（斯坦福大学）"）
 *
 * 决策依据：`country` 字段 + `aliases` 数组里是否含 CJK Unified Ideographs。
 */

import type { UniversityResult } from "./api";

/** CJK 基本汉字区（中文 + 日文汉字 + 繁体共用）：U+4E00–U+9FFF */
const CJK_RE = /[\u4e00-\u9fff]/;

/**
 * 日文假名区（排除用）：
 * - 平假名 U+3040–U+309F
 * - 片假名 U+30A0–U+30FF
 *
 * 含假名的 alias 视为"日文转写"，不应作为中文显示候选
 * （比如 "オックスフォード大学" 虽然含 `大学` 但整体是日文片假名译名）
 */
const KANA_RE = /[\u3040-\u309f\u30a0-\u30ff]/;

/**
 * 判断字符串是否是"类中文"的 CJK：含至少一个 CJK 汉字，且不含日文假名。
 * 日本大学的汉字原名（如 `慶應義塾大学`）通过；
 * 日文片假名译名（如 `オックスフォード大学`）被拒；
 * 纯英文被拒；纯韩文（Hangul）被拒。
 */
function isChineseLikeCjk(s: string): boolean {
  return CJK_RE.test(s) && !KANA_RE.test(s);
}

/** 在 aliases 里找第一个"类中文"的条目，没有则 undefined */
function firstCjkAlias(aliases: readonly string[] | null | undefined): string | undefined {
  if (!aliases) return undefined;
  for (const a of aliases) {
    if (typeof a === "string" && isChineseLikeCjk(a)) return a;
  }
  return undefined;
}

/** 亚洲 CJK 文化圈国家（小写）：这些国家优先显示 CJK 原名 */
const CJK_NATIVE_COUNTRIES = new Set(["jp", "kr", "tw", "hk"]);

/**
 * 选择院校的显示名（HR 视角）。
 *
 * @param row - 院校数据（来自 hr_backend API）
 * @returns 适合展示给 HR 的字符串
 *
 * @example
 * pickDisplayName({ name: "Keio University", country: "JP",
 *                   aliases: ["慶應義塾大学","Keio"] })
 *   // => "慶應義塾大学"
 *
 * pickDisplayName({ name: "Massachusetts Institute of Technology",
 *                   country: "US", aliases: ["MIT","麻省理工学院"] })
 *   // => "Massachusetts Institute of Technology（麻省理工学院）"
 *
 * pickDisplayName({ name: "清华大学", country: "CN", aliases: ["Tsinghua"] })
 *   // => "清华大学"
 */
export function pickDisplayName(row: UniversityResult): string {
  const country = (row.country ?? "").toLowerCase();
  const name = row.name ?? "";
  const aliases = row.aliases ?? [];

  // CN: name 已是中文，直接用
  if (country === "cn") return name;

  // JP/KR/TW/HK: 优先 CJK 原名
  if (CJK_NATIVE_COUNTRIES.has(country)) {
    const cjk = firstCjkAlias(aliases);
    if (cjk) return cjk;
    return name; // fallback
  }

  // 其他国家（欧美等）: 英文为主 + 可选中文括号
  const cjk = firstCjkAlias(aliases);
  if (cjk) return `${name}（${cjk}）`;
  return name;
}
