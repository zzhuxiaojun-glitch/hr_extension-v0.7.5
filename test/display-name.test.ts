/**
 * @file pickDisplayName 纯函数单元测试（issue #2）
 *
 * 显示规则：
 * - CN 院校        → 直接返回 name（已是中文）
 * - JP/KR/TW/HK    → aliases 里第一个含 CJK 的条目；找不到 fallback name
 * - 其他（欧美等） → name；如果 aliases 有简体中文变体则拼 `${name}（${cn}）`
 */

import { describe, it, expect } from "bun:test";
import { pickDisplayName } from "../lib/display-name";
import type { UniversityResult } from "../lib/api";

function make(partial: Partial<UniversityResult>): UniversityResult {
  return {
    name: "Test University",
    tier: "B",
    score: 70,
    country: "US",
    aliases: [],
    ...partial,
  };
}

describe("pickDisplayName — JP/KR/TW/HK (#2)", () => {
  it("Keio: returns 慶應義塾大学 (日文汉字原名) instead of Keio University", () => {
    const row = make({
      name: "Keio University",
      country: "JP",
      aliases: [
        "慶應義塾大学",
        "慶應",
        "Keio",
        "Keio Daigaku",
        "庆应义塾大学",
        "庆应",
      ],
    });
    expect(pickDisplayName(row)).toBe("慶應義塾大学");
  });

  it("Waseda: returns 早稲田大学", () => {
    const row = make({
      name: "Waseda University",
      country: "JP",
      aliases: [
        "早稲田大学",
        "早稲田",
        "早大",
        "Waseda",
        "Waseda Daigaku",
        "早稻田大学",
      ],
    });
    expect(pickDisplayName(row)).toBe("早稲田大学");
  });

  it("UTokyo: returns 東京大学", () => {
    const row = make({
      name: "The University of Tokyo",
      country: "JP",
      aliases: ["東京大学", "東大", "UTokyo", "Tokyo Daigaku"],
    });
    expect(pickDisplayName(row)).toBe("東京大学");
  });

  it("KR Seoul National University: returns 서울대학교 or 首尔大学 (any CJK alias)", () => {
    const row = make({
      name: "Seoul National University",
      country: "KR",
      aliases: ["서울대학교", "SNU", "首尔大学"],
    });
    // 首尔大学 is CJK Unified Ideographs (Chinese characters), Korean Hangul 서울 is NOT
    // in U+4E00-U+9FFF range, so picker should skip it and pick "首尔大学"
    expect(pickDisplayName(row)).toBe("首尔大学");
  });

  it("HK HKU: returns 香港大学", () => {
    const row = make({
      name: "The University of Hong Kong",
      country: "HK",
      aliases: ["香港大学", "HKU", "港大"],
    });
    expect(pickDisplayName(row)).toBe("香港大学");
  });

  it("TW NTU: returns 台湾大学", () => {
    const row = make({
      name: "National Taiwan University",
      country: "TW",
      aliases: ["台湾大学", "國立臺灣大學", "NTU", "台大"],
    });
    expect(pickDisplayName(row)).toBe("台湾大学");
  });

  it("JP with no CJK alias: fallback to English name", () => {
    const row = make({
      name: "Some Japan School",
      country: "JP",
      aliases: ["SJS", "Some Japan"],
    });
    expect(pickDisplayName(row)).toBe("Some Japan School");
  });

  it("JP with empty aliases: fallback to English name", () => {
    const row = make({
      name: "Lonely JP University",
      country: "JP",
      aliases: [],
    });
    expect(pickDisplayName(row)).toBe("Lonely JP University");
  });

  it("JP with aliases undefined/null: fallback to English name", () => {
    const row = make({
      name: "No Alias University",
      country: "JP",
      aliases: undefined as unknown as string[],
    });
    expect(pickDisplayName(row)).toBe("No Alias University");
  });
});

describe("pickDisplayName — CN (#2)", () => {
  it("清华大学: returns name as-is", () => {
    const row = make({
      name: "清华大学",
      country: "CN",
      aliases: ["Tsinghua University", "Tsinghua"],
    });
    expect(pickDisplayName(row)).toBe("清华大学");
  });

  it("北京大学: returns name as-is even with English aliases", () => {
    const row = make({
      name: "北京大学",
      country: "CN",
      aliases: ["Peking University", "PKU", "北大"],
    });
    expect(pickDisplayName(row)).toBe("北京大学");
  });
});

describe("pickDisplayName — Western universities (#2)", () => {
  it("MIT: no Chinese alias → returns English only", () => {
    const row = make({
      name: "Massachusetts Institute of Technology",
      country: "US",
      aliases: ["MIT", "マサチューセッツ工科大学"],
    });
    expect(pickDisplayName(row)).toBe("Massachusetts Institute of Technology");
  });

  it("MIT: with Chinese alias → returns `name（中文）`", () => {
    const row = make({
      name: "Massachusetts Institute of Technology",
      country: "US",
      aliases: ["MIT", "麻省理工学院", "麻省理工"],
    });
    expect(pickDisplayName(row)).toBe(
      "Massachusetts Institute of Technology（麻省理工学院）",
    );
  });

  it("Oxford: no Chinese alias → English only", () => {
    const row = make({
      name: "University of Oxford",
      country: "UK",
      aliases: ["Oxford", "オックスフォード大学"],
    });
    expect(pickDisplayName(row)).toBe("University of Oxford");
  });

  it("Oxford with Chinese alias → bilingual", () => {
    const row = make({
      name: "University of Oxford",
      country: "UK",
      aliases: ["Oxford", "牛津大学"],
    });
    expect(pickDisplayName(row)).toBe("University of Oxford（牛津大学）");
  });

  it("Western with multiple Chinese aliases: picks the first CJK alias", () => {
    const row = make({
      name: "Stanford University",
      country: "US",
      aliases: ["Stanford", "斯坦福大学", "斯坦福"],
    });
    expect(pickDisplayName(row)).toBe("Stanford University（斯坦福大学）");
  });

  it("Western with empty aliases: English only (no crash)", () => {
    const row = make({
      name: "Some University",
      country: "DE",
      aliases: [],
    });
    expect(pickDisplayName(row)).toBe("Some University");
  });

  it("Western with undefined aliases: English only (no crash)", () => {
    const row = make({
      name: "Some University",
      country: "FR",
      aliases: undefined as unknown as string[],
    });
    expect(pickDisplayName(row)).toBe("Some University");
  });
});

describe("pickDisplayName — edge cases (#2)", () => {
  it("empty name with CJK alias in JP: returns the CJK alias", () => {
    const row = make({
      name: "",
      country: "JP",
      aliases: ["東京大学"],
    });
    expect(pickDisplayName(row)).toBe("東京大学");
  });

  it("country unknown (empty string): behaves as western", () => {
    const row = make({
      name: "Mystery School",
      country: "",
      aliases: ["神秘学校"],
    });
    expect(pickDisplayName(row)).toBe("Mystery School（神秘学校）");
  });

  it("country is lowercase jp: still matched (case-insensitive)", () => {
    const row = make({
      name: "Kyoto University",
      country: "jp",
      aliases: ["京都大学"],
    });
    expect(pickDisplayName(row)).toBe("京都大学");
  });
});
