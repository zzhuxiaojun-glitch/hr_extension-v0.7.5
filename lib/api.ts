import { extractUniversityCandidates } from "./extract";

const API_BASE = import.meta.env.VITE_API_BASE ?? "https://hrapi.keiten-jp.com";

export interface UniversityResult {
  name: string;
  tier: "S" | "A" | "B" | "C" | "D";
  score: number;
  country: string;
  /** 别名数组：CJK 原名 / 英文变体 / 缩写等。pickDisplayName (#2) 依赖此字段选择显示名 */
  aliases?: string[] | null;
  qsRank?: number | null;
  domesticTag?: string | null;
  /** 数据最后更新时间 ISO，由后端 issue #27 Phase A 提供，旧 API 无此字段 */
  lastUpdatedAt?: string | null;
  /** 数据来源 URL，由后端 issue #27 Phase A 提供 */
  sourceUrl?: string | null;
  /** 数据来源类型: seed / cron / manual */
  sourceType?: "seed" | "cron" | "manual" | null;
  /** 国内综合排名（来自软科 BCUR），仅中国院校。后端 issue #27 提供 */
  nationalRank?: number | null;
  /** 软科排名榜单 URL */
  nationalRankSource?: string | null;
  /** 软科评分 */
  shanghaiRankingScore?: number | null;
  /** 对标国内等级（后端 single source of truth），如 "985" / "211/双一流" / "一本" / "本科" */
  equivalentCn?: string | null;
}

const TIER_SCORE: Record<string, number> = {
  S: 95, A: 85, B: 70, C: 55, D: 30,
};

export async function lookupUniversity(
  name: string,
): Promise<UniversityResult | null> {
  const res = await fetch(
    `${API_BASE}/api/universities/lookup?name=${encodeURIComponent(name)}`,
  );
  if (!res.ok) {
    if (res.status === 404) return null;
    throw new Error(`Server error: ${res.status}`);
  }
  const data = await res.json();
  if (data.error) return null;
  return {
    name: data.name,
    tier: data.tier,
    score: TIER_SCORE[data.tier] ?? 30,
    country: data.country,
    // 透传 aliases 是 pickDisplayName (#2) / 中日韩 CJK 原名显示的关键字段
    // 之前漏掉，导致 sidepanel UniversityCard 显示英文 name 不显示日文汉字
    aliases: data.aliases ?? null,
    qsRank: data.qsRank,
    domesticTag: data.domesticTag,
    lastUpdatedAt: data.lastUpdatedAt ?? null,
    sourceUrl: data.sourceUrl ?? null,
    sourceType: data.sourceType ?? null,
    nationalRank: data.nationalRank ?? null,
    nationalRankSource: data.nationalRankSource ?? null,
    shanghaiRankingScore: data.shanghaiRankingScore ?? null,
    equivalentCn: data.equivalentCn ?? null,
  };
}

/**
 * 多重 fallback lookup：
 * 1. 先用原始文本试
 * 2. 如果失败，从文本中提取院校名候选，依次试
 *
 * 处理用户划词包含网页 badge 文字的场景（如 "西北工业大学 S (985/QS50)"）
 *
 * @returns 第一个命中的结果，全部失败返回 null
 */
export async function lookupUniversityWithFallback(
  text: string,
): Promise<UniversityResult | null> {
  // 1. Try raw text first
  try {
    const direct = await lookupUniversity(text);
    if (direct) return direct;
  } catch {
    // network error - keep trying
  }

  // 2. Try extracted candidates
  const candidates = extractUniversityCandidates(text);
  for (const candidate of candidates) {
    if (candidate === text.trim()) continue; // already tried
    try {
      const result = await lookupUniversity(candidate);
      if (result) return result;
    } catch {
      // continue to next candidate
    }
  }

  return null;
}

/* ── Suggest API (backend issue #30) ──────────────────────── */

export interface SuggestResult {
  name: string;
  aliases?: string[];
  country: string;
  tier: "S" | "A" | "B" | "C" | "D";
  qsRank?: number | null;
  nationalRank?: number | null;
  domesticTag?: string | null;
}

export interface SuggestResponse {
  query: string;
  results: SuggestResult[];
  total: number;
}

/**
 * 模糊匹配多个院校（top N）
 * 用于"用户划词不完整"的自动联想补全
 *
 * 后端 issue #30 完成后启用。
 *
 * 兼容两种响应：
 * - 裸数组 `[...]` (当前 v2.8.0 实际行为，issue #32 跟踪)
 * - 包装对象 `{query, results, total}` (#30 spec，#32 修复后)
 */
export async function suggestUniversities(
  query: string,
  limit = 5,
): Promise<SuggestResponse | null> {
  try {
    const res = await fetch(
      `${API_BASE}/api/universities/suggest?q=${encodeURIComponent(query)}&limit=${limit}`,
    );
    if (!res.ok) return null;
    const data = await res.json();
    return normalizeSuggestResponse(data, query);
  } catch {
    return null;
  }
}

/**
 * 兼容化 suggest API 响应：裸数组 → 包装对象
 * @export 用于测试
 */
export function normalizeSuggestResponse(
  data: any,
  query: string,
): SuggestResponse | null {
  if (!data) return null;
  // Already wrapped
  if (typeof data === "object" && Array.isArray(data.results)) {
    return {
      query: data.query ?? query,
      results: data.results,
      total: typeof data.total === "number" ? data.total : data.results.length,
    };
  }
  // Plain array (current backend behavior, issue #32)
  if (Array.isArray(data)) {
    return {
      query,
      results: data,
      total: data.length,
    };
  }
  return null;
}
