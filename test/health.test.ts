/**
 * @file parseHealthResponse + fetchBackendHealth 测试（issue #3 + MR !16 review followup）
 *
 * 涵盖：
 * - parseHealthResponse 纯函数（v2.14.0+ / 老格式 fallback / 错误输入）
 * - formatBackendVersion 显示格式化
 * - fetchBackendHealth 网络层（非 200 / 异常 / 超时） — 来自 MR !16 review
 */

import { describe, it, expect, beforeEach, afterEach } from "bun:test";
import {
  parseHealthResponse,
  formatBackendVersion,
  fetchBackendHealth,
  HEALTH_TIMEOUT_MS,
} from "../lib/health";

describe("parseHealthResponse — v2.14.0+ (#3)", () => {
  it("extracts version/commit/startedAt from new-format response", () => {
    const raw = {
      status: "ok",
      timestamp: "2026-04-11T05:02:20.702Z",
      version: "v2.14.0",
      commit: "5ec81ff7",
      startedAt: "2026-04-11T03:00:53.648Z",
    };
    expect(parseHealthResponse(raw)).toEqual({
      status: "ok",
      version: "v2.14.0",
      commit: "5ec81ff7",
      startedAt: "2026-04-11T03:00:53.648Z",
    });
  });

  it("handles dev mode version (no tag injected)", () => {
    const raw = {
      status: "ok",
      timestamp: "2026-04-11T05:02:20Z",
      version: "dev",
      commit: "unknown",
      startedAt: "2026-04-11T05:00:00Z",
    };
    const parsed = parseHealthResponse(raw);
    expect(parsed?.version).toBe("dev");
    expect(parsed?.commit).toBe("unknown");
  });
});

describe("parseHealthResponse — pre-v2.14.0 fallback (#3)", () => {
  it("old format (only status+timestamp): returns version='unknown'", () => {
    const raw = {
      status: "ok",
      timestamp: "2026-04-11T05:02:20Z",
    };
    expect(parseHealthResponse(raw)).toEqual({
      status: "ok",
      version: "unknown",
      commit: "unknown",
      startedAt: null,
    });
  });

  it("old format with different status string", () => {
    const raw = { status: "alive", timestamp: "2026-04-11T00:00:00Z" };
    expect(parseHealthResponse(raw)?.status).toBe("alive");
  });
});

describe("parseHealthResponse — error/bad input (#3)", () => {
  it("null input: returns null", () => {
    expect(parseHealthResponse(null)).toBeNull();
  });

  it("undefined input: returns null", () => {
    expect(parseHealthResponse(undefined)).toBeNull();
  });

  it("non-object (string): returns null", () => {
    expect(parseHealthResponse("error string")).toBeNull();
  });

  it("array: returns null", () => {
    expect(parseHealthResponse([])).toBeNull();
  });

  it("error response body: returns null", () => {
    const raw = { error: "Internal Server Error" };
    expect(parseHealthResponse(raw)).toBeNull();
  });

  it("missing status field: returns null (must look like health)", () => {
    const raw = { version: "v2.14.0" };
    expect(parseHealthResponse(raw)).toBeNull();
  });
});

describe("formatBackendVersion — display helper (#3)", () => {
  it("formats new version as-is with commit", () => {
    const h = {
      status: "ok",
      version: "v2.14.0",
      commit: "5ec81ff7",
      startedAt: null,
    };
    expect(formatBackendVersion(h)).toBe("v2.14.0 (5ec81ff7)");
  });

  it("dev mode: shows dev with commit", () => {
    const h = {
      status: "ok",
      version: "dev",
      commit: "abc12345",
      startedAt: null,
    };
    expect(formatBackendVersion(h)).toBe("dev (abc12345)");
  });

  it("unknown (old format): shows just 'unknown'", () => {
    const h = {
      status: "ok",
      version: "unknown",
      commit: "unknown",
      startedAt: null,
    };
    expect(formatBackendVersion(h)).toBe("unknown");
  });

  it("null health: returns '—' placeholder", () => {
    expect(formatBackendVersion(null)).toBe("—");
  });
});

// ── MR !16 review followup: fetchBackendHealth 网络层测试 (D) ──

describe("fetchBackendHealth — network layer (MR !16 followup)", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("returns parsed BackendHealth on 200 with valid JSON", async () => {
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          status: "ok",
          timestamp: "2026-04-11T00:00:00Z",
          version: "v2.14.0",
          commit: "abc12345",
          startedAt: "2026-04-11T00:00:00Z",
        }),
        { status: 200 },
      )) as unknown as typeof fetch;

    const h = await fetchBackendHealth();
    expect(h).not.toBeNull();
    expect(h?.version).toBe("v2.14.0");
    expect(h?.commit).toBe("abc12345");
  });

  it("returns null on non-200 response (500 / 503 / 404)", async () => {
    for (const code of [500, 503, 404]) {
      globalThis.fetch = (async () =>
        new Response("error", { status: code })) as unknown as typeof fetch;
      const h = await fetchBackendHealth();
      expect(h).toBeNull();
    }
  });

  it("returns null on network error (fetch throws)", async () => {
    globalThis.fetch = (async () => {
      throw new TypeError("Network request failed");
    }) as unknown as typeof fetch;
    const h = await fetchBackendHealth();
    expect(h).toBeNull();
  });

  it("returns null on AbortError (timeout)", async () => {
    globalThis.fetch = (async () => {
      throw new DOMException("The operation was aborted", "AbortError");
    }) as unknown as typeof fetch;
    const h = await fetchBackendHealth();
    expect(h).toBeNull();
  });

  it("returns null on JSON parse error", async () => {
    globalThis.fetch = (async () =>
      new Response("<<not json>>", { status: 200 })) as unknown as typeof fetch;
    const h = await fetchBackendHealth();
    expect(h).toBeNull();
  });

  it("returns null on valid JSON that isn't a health shape (no status field)", async () => {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ version: "v2.14.0" }), {
        status: 200,
      })) as unknown as typeof fetch;
    const h = await fetchBackendHealth();
    expect(h).toBeNull();
  });

  it("uses HEALTH_TIMEOUT_MS constant (exported for testing)", () => {
    expect(typeof HEALTH_TIMEOUT_MS).toBe("number");
    expect(HEALTH_TIMEOUT_MS).toBeGreaterThan(0);
    expect(HEALTH_TIMEOUT_MS).toBeLessThanOrEqual(10000);
  });

  it("passes AbortSignal to fetch (for timeout support)", async () => {
    let capturedSignal: AbortSignal | null = null;
    globalThis.fetch = (async (_url: RequestInfo | URL, init?: RequestInit) => {
      capturedSignal = init?.signal ?? null;
      return new Response(
        JSON.stringify({
          status: "ok",
          timestamp: "",
          version: "v2.14.0",
          commit: "x",
          startedAt: "",
        }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;
    await fetchBackendHealth();
    expect(capturedSignal).not.toBeNull();
    expect(capturedSignal).toBeInstanceOf(AbortSignal);
  });
});
