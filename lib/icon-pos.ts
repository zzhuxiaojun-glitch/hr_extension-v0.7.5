/**
 * @file Floating icon 位置计算（纯函数，方便单测）
 */

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface Viewport {
  width: number;
  height: number;
  scrollX: number;
  scrollY: number;
}

export interface Position {
  x: number;
  y: number;
}

/** Floating icon 的尺寸（用于边界 clamp） */
export const ICON_SIZE = 22;

/** Selection rect 和 icon 之间的间距 */
const ICON_GAP = 4;

/**
 * 根据 selection rect + viewport 计算 icon 的绝对定位（页面坐标系）
 *
 * 规则：
 * 1. 默认放在 selection 右上角（rect.right + gap, rect.top + scrollY）
 * 2. 超出右边界时往左收
 * 3. 超出底部时往上收
 * 4. 不允许负坐标
 */
export function calcIconPosition(selectionRect: Rect, viewport: Viewport): Position {
  let x = selectionRect.right + ICON_GAP;
  let y = selectionRect.top + viewport.scrollY;

  // Clamp right edge
  if (x + ICON_SIZE > viewport.width) {
    x = viewport.width - ICON_SIZE;
  }

  // Clamp bottom edge (in viewport coordinates: top relative to viewport)
  const yInViewport = y - viewport.scrollY;
  if (yInViewport + ICON_SIZE > viewport.height) {
    y = viewport.scrollY + viewport.height - ICON_SIZE;
  }

  // No negative
  if (x < 0) x = 0;
  if (y < 0) y = 0;

  return { x, y };
}
