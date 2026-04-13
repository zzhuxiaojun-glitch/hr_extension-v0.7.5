/**
 * @file Tests for display badge logic
 * @description 根据 domesticTag / qsRank 决定插件显示的 badge，
 *              不使用 S/A/B/C/D 层级语言
 */

import { describe, it, expect } from "bun:test";
import { getDisplayBadge, getUniversityHighlight, getEquivalentCNLevel, getCNBatch } from "../lib/badge";
import { getUniversityIntro } from "../lib/intro";
import type { UniversityResult } from "../lib/api";

function make(overrides: Partial<UniversityResult>): UniversityResult {
  return {
    name: "测试大学",
    tier: "D",
    score: 30,
    country: "CN",
    qsRank: null,
    domesticTag: null,
    ...overrides,
  };
}

describe("getDisplayBadge", () => {
  describe("Chinese universities", () => {
    it("returns 985 badge for 985 domesticTag", () => {
      const badge = getDisplayBadge(make({ country: "CN", domesticTag: "985" }));
      expect(badge.label).toBe("985");
      expect(badge.color).toBeString();
      expect(badge.label).not.toContain("S");
    });

    it("returns 211 badge for 211 domesticTag", () => {
      const badge = getDisplayBadge(make({ country: "CN", domesticTag: "211" }));
      expect(badge.label).toBe("211");
    });

    it("returns 双一流 badge", () => {
      const badge = getDisplayBadge(make({ country: "CN", domesticTag: "双一流" }));
      expect(badge.label).toBe("双一流");
    });

    it("returns 一本 for 普通一本", () => {
      const badge = getDisplayBadge(make({ country: "CN", domesticTag: "普通一本" }));
      expect(badge.label).toBe("一本");
    });

    it("returns 省一本 for 省重点一本", () => {
      const badge = getDisplayBadge(make({ country: "CN", domesticTag: "省重点一本" }));
      expect(badge.label).toBe("省一本");
    });

    it("returns 本科 for 普通本科", () => {
      const badge = getDisplayBadge(make({ country: "CN", domesticTag: "普通本科" }));
      expect(badge.label).toBe("本科");
    });

    it("prefers 985 over qsRank for Chinese unis", () => {
      const badge = getDisplayBadge(make({ country: "CN", domesticTag: "985", qsRank: 20 }));
      expect(badge.label).toBe("985");
    });

    it("red color for 985", () => {
      const badge = getDisplayBadge(make({ country: "CN", domesticTag: "985" }));
      expect(badge.color).toBe("#ef4444");
    });

    it("orange color for 211", () => {
      const badge = getDisplayBadge(make({ country: "CN", domesticTag: "211" }));
      expect(badge.color).toBe("#f97316");
    });
  });

  describe("Foreign universities", () => {
    it("returns QS#20 for MIT-like university", () => {
      const badge = getDisplayBadge(make({ country: "US", qsRank: 20 }));
      expect(badge.label).toBe("QS #20");
    });

    it("returns QS#208 for Waseda-like university", () => {
      const badge = getDisplayBadge(make({ country: "JP", qsRank: 208 }));
      expect(badge.label).toBe("QS #208");
    });

    it("deep red for QS Top 50 (对标顶尖985)", () => {
      const badge = getDisplayBadge(make({ country: "US", qsRank: 1 }));
      expect(badge.color).toBe("#dc2626");
    });

    it("red for QS 51-100 (对标985)", () => {
      const badge = getDisplayBadge(make({ country: "UK", qsRank: 75 }));
      expect(badge.color).toBe("#ef4444");
    });

    it("orange for QS 101-300 (对标211)", () => {
      const badge = getDisplayBadge(make({ country: "JP", qsRank: 208 }));
      expect(badge.color).toBe("#f97316");
    });

    it("blue for QS 301-500 (对标一本)", () => {
      const badge = getDisplayBadge(make({ country: "KR", qsRank: 400 }));
      expect(badge.color).toBe("#3b82f6");
    });

    it("green for QS 500+ (对标本科)", () => {
      const badge = getDisplayBadge(make({ country: "CA", qsRank: 800 }));
      expect(badge.color).toBe("#22c55e");
    });
  });

  describe("Fallback", () => {
    it("shows country when no tag and no rank", () => {
      const badge = getDisplayBadge(make({ country: "DE", qsRank: null, domesticTag: null }));
      expect(badge.label).toBe("DE");
    });

    it("never contains S/A/B/C/D letters as label", () => {
      const inputs: UniversityResult[] = [
        make({ country: "CN", domesticTag: "985" }),
        make({ country: "CN", domesticTag: "211" }),
        make({ country: "US", qsRank: 1 }),
        make({ country: "JP", qsRank: 500 }),
      ];
      for (const input of inputs) {
        const badge = getDisplayBadge(input);
        expect(badge.label).not.toMatch(/^[SABCD]$/);
        expect(badge.label).not.toContain("顶尖");
        expect(badge.label).not.toContain("重点");
      }
    });
  });
});

