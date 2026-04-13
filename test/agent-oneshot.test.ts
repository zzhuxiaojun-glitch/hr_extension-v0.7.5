/**
 * @file askAgentOneShot 测试 (#5 — wish agent 非流式调用)
 *
 * POST /api/agent/:name 非流式端点，返回 { reply, steps, sources }。
 * 对齐 hr_backend #43 的 wish agent 接口契约。
 *
 * 现有 streamAgent 保留不动，这是新增 function。
 */

import { describe, it, expect, afterEach } from "bun:test";
import {
  askAgentOneShot,
  AGENT_ONESHOT_TIMEOUT_MS,
  type AgentOneShotResponse,
  type ChatMessage,
} from "../lib/agent";

// ── fixture ─────────────────────────────────────────────────

const HAPPY_RESPONSE: AgentOneShotResponse = {
  reply: "好的，我帮你整理一下需求...",
  steps: [],
  sources: [],
};

const ISSUE_CREATED_RESPONSE: AgentOneShotResponse = {
  reply: "✅ Issue #42 已创建",
  steps: [
    {
      tool: "create_gitlab_issue",
      result: {
        success: true,
        iid: 42,
        url: "https://git.keiten-jp.com/hr_bot/hr_extension/-/issues/42",
      },
    },
  ],
  sources: [
    {
      id: 1,
      url: "https://git.keiten-jp.com/hr_bot/hr_extension/-/issues/42",
      title: "Issue #42 已创建",
    },
  ],
};

const MESSAGES: ChatMessage[] = [
  { role: "user", content: "我想要一个功能" },
];

// ── tests ──────────────────────────────────────────────────

describe("askAgentOneShot — happy path (#5)", () => {
  const originalFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("200 + valid response → AgentOneShotResponse", async () => {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify(HAPPY_RESPONSE), {
        status: 200,
      })) as unknown as typeof fetch;
    const r = await askAgentOneShot("wish", MESSAGES);
    expect(r.reply).toBe("好的，我帮你整理一下需求...");
    expect(r.steps).toEqual([]);
    expect(r.sources).toEqual([]);
  });

  it("issue created response: steps 和 sources 正确解析", async () => {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify(ISSUE_CREATED_RESPONSE), {
        status: 200,
      })) as unknown as typeof fetch;
    const r = await askAgentOneShot("wish", MESSAGES);
    expect(r.steps).toHaveLength(1);
    expect(r.steps[0]?.tool).toBe("create_gitlab_issue");
    expect(r.steps[0]?.result?.success).toBe(true);
    expect(r.steps[0]?.result?.iid).toBe(42);
    expect(r.sources).toHaveLength(1);
    expect(r.sources[0]?.url).toContain("/issues/42");
  });

  it("使用正确的 URL /api/agent/${agentName}（非 /stream）", async () => {
    let capturedUrl: string | null = null;
    globalThis.fetch = (async (url: RequestInfo | URL) => {
      capturedUrl = String(url);
      return new Response(JSON.stringify(HAPPY_RESPONSE), { status: 200 });
    }) as unknown as typeof fetch;
    await askAgentOneShot("wish", MESSAGES);
    expect(capturedUrl).toMatch(/\/api\/agent\/wish$/);
    expect(capturedUrl).not.toMatch(/\/stream/);
  });

  it("body 是 POST + JSON + messages 数组", async () => {
    const captured: { init: RequestInit | null } = { init: null };
    globalThis.fetch = (async (_u: RequestInfo | URL, init?: RequestInit) => {
      captured.init = init ?? null;
      return new Response(JSON.stringify(HAPPY_RESPONSE), { status: 200 });
    }) as unknown as typeof fetch;
    await askAgentOneShot("wish", MESSAGES);
    expect(captured.init?.method).toBe("POST");
    const contentType = new Headers(captured.init?.headers).get("content-type");
    expect(contentType).toContain("application/json");
    const body = JSON.parse(String(captured.init?.body));
    expect(body.messages).toEqual(MESSAGES);
  });

  it("传递 AbortSignal 给 fetch（合并了外部 signal 和内部 timeout）", async () => {
    // #6-2 review followup 后：不再直接传外部 signal，而是传内部合并
    // AbortController，同时响应外部 abort 和内部 timeout。这里只验证
    // 有 signal 被传进 fetch 且是 AbortSignal 实例。
    const captured: { signal: AbortSignal | null } = { signal: null };
    globalThis.fetch = (async (_u: RequestInfo | URL, init?: RequestInit) => {
      captured.signal = init?.signal ?? null;
      return new Response(JSON.stringify(HAPPY_RESPONSE), { status: 200 });
    }) as unknown as typeof fetch;
    const controller = new AbortController();
    await askAgentOneShot("wish", MESSAGES, controller.signal);
    expect(captured.signal).toBeInstanceOf(AbortSignal);
  });
});

