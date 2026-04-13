/**
 * @file 从划词文本中提取院校名候选的测试
 * @description 用户可能划多了（包含网页本身的 badge 文字），需要从中提取真正的院校名
 */

import { describe, it, expect } from "bun:test";
import { extractUniversityCandidates } from "../lib/extract";

describe("extractUniversityCandidates", () => {
  describe("Chinese universities", () => {
    it("extracts 大学 from clean input", () => {
      expect(extractUniversityCandidates("清华大学")).toContain("清华大学");
    });

    it("extracts 大学 from input with trailing badge text", () => {
      expect(extractUniversityCandidates("西北工业大学 S (985/QS50)")).toContain("西北工业大学");
    });

    it("extracts 大学 from input with surrounding noise", () => {
      const result = extractUniversityCandidates("学校：清华大学 (985/QS#20)");
      expect(result).toContain("清华大学");
    });

    it("extracts 学院 from input", () => {
      expect(extractUniversityCandidates("北京电影学院 A (211)")).toContain("北京电影学院");
    });

    it("extracts multiple Chinese unis when present", () => {
      const result = extractUniversityCandidates("清华大学 vs 北京大学");
      expect(result).toContain("清华大学");
      expect(result).toContain("北京大学");
    });

    it("extracts the longest matching name (greedy)", () => {
      // 西北工业大学 has 西北 inside but extractor should prefer the full name
      const result = extractUniversityCandidates("西北工业大学 985");
      expect(result[0]).toBe("西北工业大学");
    });
  });

  describe("English universities", () => {
    it("extracts 'X University' pattern", () => {
      const result = extractUniversityCandidates("Harvard University - 2025");
      expect(result).toContain("Harvard University");
    });

    it("extracts 'University of X' pattern", () => {
      const result = extractUniversityCandidates("University of Tokyo (QS#28)");
      expect(result).toContain("University of Tokyo");
    });

    it("extracts 'Institute of Technology' pattern", () => {
      const result = extractUniversityCandidates("Massachusetts Institute of Technology - founded 1861");
      expect(result).toContain("Massachusetts Institute of Technology");
    });

    it("extracts 'X College' pattern", () => {
      const result = extractUniversityCandidates("Dartmouth College ranks #15");
      expect(result).toContain("Dartmouth College");
    });
  });

  describe("Japanese universities", () => {
    it("extracts 大学 from Japanese", () => {
      const result = extractUniversityCandidates("早稲田大学 (Waseda University)");
      expect(result).toContain("早稲田大学");
    });
  });

  describe("Edge cases", () => {
    it("returns empty array for no university name", () => {
      expect(extractUniversityCandidates("hello world")).toEqual([]);
    });

    it("returns empty array for empty input", () => {
      expect(extractUniversityCandidates("")).toEqual([]);
    });

    it("ignores too-short Chinese 大学 (single char prefix)", () => {
      // Should not extract "Y大学" with only single char prefix
      const result = extractUniversityCandidates("Y大学 something");
      expect(result.every((s) => s.length >= 3)).toBe(true);
    });

    it("dedupes when same name appears twice", () => {
      const result = extractUniversityCandidates("清华大学 清华大学");
      expect(result.filter((n) => n === "清华大学").length).toBe(1);
    });

    it("returns raw text as fallback when no pattern matches", () => {
      // For things that don't match any pattern but might still be a valid name
      // (e.g. abbreviations like "MIT", "CMU" — backend can lookup via aliases)
      const result = extractUniversityCandidates("MIT");
      expect(result).toContain("MIT");
    });
  });
});

