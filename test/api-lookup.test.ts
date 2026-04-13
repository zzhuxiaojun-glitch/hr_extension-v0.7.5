/**
 * @file lookupUniversity 透传字段测试 (sidepanel name 显示 bug fix)
 *
 * Bug 根因：lib/api.ts 的 lookupUniversity 手动 destructure backend response
 * 但**没透传 aliases 字段**，导致 sidepanel UniversityCard 走 pickDisplayName
 * 时拿不到 aliases，fallback 到英文 name 显示。
 *
 * 测试覆盖：lookupUniversity 必须透传 aliases（和其它 enrichment 字段）。
 */

import { describe, it, expect, afterEach } from "bun:test";
import { lookupUniversity, type UniversityResult } from "../lib/api";

describe("lookupUniversity — field passthrough", () => {
  const originalFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("透传 aliases 字段（修 sidepanel name 显示 bug）", async () => {
    const fakeResponse = {
      name: "Keio University",
      tier: "B",
      country: "JP",
      qsRank: 189,
      domesticTag: null,
      lastUpdatedAt: "2026-04-11T00:00:00Z",
      sourceUrl: null,
      nationalRank: null,
      nationalRankSource: null,
      shanghaiRankingScore: null,
      aliases: ["慶應義塾大学", "慶應", "Keio", "Keio Daigaku", "庆应义塾大学", "庆应"],
    };
    globalThis.fetch = (async () =>
      new Response(JSON.stringify(fakeResponse), {
        status: 200,
      })) as unknown as typeof fetch;

    const result = await lookupUniversity("Keio");
    expect(result).not.toBeNull();
    expect(result?.aliases).toEqual([
      "慶應義塾大学",
      "慶應",
      "Keio",
      "Keio Daigaku",
      "庆应义塾大学",
      "庆应",
    ]);
  });

  it("aliases 字段缺失时 result.aliases 是 null 或 undefined（不抛错）", async () => {
    // 老后端没 aliases 字段
    const fakeResponse = {
      name: "Old University",
      tier: "B",
      country: "US",
      qsRank: 100,
      domesticTag: null,
    };
    globalThis.fetch = (async () =>
      new Response(JSON.stringify(fakeResponse), {
        status: 200,
      })) as unknown as typeof fetch;

    const result = await lookupUniversity("Old University");
    expect(result).not.toBeNull();
    // aliases 是 null 或 undefined 都可以接受，重点是不 throw
    expect(result?.aliases ?? null).toBeNull();
  });

  it("透传所有 enrichment 字段（lastUpdatedAt / sourceUrl / nationalRank 等都不漏）", async () => {
    const fakeResponse = {
      name: "Tsinghua University",
      tier: "S",
      country: "CN",
      qsRank: 20,
      domesticTag: "985",
      lastUpdatedAt: "2026-04-11T00:00:00Z",
      sourceUrl: "https://example.com",
      sourceType: "cron",
      nationalRank: 1,
      nationalRankSource: "https://shanghairanking.cn",
      shanghaiRankingScore: 1018.6,
      aliases: ["清华大学", "Tsinghua"],
    };
    globalThis.fetch = (async () =>
      new Response(JSON.stringify(fakeResponse), {
        status: 200,
      })) as unknown as typeof fetch;

    const r = await lookupUniversity("清华大学");
    expect(r?.lastUpdatedAt).toBe("2026-04-11T00:00:00Z");
    expect(r?.sourceUrl).toBe("https://example.com");
    expect(r?.nationalRank).toBe(1);
    expect(r?.shanghaiRankingScore).toBe(1018.6);
    expect(r?.aliases).toEqual(["清华大学", "Tsinghua"]);
  });

  it("404 → null", async () => {
    globalThis.fetch = (async () =>
      new Response("not found", { status: 404 })) as unknown as typeof fetch;
    const r = await lookupUniversity("NonExistent");
    expect(r).toBeNull();
  });

  it("response.error → null", async () => {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ error: "University not found" }), {
        status: 200,
      })) as unknown as typeof fetch;
    const r = await lookupUniversity("NonExistent");
    expect(r).toBeNull();
  });
});
