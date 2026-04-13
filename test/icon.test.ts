/**
 * @file Floating icon position calculation tests
 */

import { describe, it, expect } from "bun:test";
import { calcIconPosition, type Rect } from "../lib/icon-pos";

const VIEW = { width: 1280, height: 800, scrollX: 0, scrollY: 0 };

function rect(left: number, top: number, width = 100, height = 20): Rect {
  return { left, top, right: left + width, bottom: top + height, width, height };
}

describe("calcIconPosition", () => {
  it("places icon to the right of the selection", () => {
    const r = rect(100, 200);
    const pos = calcIconPosition(r, VIEW);
    expect(pos.x).toBe(r.right + 4);
    expect(pos.y).toBe(r.top + VIEW.scrollY);
  });

  it("includes scrollY in y position", () => {
    const r = rect(100, 200);
    const pos = calcIconPosition(r, { ...VIEW, scrollY: 500 });
    expect(pos.y).toBe(r.top + 500);
  });

  it("clamps icon inside viewport on the right edge", () => {
    const r = rect(1270, 100); // very close to right edge
    const pos = calcIconPosition(r, VIEW);
    // icon size 22, should not exceed width
    expect(pos.x + 22).toBeLessThanOrEqual(VIEW.width);
  });

  it("clamps icon inside viewport on the bottom edge", () => {
    const r = rect(100, 790); // very close to bottom
    const pos = calcIconPosition(r, VIEW);
    // icon size 22 visible portion
    expect(pos.y - VIEW.scrollY + 22).toBeLessThanOrEqual(VIEW.height);
  });

  it("never has negative position", () => {
    const r = rect(-50, -10);
    const pos = calcIconPosition(r, VIEW);
    expect(pos.x).toBeGreaterThanOrEqual(0);
    expect(pos.y).toBeGreaterThanOrEqual(0);
  });
});
