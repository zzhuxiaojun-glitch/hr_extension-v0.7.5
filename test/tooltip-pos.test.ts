/**
 * @file clampTooltipToViewport 纯函数单元测试（issue #1）
 *
 * 根据 anchor 位置 + 测量出的 tooltip 尺寸 + 当前 viewport，返回
 * 保证 tooltip 完整可见的 (x, y)。所有坐标都是页面绝对坐标（含 scroll）。
 */

import { describe, it, expect } from "bun:test";
import { clampTooltipToViewport } from "../lib/tooltip-pos";
import type { Viewport } from "../lib/icon-pos";

const SIZE = { width: 300, height: 200 };
const VP: Viewport = { width: 1280, height: 800, scrollX: 0, scrollY: 0 };

describe("clampTooltipToViewport — happy path (#1)", () => {
  it("fully inside viewport: returns anchor unchanged", () => {
    const anchor = { x: 100, y: 100 };
    expect(clampTooltipToViewport(anchor, SIZE, VP)).toEqual({ x: 100, y: 100 });
  });

  it("centered anchor: unchanged", () => {
    const anchor = { x: 400, y: 300 };
    expect(clampTooltipToViewport(anchor, SIZE, VP)).toEqual({ x: 400, y: 300 });
  });
});

describe("clampTooltipToViewport — right/bottom overflow (#1)", () => {
  it("right overflow: shifts left so right edge stays within viewport (minus padding)", () => {
    const anchor = { x: 1100, y: 100 }; // 1100+300=1400 > 1280
    const result = clampTooltipToViewport(anchor, SIZE, VP);
    // maxX = 1280 - 300 - 8 = 972
    expect(result.x).toBe(972);
    expect(result.y).toBe(100);
  });

  it("bottom overflow: shifts up", () => {
    const anchor = { x: 100, y: 700 }; // 700+200=900 > 800
    const result = clampTooltipToViewport(anchor, SIZE, VP);
    // maxY = 800 - 200 - 8 = 592
    expect(result.y).toBe(592);
    expect(result.x).toBe(100);
  });

  it("right + bottom overflow: clamps both", () => {
    const anchor = { x: 1200, y: 750 };
    const result = clampTooltipToViewport(anchor, SIZE, VP);
    expect(result.x).toBe(972);
    expect(result.y).toBe(592);
  });
});

describe("clampTooltipToViewport — left/top overflow (#1)", () => {
  it("left overflow (negative anchor): shifts right to padding", () => {
    const anchor = { x: -50, y: 100 };
    const result = clampTooltipToViewport(anchor, SIZE, VP);
    expect(result.x).toBe(8); // minX = scrollX + padding
    expect(result.y).toBe(100);
  });

  it("anchor at x=0: pushed to padding", () => {
    const anchor = { x: 0, y: 100 };
    const result = clampTooltipToViewport(anchor, SIZE, VP);
    expect(result.x).toBe(8);
  });

  it("top overflow: shifts down to padding", () => {
    const anchor = { x: 100, y: -20 };
    const result = clampTooltipToViewport(anchor, SIZE, VP);
    expect(result.y).toBe(8);
  });

  it("top + left overflow: clamps both", () => {
    const anchor = { x: -10, y: -10 };
    const result = clampTooltipToViewport(anchor, SIZE, VP);
    expect(result).toEqual({ x: 8, y: 8 });
  });
});

describe("clampTooltipToViewport — scrolled page (#1)", () => {
  it("scrolled down 500px: viewport bottom boundary accounts for scrollY", () => {
    const vp: Viewport = { width: 1280, height: 800, scrollX: 0, scrollY: 500 };
    const anchor = { x: 100, y: 1250 }; // anchor_y_in_viewport = 1250-500 = 750; 750+200 > 800
    const result = clampTooltipToViewport(anchor, SIZE, vp);
    // maxY = 500 + 800 - 200 - 8 = 1092
    expect(result.y).toBe(1092);
  });

  it("scrolled down: anchor near viewport top edge (above scroll) clamps to scrollY+padding", () => {
    const vp: Viewport = { width: 1280, height: 800, scrollX: 0, scrollY: 500 };
    const anchor = { x: 100, y: 480 }; // above current viewport's top (500)
    const result = clampTooltipToViewport(anchor, SIZE, vp);
    expect(result.y).toBe(508); // scrollY + padding
  });

  it("horizontally scrolled: works the same", () => {
    const vp: Viewport = { width: 1280, height: 800, scrollX: 200, scrollY: 0 };
    const anchor = { x: 180, y: 100 }; // < scrollX
    const result = clampTooltipToViewport(anchor, SIZE, vp);
    expect(result.x).toBe(208); // scrollX + padding
  });
});

describe("clampTooltipToViewport — tooltip bigger than viewport (#1)", () => {
  it("tooltip wider than viewport: pin to left padding (top-left wins)", () => {
    const huge = { width: 2000, height: 200 };
    const anchor = { x: 500, y: 100 };
    const result = clampTooltipToViewport(anchor, huge, VP);
    // maxX = 1280 - 2000 - 8 = -728 < minX (8)
    // 按 clamp 逻辑最终夹到 minX
    expect(result.x).toBe(8);
  });

  it("tooltip taller than viewport: pin to top padding", () => {
    const huge = { width: 300, height: 2000 };
    const anchor = { x: 100, y: 300 };
    const result = clampTooltipToViewport(anchor, huge, VP);
    expect(result.y).toBe(8);
  });
});

describe("clampTooltipToViewport — custom padding (#1)", () => {
  it("padding=0: edge-aligned clamp", () => {
    const anchor = { x: 1100, y: 100 };
    const result = clampTooltipToViewport(anchor, SIZE, VP, 0);
    expect(result.x).toBe(980); // 1280-300
  });

  it("padding=16: larger margin from edges", () => {
    const anchor = { x: 1100, y: 100 };
    const result = clampTooltipToViewport(anchor, SIZE, VP, 16);
    expect(result.x).toBe(964); // 1280-300-16
  });
});
