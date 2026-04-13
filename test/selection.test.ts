/**
 * @file Selection trigger logic tests
 */

import { describe, it, expect } from "bun:test";
import { shouldShowIconForSelection } from "../lib/selection";

describe("shouldShowIconForSelection", () => {
  it("returns true for 2-char selection", () => {
    expect(shouldShowIconForSelection("清华")).toBe(true);
  });

  it("returns true for 40-char selection", () => {
    expect(shouldShowIconForSelection("a".repeat(40))).toBe(true);
  });

  it("returns false for empty string", () => {
    expect(shouldShowIconForSelection("")).toBe(false);
  });

  it("returns false for whitespace only", () => {
    expect(shouldShowIconForSelection("   ")).toBe(false);
  });

  it("returns false for single char", () => {
    expect(shouldShowIconForSelection("X")).toBe(false);
  });

  it("returns false for 41+ chars (too long, probably a paragraph)", () => {
    expect(shouldShowIconForSelection("a".repeat(41))).toBe(false);
  });

  it("returns true for any text passing length check (no university filter)", () => {
    expect(shouldShowIconForSelection("random text")).toBe(true);
    expect(shouldShowIconForSelection("普通文本")).toBe(true);
    expect(shouldShowIconForSelection("Hello World")).toBe(true);
  });

  it("trims whitespace before length check", () => {
    expect(shouldShowIconForSelection("  AB  ")).toBe(true);
    expect(shouldShowIconForSelection("  X  ")).toBe(false);
  });
});
