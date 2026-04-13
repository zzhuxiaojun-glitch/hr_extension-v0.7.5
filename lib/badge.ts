/**
 * @file 插件显示 badge 的纯函数逻辑
 * @description 根据院校的 domesticTag / qsRank / country 生成 HR 友好的显示标签，
 *              不使用 DB 内部的 S/A/B/C/D 层级语言
 */

import type { UniversityResult } from "./api";
import { t } from "./i18n";

export interface DisplayBadge {
  /** 显示在 badge 上的文本，如 "985"、"211"、"QS #20"、"DE" */
  label: string;
  /** badge 背景色 HEX */
  color: string;
}

/**
 * (#32) 彩虹色：红→橙→蓝→绿→灰，鲜明易辨
 *
 * 颜色按「对标国内档位」统一，中外同一水平 = 同一颜色。
 */
const TIER_COLORS = {
  elite985: "#dc2626",  // 深红 — 顶尖985
  c985: "#ef4444",      // 红 — 985
  c211: "#f97316",      // 橙 — 211/双一流
  first: "#3b82f6",     // 蓝 — 一本
  regular: "#22c55e",   // 绿 — 本科
  unknown: "#9ca3af",   // 灰 — 未知/无排名
} as const;

/**
 * 国内院校标签 → badge 映射
 */
const CN_TAG_TO_BADGE: Record<string, { label: string; color: string }> = {
  "985": { label: "985", color: TIER_COLORS.c985 },
  "211": { label: "211", color: TIER_COLORS.c211 },
  "双一流": { label: "双一流", color: TIER_COLORS.c211 },
  "省重点一本": { label: "省一本", color: TIER_COLORS.first },
  "普通一本": { label: "一本", color: TIER_COLORS.first },
  "普通本科": { label: "本科", color: TIER_COLORS.regular },
};

/**
 * (#32) 根据对标国内档位决定颜色（统一中外）
 *
 * 优先用 equivalentCn（后端 single source of truth），fallback 到 QS 区间。
 */
function tierColor(result: UniversityResult): string {
  // 优先用后端 equivalentCn
  const eq = result.equivalentCn;
  if (eq) {
    if (eq.includes("顶尖")) return TIER_COLORS.elite985;
    if (eq === "985" || eq.includes("985")) return TIER_COLORS.c985;
    if (eq.includes("211") || eq.includes("双一流")) return TIER_COLORS.c211;
    if (eq.includes("一本")) return TIER_COLORS.first;
    if (eq.includes("本科")) return TIER_COLORS.regular;
  }

  // Fallback: QS 区间（按对标国内档位的阈值）
  if (result.qsRank != null) {
    if (result.qsRank <= 50) return TIER_COLORS.elite985;
    if (result.qsRank <= 100) return TIER_COLORS.c985;
    if (result.qsRank <= 300) return TIER_COLORS.c211;
    if (result.qsRank <= 500) return TIER_COLORS.first;
    return TIER_COLORS.regular;
  }

  // Fallback: tier
  switch (result.tier) {
    case "S": return TIER_COLORS.elite985;
    case "A": return TIER_COLORS.c985;
    case "B": return TIER_COLORS.c211;
    case "C": return TIER_COLORS.first;
    case "D": return TIER_COLORS.regular;
  }
  return TIER_COLORS.unknown;
}

/**
 * 根据院校信息生成显示 badge
 *
 * 优先级：
 * 1. 中国大陆院校（country=CN）用 domesticTag（985/211/双一流/一本等）
 * 2. 国外院校用 QS #排名 + 对标档位颜色
 * 3. 都没有就显示国家代码
 */
export function getDisplayBadge(result: UniversityResult): DisplayBadge {
  // Chinese universities: prefer domesticTag
  if (result.country === "CN" && result.domesticTag) {
    const mapped = CN_TAG_TO_BADGE[result.domesticTag];
    if (mapped) return mapped;
  }

  // Foreign universities: QS label + 对标档位颜色 (#32)
  if (result.qsRank != null) {
    return {
      label: `QS #${result.qsRank}`,
      color: tierColor(result),
    };
  }

  // Chinese without recognized tag
  if (result.country === "CN") {
    return { label: "本科", color: TIER_COLORS.regular };
  }

  // Fallback: country code + tier color
  return { label: result.country, color: tierColor(result) };
}

/**
 * 国内院校 domesticTag → 几本批次映射
 *
 * 985/211/双一流 都属于一本批次。
 * 普通本科 通常对应二本批次。
 * @returns "一本" | "二本" 或 null（未知标签）
 */
export function getCNBatch(domesticTag: string | null | undefined): string | null {
  if (!domesticTag) return null;
  if (
    domesticTag === "985" ||
    domesticTag === "211" ||
    domesticTag === "双一流" ||
    domesticTag === "省重点一本" ||
    domesticTag === "普通一本"
  ) {
    return "一本";
  }
  if (domesticTag === "普通本科") return "二本";
  return null;
}

/**
 * 计算国外院校相当于中国什么水平的描述
 *
 * 用于 tooltip / popup 的"对标国内"显示，让 HR 快速理解外校水平。
 *
 * 优先用 QS 世界排名映射；qsRank 为 null 时 fallback 到后端 tier 字段
 * （覆盖日東駒専 / 地方私立等没有 QS 排名的中档校）。两条路径输出文本
 * 都遵守 CLAUDE.md 硬约束，绝不出现 S/A/B/C/D 字眼。
 *
 * @returns 中文描述字符串；中国院校 / 既无 qsRank 也无 tier 时返回 null
 */
export function getEquivalentCNLevel(result: UniversityResult): string | null {
  // Chinese universities don't need equivalent
  if (result.country === "CN") return null;

  // Primary: 后端 equivalentCn 字段（single source of truth，hr_backend #83）
  if (result.equivalentCn != null) return result.equivalentCn;

  // Fallback: 用 QS 世界排名映射（向后兼容旧版本后端）
  if (result.qsRank != null) {
    const rank = result.qsRank;
    if (rank <= 50) return t("equiv.topEliteQs");
    if (rank <= 100) return t("equiv.elite");
    if (rank <= 300) return t("equiv.quasi");
    if (rank <= 500) return t("equiv.first");
    return t("equiv.regular");
  }

  // Fallback: 用后端 tier 字段映射（覆盖 qsRank=null 的中档校，例如日東駒専
  // 等冷门日本大学）。CLAUDE.md 硬约束 — 输出文本里绝不出现 S/A/B/C/D 字母。
  switch (result.tier) {
    case "S":
      return t("equiv.topEliteTier");
    case "A":
      return t("equiv.elite");
    case "B":
      return t("equiv.quasi");
    case "C":
      return t("equiv.first");
    case "D":
      return t("equiv.regular");
  }

  return null;
}

/**
 * 生成一行简短的院校亮点信息（用于 tooltip 副标题、popup 详情等）
 *
 * 示例输出：
 * - "985 · 双一流" （中国院校）
 * - "QS 世界 #20 · 美国" （国外院校）
 */
export function getUniversityHighlight(result: UniversityResult): string {
  const parts: string[] = [];

  if (result.country === "CN") {
    if (result.domesticTag) parts.push(result.domesticTag);
    if (result.qsRank) parts.push(`QS #${result.qsRank}`);
  } else {
    if (result.qsRank) parts.push(`QS 世界 #${result.qsRank}`);
    parts.push(result.country);
  }

  return parts.join(" · ") || result.country;
}