describe("getCNBatch", () => {
  it("returns 一本 for 985", () => {
    expect(getCNBatch("985")).toBe("一本");
  });

  it("returns 一本 for 211", () => {
    expect(getCNBatch("211")).toBe("一本");
  });

  it("returns 一本 for 双一流", () => {
    expect(getCNBatch("双一流")).toBe("一本");
  });

  it("returns 一本 for 省重点一本", () => {
    expect(getCNBatch("省重点一本")).toBe("一本");
  });

  it("returns 一本 for 普通一本", () => {
    expect(getCNBatch("普通一本")).toBe("一本");
  });

  it("returns 二本 for 普通本科", () => {
    expect(getCNBatch("普通本科")).toBe("二本");
  });

  it("returns null for unknown tag", () => {
    expect(getCNBatch("unknown")).toBeNull();
    expect(getCNBatch(null)).toBeNull();
  });
});

describe("getUniversityIntro", () => {
  it("returns intro for 清华大学", () => {
    const intro = getUniversityIntro("清华大学");
    expect(intro).toBeString();
    expect(intro!.length).toBeGreaterThan(10);
  });

  it("returns intro for 北京大学", () => {
    const intro = getUniversityIntro("北京大学");
    expect(intro).toBeString();
    expect(intro!.length).toBeGreaterThan(10);
  });

  it("returns intro for MIT (by full name)", () => {
    const intro = getUniversityIntro("Massachusetts Institute of Technology");
    expect(intro).toBeString();
    expect(intro!.length).toBeGreaterThan(10);
  });

  it("returns intro for MIT alias", () => {
    expect(getUniversityIntro("MIT")).toBeString();
  });

  it("returns intro for Stanford", () => {
    const intro = getUniversityIntro("Stanford University");
    expect(intro).toBeString();
  });

  it("returns null for unknown university", () => {
    expect(getUniversityIntro("Random University")).toBeNull();
  });

  it("intro is short (under 100 chars)", () => {
    const names = ["清华大学", "北京大学", "复旦大学", "Massachusetts Institute of Technology"];
    for (const n of names) {
      const intro = getUniversityIntro(n);
      if (intro) expect(intro.length).toBeLessThan(100);
    }
  });
});

