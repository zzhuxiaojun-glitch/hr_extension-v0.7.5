/**
 * @file Lookup result parsing tests
 */

import { describe, it, expect } from "bun:test";
import { formatLastUpdatedAt, formatNationalRank } from "../lib/format";

describe("formatLastUpdatedAt", () => {
  it("formats ISO date as YYYY-MM-DD", () => {
    expect(formatLastUpdatedAt("2026-04-08T00:00:00Z")).toBe("2026-04-08");
  });

  it("returns null for null input", () => {
    expect(formatLastUpdatedAt(null)).toBeNull();
    expect(formatLastUpdatedAt(undefined)).toBeNull();
  });

  it("returns null for invalid date string", () => {
    expect(formatLastUpdatedAt("not-a-date")).toBeNull();
    expect(formatLastUpdatedAt("")).toBeNull();
  });

  it("strips time component", () => {
    expect(formatLastUpdatedAt("2026-04-08T15:30:45.123Z")).toBe("2026-04-08");
  });
});

describe("formatNationalRank", () => {
  it("formats rank as 第 N 名", () => {
    expect(formatNationalRank(1)).toBe("第 1 名");
    expect(formatNationalRank(20)).toBe("第 20 名");
    expect(formatNationalRank(100)).toBe("第 100 名");
  });

  it("returns null for null/undefined", () => {
    expect(formatNationalRank(null)).toBeNull();
    expect(formatNationalRank(undefined)).toBeNull();
  });

  it("returns null for non-positive values", () => {
    expect(formatNationalRank(0)).toBeNull();
    expect(formatNationalRank(-5)).toBeNull();
  });

  it("handles ranges with prefix", () => {
    // 排名前 10
    expect(formatNationalRank(5)).toContain("第");
    expect(formatNationalRank(5)).toContain("名");
  });
});

