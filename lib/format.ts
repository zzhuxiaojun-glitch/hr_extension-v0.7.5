/**
 * @file 通用格式化工具
 */

import { t } from "./i18n";

/**
 * ISO date string → YYYY-MM-DD
 *
 * @returns 格式化后的日期，无效输入返回 null
 */
export function formatLastUpdatedAt(
  iso: string | null | undefined,
): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * 国内排名整数 → 中文显示（"第 N 名"）
 *
 * @returns 格式化后的中文，无效输入返回 null
 */
export function formatNationalRank(
  rank: number | null | undefined,
): string | null {
  if (rank == null) return null;
  if (rank <= 0) return null;
  return t("format.rankPosition", { n: rank });
}
