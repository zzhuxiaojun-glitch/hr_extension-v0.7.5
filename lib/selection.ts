/**
 * @file Selection trigger logic (pure functions)
 */

const MIN_LEN = 2;
const MAX_LEN = 40;

/**
 * 是否应该为这段选中文本显示 floating icon
 *
 * 规则：
 * - trim 后长度在 MIN_LEN 到 MAX_LEN 之间
 * - 不再做"是否像院校名"的过滤 — 让用户自己决定
 *
 * @param text 选中的原始文本
 */
export function shouldShowIconForSelection(text: string): boolean {
  const trimmed = text.trim();
  if (trimmed.length < MIN_LEN) return false;
  if (trimmed.length > MAX_LEN) return false;
  return true;
}
