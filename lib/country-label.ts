/**
 * @file 国家代码 → 本地化标签（#6 review followup + #4 i18n refactor）
 *
 * 从 v0.6.3 开始路由到 lib/i18n.ts 的 country.* key table，不再维护本地字面量。
 * 未来加新 locale 时只改 lib/i18n.ts 的 strings 对象即可。
 */

import { t } from "./i18n";

/**
 * 返回给定国家代码的本地化显示名；未知代码 fallback 返回代码本身。
 *
 * 具体 locale 从 lib/i18n.ts 的 CURRENT_LOCALE 决定。当前固定 zh-CN。
 */
export function getCountryLabel(countryCode: string): string {
  const key = `country.${countryCode}`;
  const label = t(key);
  // t() safe fallback 时会返回 key 本身 (e.g. "country.XX")，检测一下还原成 code
  return label === key ? countryCode : label;
}