describe("askAgentOneShot — error paths (#5)", () => {
  const originalFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("non-200 → throws", async () => {
    globalThis.fetch = (async () =>
      new Response("Internal Error", {
        status: 500,
      })) as unknown as typeof fetch;
    expect(askAgentOneShot("wish", MESSAGES)).rejects.toThrow();
  });

  it("网络错 → throws (让 UI 知道要展示红气泡)", async () => {
    globalThis.fetch = (async () => {
      throw new TypeError("Network failed");
    }) as unknown as typeof fetch;
    expect(askAgentOneShot("wish", MESSAGES)).rejects.toThrow();
  });

  it("JSON 解析错 → throws", async () => {
    globalThis.fetch = (async () =>
      new Response("<<not json>>", {
        status: 200,
      })) as unknown as typeof fetch;
    expect(askAgentOneShot("wish", MESSAGES)).rejects.toThrow();
  });

  it("缺 reply 字段 → 返回 {reply:'', steps:[], sources:[]}（宽容解析）", async () => {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ steps: [], sources: [] }), {
        status: 200,
      })) as unknown as typeof fetch;
    const r = await askAgentOneShot("wish", MESSAGES);
    expect(r.reply).toBe("");
    expect(r.steps).toEqual([]);
    expect(r.sources).toEqual([]);
  });

  it("steps / sources 缺失：默认 []", async () => {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ reply: "hi" }), {
        status: 200,
      })) as unknown as typeof fetch;
    const r = await askAgentOneShot("wish", MESSAGES);
    expect(r.reply).toBe("hi");
    expect(r.steps).toEqual([]);
    expect(r.sources).toEqual([]);
  });
});

describe("askAgentOneShot — internal default timeout (#6-2)", () => {
  const originalFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("AGENT_ONESHOT_TIMEOUT_MS 导出且在合理范围", () => {
    expect(typeof AGENT_ONESHOT_TIMEOUT_MS).toBe("number");
    expect(AGENT_ONESHOT_TIMEOUT_MS).toBeGreaterThanOrEqual(5000);
    expect(AGENT_ONESHOT_TIMEOUT_MS).toBeLessThanOrEqual(120_000);
  });

  it("fetch 被调时总是带 signal（即使调用者不传）", async () => {
    const captured: { signal: AbortSignal | null } = { signal: null };
    globalThis.fetch = (async (_u: RequestInfo | URL, init?: RequestInit) => {
      captured.signal = init?.signal ?? null;
      return new Response(
        JSON.stringify({ reply: "ok", steps: [], sources: [] }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;
    // 注意：不传 signal 参数
    await askAgentOneShot("wish", MESSAGES);
    expect(captured.signal).not.toBeNull();
    expect(captured.signal).toBeInstanceOf(AbortSignal);
  });

  it("外部 signal 已 aborted → fetch 立即看到 aborted signal", async () => {
    const captured: { signal: AbortSignal | null } = { signal: null };
    globalThis.fetch = (async (_u: RequestInfo | URL, init?: RequestInit) => {
      captured.signal = init?.signal ?? null;
      // 模拟：signal 已 abort，fetch 应该抛 AbortError
      if (init?.signal?.aborted) {
        throw new DOMException("aborted", "AbortError");
      }
      return new Response(JSON.stringify({ reply: "x", steps: [], sources: [] }), {
        status: 200,
      });
    }) as unknown as typeof fetch;
    const controller = new AbortController();
    controller.abort();
    await expect(
      askAgentOneShot("wish", MESSAGES, controller.signal),
    ).rejects.toThrow();
    expect(captured.signal?.aborted).toBe(true);
  });

  it("外部 signal 中途 abort → 传进 fetch 的 signal 也 abort", async () => {
    const captured: { signal: AbortSignal | null } = { signal: null };
    let resolveSignal: (() => void) | null = null;
    globalThis.fetch = (async (_u: RequestInfo | URL, init?: RequestInit) => {
      captured.signal = init?.signal ?? null;
      // 等待外部 abort
      await new Promise<void>((res) => {
        resolveSignal = res;
        init?.signal?.addEventListener("abort", () => res(), { once: true });
      });
      if (init?.signal?.aborted) {
        throw new DOMException("aborted", "AbortError");
      }
      return new Response("", { status: 200 });
    }) as unknown as typeof fetch;

    const controller = new AbortController();
    const promise = askAgentOneShot("wish", MESSAGES, controller.signal);
    // 稍等让 fetch 开始，然后 abort
    await new Promise((r) => setTimeout(r, 10));
    controller.abort();
    await expect(promise).rejects.toThrow();
    expect(captured.signal?.aborted).toBe(true);
  });

  it("finally 清掉 timer 避免泄漏（正常成功路径）", async () => {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ reply: "ok", steps: [], sources: [] }), {
        status: 200,
      })) as unknown as typeof fetch;
    // 不测 timer 具体值，只验证正常 return 不抛不泄漏
    // （间接测：测完后看 bun 是否 hang——如果 hang 说明 timer 没清）
    const r = await askAgentOneShot("wish", MESSAGES);
    expect(r.reply).toBe("ok");
  });
});