describe("getEquivalentCNLevel", () => {
  describe("foreign universities by QS rank", () => {
    it("returns top 985 equivalent for QS Top 50", () => {
      expect(getEquivalentCNLevel(make({ country: "US", qsRank: 1 }))).toContain("顶尖 985");
      expect(getEquivalentCNLevel(make({ country: "US", qsRank: 50 }))).toContain("顶尖 985");
    });

    it("returns 985 equivalent for QS 51-100", () => {
      const r = getEquivalentCNLevel(make({ country: "UK", qsRank: 75 }));
      expect(r).toContain("985");
      expect(r).not.toContain("顶尖");
    });

    it("returns 211 equivalent for QS 101-300", () => {
      expect(getEquivalentCNLevel(make({ country: "JP", qsRank: 200 }))).toContain("211");
      expect(getEquivalentCNLevel(make({ country: "JP", qsRank: 300 }))).toContain("211");
    });

    it("returns 一本 equivalent for QS 301-500", () => {
      expect(getEquivalentCNLevel(make({ country: "KR", qsRank: 400 }))).toContain("一本");
    });

    it("returns 本科 equivalent for QS 500+", () => {
      expect(getEquivalentCNLevel(make({ country: "CA", qsRank: 800 }))).toContain("本科");
    });
  });

  describe("Chinese universities", () => {
    it("returns null for Chinese universities (no equivalent needed)", () => {
      expect(getEquivalentCNLevel(make({ country: "CN", domesticTag: "985" }))).toBeNull();
    });
  });

  describe("foreign universities by tier (fallback when no QS rank)", () => {
    it("tier=S → 顶尖 985 equivalent", () => {
      const r = getEquivalentCNLevel(
        make({ country: "JP", qsRank: null, tier: "S" }),
      );
      expect(r).toContain("985");
    });

    it("tier=A → 985 equivalent (not 顶尖)", () => {
      const r = getEquivalentCNLevel(
        make({ country: "JP", qsRank: null, tier: "A" }),
      );
      expect(r).toContain("985");
      expect(r).not.toContain("顶尖");
    });

    it("tier=B → 211 / 双一流 equivalent", () => {
      const r = getEquivalentCNLevel(
        make({ country: "JP", qsRank: null, tier: "B" }),
      );
      expect(r).toContain("211");
    });

    it("tier=C (e.g. 日東駒専) → 普通一本 equivalent", () => {
      const r = getEquivalentCNLevel(
        make({ country: "JP", qsRank: null, tier: "C" }),
      );
      expect(r).toContain("一本");
      expect(r).not.toContain("顶尖");
    });

    it("tier=D → 普通本科 equivalent", () => {
      const r = getEquivalentCNLevel(
        make({ country: "JP", qsRank: null, tier: "D" }),
      );
      expect(r).toContain("本科");
    });

    it("Nihon University 实测 fixture (tier=C qsRank=null) → 普通一本", () => {
      const r = getEquivalentCNLevel(
        make({
          name: "Nihon University",
          country: "JP",
          qsRank: null,
          tier: "C",
        }),
      );
      expect(r).toContain("一本");
    });

    it("QS rank takes precedence over tier when both exist", () => {
      // QS rank 1 应该走 QS 路径返回"顶尖 985"，而不是 tier=B → 211
      const r = getEquivalentCNLevel(
        make({ country: "US", qsRank: 1, tier: "B" }),
      );
      expect(r).toContain("顶尖");
    });
  });

  describe("equivalentCn from backend (primary source of truth)", () => {
    it("uses backend equivalentCn when available", () => {
      const r = getEquivalentCNLevel(
        make({ country: "JP", qsRank: 501, tier: "B", equivalentCn: "211/双一流" }),
      );
      expect(r).toBe("211/双一流");
    });

    it("equivalentCn takes precedence over QS rank", () => {
      // QS #501 would map to "普通本科" locally, but backend says "一本"
      const r = getEquivalentCNLevel(
        make({ country: "JP", qsRank: 801, tier: "B", equivalentCn: "一本" }),
      );
      expect(r).toBe("一本");
    });

    it("falls back to QS rank when equivalentCn is null", () => {
      const r = getEquivalentCNLevel(
        make({ country: "US", qsRank: 1, equivalentCn: null }),
      );
      expect(r).toContain("顶尖 985");
    });

    it("falls back to QS rank when equivalentCn is undefined", () => {
      const r = getEquivalentCNLevel(
        make({ country: "US", qsRank: 75 }),
      );
      expect(r).toContain("985");
    });

    it("still returns null for Chinese universities even with equivalentCn", () => {
      expect(
        getEquivalentCNLevel(
          make({ country: "CN", equivalentCn: "985" }),
        ),
      ).toBeNull();
    });
  });

  describe("Edge cases", () => {
    it("returns null when foreign uni has no QS rank AND no tier AND no equivalentCn", () => {
      expect(
        getEquivalentCNLevel(
          make({ country: "US", qsRank: null, tier: undefined as any, equivalentCn: null }),
        ),
      ).toBeNull();
    });

    it("CN takes precedence: tier 字段被忽略", () => {
      // 中国院校永远返回 null，不管 tier 是啥
      expect(
        getEquivalentCNLevel(make({ country: "CN", qsRank: null, tier: "S" })),
      ).toBeNull();
    });

    it("never uses S/A/B/C/D letters in output", () => {
      const ranks = [1, 50, 75, 200, 400, 800];
      for (const rank of ranks) {
        const r = getEquivalentCNLevel(make({ country: "US", qsRank: rank }));
        expect(r).not.toMatch(/\b[SABCD]\b/);
      }
      // tier fallback path 也不能漏 letter
      for (const tier of ["S", "A", "B", "C", "D"] as const) {
        const r = getEquivalentCNLevel(
          make({ country: "JP", qsRank: null, tier }),
        );
        expect(r).not.toMatch(/\b[SABCD]\b/);
      }
    });
  });
});

describe("getUniversityHighlight", () => {
  it("returns 中国大陆 info row for Chinese uni", () => {
    const info = getUniversityHighlight(
      make({ country: "CN", domesticTag: "985", qsRank: 20 }),
    );
    expect(info).toContain("985");
  });

  it("returns QS info row for foreign uni", () => {
    const info = getUniversityHighlight(
      make({ country: "US", qsRank: 1 }),
    );
    expect(info).toContain("QS");
    expect(info).toContain("1");
  });

  it("omits tier and score from output", () => {
    const info = getUniversityHighlight(
      make({ country: "CN", domesticTag: "985", tier: "S", score: 95 }),
    );
    expect(info).not.toMatch(/\bS\b/);
    expect(info).not.toContain("95分");
    expect(info).not.toContain("顶尖");
  });
});
