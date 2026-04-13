/**
 * @file Tooltip 视口边界 clamp 纯函数（#1）
 *
 * 问题：tooltip 定位贴近浏览器视口边缘时（左 / 右 / 上 / 下），
 * 内容会伸出视口被截断。修法：measure 出实际 tooltip 尺寸后，
 * 根据 viewport 边界把左上角 (x, y) 收回到可见范围内。
 *
 * 纯函数方便单测，DOM 集成在 lib/tooltip.ts 里做。
 */

import type { Viewport, Position } from "./icon-pos";

/**
 * 根据 anchor 点（想放置 tooltip 的页面绝对坐标 top-left）、tooltip 测量尺寸、
 * 当前 viewport，返回保证 tooltip 完整可见的修正后 (x, y)。
 *
 * 优先级：右下 clamp > 左上 clamp。tooltip 尺寸超过 viewport 时，
 * 左上对齐 padding（保头部信息可见，允许右下溢出）。
 *
 * @param anchor     期望放置的 tooltip 左上角（页面绝对坐标）
 * @param size       tooltip 渲染后测量到的尺寸 {width, height}
 * @param viewport   当前视口尺寸 + 滚动位置
 * @param padding    距视口边的安全距离，默认 8px
 */
export function clampTooltipToViewport(
  anchor: Position,
  size: { width: number; height: number },
  viewport: Viewport,
  padding = 8,
): Position {
  let x = anchor.x;
  let y = anchor.y;

  const minX = viewport.scrollX + padding;
  const minY = viewport.scrollY + padding;
  const maxX = viewport.scrollX + viewport.width - size.width - padding;
  const maxY = viewport.scrollY + viewport.height - size.height - padding;

  // 先处理右 / 下溢出（x 超过 maxX 时往左收）
  if (x > maxX) x = maxX;
  if (y > maxY) y = maxY;

  // 再处理左 / 上溢出（包括 tooltip 比 viewport 大的情况，
  // maxX < minX 时下面这步把 x 拉回 minX，保左上角可见）
  if (x < minX) x = minX;
  if (y < minY) y = minY;

  return { x, y };
}
