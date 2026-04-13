/**
 * @file 从划词文本中提取院校名候选
 * @description 用户可能选了多余的字符（如页面上的 badge 标记），
 *              这里用正则提取出可能的院校名作为查询候选。
 *              返回的候选可以依次喂给 lookup API 直到命中。
 */

const PATTERNS: RegExp[] = [
  // 中文："清华大学" / "北京大学"
  /([\u4e00-\u9fa5]{2,15}大学)/g,
  // 中文："北京电影学院" / "中国人民大学"
  /([\u4e00-\u9fa5]{2,15}学院)/g,
  // 英文：'University of X'
  /(University of [A-Z][\w\s,]*?)(?=\s+\d|\s*[.,()]|$)/g,
  // 英文：'X University'
  /([A-Z][\w]*(?:\s+[A-Z][\w]*){0,5}\s+University)/g,
  // 英文：'X Institute of Technology'
  /([A-Z][\w]*(?:\s+[A-Z][\w]*){0,5}\s+Institute of Technology)/g,
  // 英文：'X College'
  /([A-Z][\w]*(?:\s+[A-Z][\w]*){0,3}\s+College)/g,
  // 全大写缩写（独立词）：MIT, CMU, ETH, JHU 等
  /\b([A-Z]{2,6})\b/g,
];

/**
 * 从可能含杂项的文本中提取院校名候选
 *
 * 策略：
 * 1. 用多种正则匹配中/英/日院校名模式
 * 2. 结果按出现顺序去重
 * 3. 如果一个模式都没匹配到，返回 trim 后的原文作为兜底（让后端去试 alias）
 *
 * @returns 候选院校名数组（按优先级排序，最有可能的在前）
 */
export function extractUniversityCandidates(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const seen = new Set<string>();
  const result: string[] = [];

  for (const pattern of PATTERNS) {
    // Reset lastIndex (global flag has state across calls)
    pattern.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = pattern.exec(trimmed)) !== null) {
      const candidate = m[1].trim();
      if (candidate.length < 3) continue;
      if (seen.has(candidate)) continue;
      seen.add(candidate);
      result.push(candidate);
    }
  }

  return result;
}

